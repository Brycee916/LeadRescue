import type { PGlite } from "@electric-sql/pglite";
import crypto from "crypto";
import { AppError } from "@/lib/errors";
import { getRuntimeSafetyConfig } from "@/lib/env";
import { normalizePhoneNumber } from "@/lib/phone";
import {
  evaluateOutboundSmsGate,
  getStartOfLocalDayIso,
  isMissedCallEligibleForLead,
  normalizeProviderCallStatus,
  renderServiceFollowupTemplate,
} from "@/modules/consent/rules";
import { withServiceRole, withUserRls, type SqlExecutor } from "@/modules/db/pglite";
import { resolveCommunicationsProvider } from "@/modules/integrations/registry";
import type {
  BusinessPhoneSettingsRecord,
  BusinessRecord,
  CallOutcome,
  CallRecord,
  ConsentState,
} from "@/types/domain";

export interface ProcessInboundCallInput {
  businessId: string;
  provider: "mock" | "twilio";
  providerCallSid: string;
  providerEventId?: string;
  fromNumber: string;
  toNumber?: string;
  callerName?: string;
  rawCallStatus: string;
  durationSeconds?: number;
  consentChoice: ConsentState;
  consentSource?: string;
  affirmativeAction?: string;
  enforceQuietHours?: boolean;
  now?: Date;
}

export interface ProcessInboundCallResult {
  duplicateIgnored: boolean;
  callId: string;
  normalizedStatus: CallOutcome;
  leadCreated: boolean;
  leadId: string | null;
  smsSent: boolean;
  smsBlockedReason: string | null;
  conversationId: string | null;
}

async function countBusinessSmsSentToday(
  tx: SqlExecutor,
  businessId: string,
  timezone: string,
  now: Date
): Promise<number> {
  const startOfLocalDayIso = getStartOfLocalDayIso(now, timezone);
  const res = await tx.query<{ count: string }>(
    `SELECT COUNT(*)::text AS count
     FROM public.messages
     WHERE business_id = $1
       AND direction = 'outbound'
       AND delivery_status IN ('queued', 'sent', 'delivered', 'simulated')
       AND created_at >= $2::timestamptz;`,
    [businessId, startOfLocalDayIso]
  );
  return Number.parseInt(res.rows[0]?.count ?? "0", 10);
}

/**
 * Unified idempotent processor for simulated demo calls AND signed Twilio call callbacks.
 */
export async function processInboundCallOutcome(
  input: ProcessInboundCallInput,
  pgOverride?: PGlite
): Promise<ProcessInboundCallResult> {
  const normalizedCaller = normalizePhoneNumber(input.fromNumber);
  if (!normalizedCaller.valid || !normalizedCaller.e164) {
    throw new AppError(
      normalizedCaller.error ?? "Invalid caller phone number.",
      400,
      "INVALID_PHONE"
    );
  }
  const callerE164 = normalizedCaller.e164;

  const eventId = input.providerEventId || `call_evt_${input.providerCallSid}`;
  const normalizedStatus = normalizeProviderCallStatus(input.rawCallStatus);
  const now = input.now ?? new Date();
  const nowIso = now.toISOString();

  return withServiceRole(async (tx) => {
    // 1. Webhook / event idempotency check
    const eventInsert = await tx.query<{ id: string }>(
      `INSERT INTO public.webhook_events (provider, provider_event_id, event_type, processed_at, processing_status)
       VALUES ($1, $2, 'call.outcome', $3, 'processed')
       ON CONFLICT (provider, provider_event_id) DO NOTHING
       RETURNING id;`,
      [input.provider, eventId, nowIso]
    );

    if (eventInsert.rows.length === 0) {
      const existingCall = await tx.query<{ id: string; normalized_status: CallOutcome }>(
        `SELECT id, normalized_status FROM public.calls WHERE provider_call_sid = $1 LIMIT 1;`,
        [input.providerCallSid]
      );
      const existingLead = existingCall.rows[0]
        ? await tx.query<{ id: string }>(
            `SELECT id FROM public.leads WHERE source_call_id = $1 LIMIT 1;`,
            [existingCall.rows[0].id]
          )
        : { rows: [] };

      return {
        duplicateIgnored: true,
        callId: existingCall.rows[0]?.id ?? "",
        normalizedStatus: existingCall.rows[0]?.normalized_status ?? normalizedStatus,
        leadCreated: false,
        leadId: existingLead.rows[0]?.id ?? null,
        smsSent: false,
        smsBlockedReason: "Duplicate event ignored idempotently.",
        conversationId: null,
      };
    }

    // 2. Load business & phone settings
    const bizRes = await tx.query<BusinessRecord>(
      `SELECT * FROM public.businesses WHERE id = $1 LIMIT 1;`,
      [input.businessId]
    );
    const business = bizRes.rows[0];
    if (!business) {
      throw new AppError("Business not found.", 404, "BUSINESS_NOT_FOUND");
    }

    const phoneRes = await tx.query<BusinessPhoneSettingsRecord>(
      `SELECT * FROM public.business_phone_settings WHERE business_id = $1 LIMIT 1;`,
      [business.id]
    );
    const phoneSettings = phoneRes.rows[0];
    const trackingNumber =
      input.toNumber || phoneSettings?.tracking_phone_number || "+15035550199";

    // 3. Upsert tenant-scoped contact
    const contactRes = await tx.query<{
      id: string;
      is_suppressed: boolean;
      display_name: string | null;
    }>(
      `INSERT INTO public.contacts (business_id, phone_number, display_name, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $4)
       ON CONFLICT (business_id, phone_number)
       DO UPDATE SET
         display_name = COALESCE(EXCLUDED.display_name, public.contacts.display_name),
         updated_at = EXCLUDED.updated_at
       RETURNING id, is_suppressed, display_name;`,
      [business.id, callerE164, input.callerName?.trim() || null, nowIso]
    );
    const contact = contactRes.rows[0]!;

    // If contact previously opted out via STOP, never override suppression without explicit un-suppression
    const effectiveConsentState: ConsentState = contact.is_suppressed
      ? "revoked"
      : input.consentChoice;

    // 4. Upsert call record by provider_call_sid (guarded by business_id so tenants cannot overwrite each other)
    const callRes = await tx.query<{ id: string; consent_record_id: string | null }>(
      `INSERT INTO public.calls (
        business_id, provider, provider_call_sid, from_number, to_number,
        normalized_status, provider_status, direction, duration_seconds,
        consent_state, started_at, ended_at, raw_event_reference, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'inbound', $8, $9, $10, $10, $11, $10)
      ON CONFLICT (provider_call_sid)
      DO UPDATE SET
        normalized_status = EXCLUDED.normalized_status,
        provider_status = EXCLUDED.provider_status,
        duration_seconds = COALESCE(EXCLUDED.duration_seconds, public.calls.duration_seconds),
        consent_state = EXCLUDED.consent_state,
        ended_at = EXCLUDED.ended_at
      WHERE public.calls.business_id = EXCLUDED.business_id
      RETURNING id, consent_record_id;`,
      [
        business.id,
        input.provider,
        input.providerCallSid,
        callerE164,
        trackingNumber,
        normalizedStatus,
        input.rawCallStatus,
        input.durationSeconds ?? (normalizedStatus === "answered" ? 95 : 0),
        effectiveConsentState,
        nowIso,
        `evt:${eventId}`,
      ]
    );
    if (!callRes.rows[0]) {
      throw new AppError(
        "Call identifier collision across businesses rejected.",
        409,
        "CALL_SID_CONFLICT"
      );
    }
    const callId = callRes.rows[0].id;

    // 5. Record consent evidence for auditability
    const promptSnapshot = renderServiceFollowupTemplate(
      phoneSettings?.consent_prompt_text ||
        "To receive a one-time text from {{business_name}} if we miss your call, press 1.",
      business.display_name || business.name
    );

    let consentRecordId = callRes.rows[0]!.consent_record_id;
    if (!consentRecordId) {
      const consentInsert = await tx.query<{ id: string }>(
        `INSERT INTO public.consent_records (
          business_id, contact_id, call_id, consent_scope, consent_state,
          source, prompt_version, prompt_text_snapshot, affirmative_action,
          consented_at, revoked_at, created_at
        ) VALUES ($1, $2, $3, 'service_followup', $4, $5, $6, $7, $8, $9, $10, $11)
        RETURNING id;`,
        [
          business.id,
          contact.id,
          callId,
          effectiveConsentState,
          input.consentSource ||
            (effectiveConsentState === "granted_service_followup"
              ? "ivr_press_1"
              : "ivr_timeout_no_keypress"),
          phoneSettings?.consent_prompt_version || "v1.0-draft",
          promptSnapshot,
          input.affirmativeAction ||
            (effectiveConsentState === "granted_service_followup" ? "DTMF_1" : "NONE"),
          effectiveConsentState === "granted_service_followup" ? nowIso : null,
          effectiveConsentState === "revoked" ? nowIso : null,
          nowIso,
        ]
      );
      consentRecordId = consentInsert.rows[0]!.id;
      await tx.query(`UPDATE public.calls SET consent_record_id = $1 WHERE id = $2;`, [
        consentRecordId,
        callId,
      ]);
    }

    // 6. Answered or non-missed calls MUST NOT create a missed-call lead or trigger SMS
    if (!isMissedCallEligibleForLead(normalizedStatus)) {
      await tx.query(
        `INSERT INTO public.activity_events (business_id, entity_type, entity_id, event_type, summary, created_at)
         VALUES ($1, 'call', $2, 'call.completed_no_lead', $3, $4);`,
        [
          business.id,
          callId,
          `Inbound call (${normalizedStatus}) from ${contact.display_name || callerE164} — no missed-call lead created.`,
          nowIso,
        ]
      );

      return {
        duplicateIgnored: false,
        callId,
        normalizedStatus,
        leadCreated: false,
        leadId: null,
        smsSent: false,
        smsBlockedReason: `Call outcome '${normalizedStatus}' does not trigger missed-call follow-up.`,
        conversationId: null,
      };
    }

    // 7. Eligible missed call (no_answer, busy, failed): create one lead idempotently per call
    const summaryDefault =
      effectiveConsentState === "granted_service_followup"
        ? `Missed call (${normalizedStatus}) — affirmative SMS consent recorded`
        : `Missed call (${normalizedStatus}) — no SMS consent; call back manually`;

    const leadInsert = await tx.query<{ id: string }>(
      `INSERT INTO public.leads (
        business_id, contact_id, source_call_id, status, service_category, summary, created_at, updated_at
      ) VALUES ($1, $2, $3, 'new', 'Plumbing Inquiry', $4, $5, $5)
      ON CONFLICT (source_call_id) DO NOTHING
      RETURNING id;`,
      [business.id, contact.id, callId, summaryDefault, nowIso]
    );

    let leadId = leadInsert.rows[0]?.id ?? null;
    const leadCreated = Boolean(leadId);
    if (!leadId) {
      const existingLead = await tx.query<{ id: string }>(
        `SELECT id FROM public.leads WHERE source_call_id = $1 LIMIT 1;`,
        [callId]
      );
      leadId = existingLead.rows[0]?.id ?? null;
    }

    // 8. Evaluate authoritative server-side SMS consent & suppression gate
    const sentTodayCount = await countBusinessSmsSentToday(tx, business.id, business.timezone, now);
    const runtimeConfig = getRuntimeSafetyConfig();

    const gate = evaluateOutboundSmsGate({
      businessMode: business.mode,
      isContactSuppressed: contact.is_suppressed,
      consentState: effectiveConsentState,
      activeConsentRecordId:
        effectiveConsentState === "granted_service_followup" ? consentRecordId : null,
      sentTodayCount,
      businessDailyCap: business.daily_sms_cap,
      timezone: business.timezone,
      quietHoursStart: business.quiet_hours_start,
      quietHoursEnd: business.quiet_hours_end,
      enforceQuietHours: input.enforceQuietHours ?? false,
      phoneSettingsSmsEnabled: phoneSettings?.sms_enabled ?? false,
      phoneSettingsSmsMode: phoneSettings?.sms_mode ?? "disabled",
      runtimeConfig,
      now,
    });

    if (!gate.allowed) {
      await tx.query(
        `INSERT INTO public.activity_events (business_id, entity_type, entity_id, event_type, summary, metadata, created_at)
         VALUES ($1, 'lead', $2, 'sms.blocked_by_gate', $3, $4::jsonb, $5);`,
        [
          business.id,
          leadId ?? callId,
          `Missed call (${normalizedStatus}) captured — text follow-up not sent (${gate.code}).`,
          JSON.stringify({ blockCode: gate.code, reason: gate.reason }),
          nowIso,
        ]
      );

      return {
        duplicateIgnored: false,
        callId,
        normalizedStatus,
        leadCreated,
        leadId,
        smsSent: false,
        smsBlockedReason: gate.reason,
        conversationId: null,
      };
    }

    // 9. Gate passed! Ensure conversation exists and dispatch single service-follow-up message
    const existingConv = await tx.query<{ id: string }>(
      `SELECT id FROM public.conversations
       WHERE business_id = $1 AND contact_id = $2
       ORDER BY created_at DESC LIMIT 1;`,
      [business.id, contact.id]
    );

    let conversationId = existingConv.rows[0]?.id ?? null;
    if (!conversationId) {
      const convIns = await tx.query<{ id: string }>(
        `INSERT INTO public.conversations (business_id, contact_id, lead_id, status, last_message_at, created_at, updated_at)
         VALUES ($1, $2, $3, 'waiting_on_customer', $4, $4, $4)
         RETURNING id;`,
        [business.id, contact.id, leadId, nowIso]
      );
      conversationId = convIns.rows[0]!.id;
    } else {
      await tx.query(
        `UPDATE public.conversations
         SET lead_id = COALESCE($1, lead_id), status = 'waiting_on_customer', last_message_at = $2, updated_at = $2
         WHERE id = $3;`,
        [leadId, nowIso, conversationId]
      );
    }

    const body = renderServiceFollowupTemplate(
      business.message_template,
      business.display_name || business.name
    );

    const provider = resolveCommunicationsProvider(business.mode);
    let sendResult: {
      provider: "mock" | "twilio";
      providerMessageSid: string;
      deliveryStatus: "queued" | "sent" | "delivered" | "simulated" | "received" | "failed" | "blocked";
      segmentCount: number;
      errorCode?: string;
    };
    try {
      sendResult = await provider.sendSms({
        to: callerE164,
        from: trackingNumber,
        body,
        businessId: business.id,
        consentRecordId: gate.consentRecordId,
      });
    } catch {
      sendResult = {
        provider: provider.name,
        providerMessageSid: `SM_err_${crypto.randomBytes(6).toString("hex")}`,
        deliveryStatus: "failed",
        segmentCount: 1,
        errorCode: "PROVIDER_EXCEPTION",
      };
    }

    await tx.query(
      `INSERT INTO public.messages (
        business_id, conversation_id, provider_message_sid, direction, body,
        delivery_status, segment_count, sent_by_user_id, consent_record_id, created_at
      ) VALUES ($1, $2, $3, 'outbound', $4, $5, $6, NULL, $7, $8);`,
      [
        business.id,
        conversationId,
        sendResult.providerMessageSid || `SM_${crypto.randomBytes(8).toString("hex")}`,
        body,
        sendResult.deliveryStatus,
        sendResult.segmentCount,
        gate.consentRecordId,
        nowIso,
      ]
    );

    await tx.query(
      `INSERT INTO public.activity_events (business_id, entity_type, entity_id, event_type, summary, metadata, created_at)
       VALUES ($1, 'lead', $2, 'sms.auto_followup_sent', $3, $4::jsonb, $5);`,
      [
        business.id,
        leadId ?? callId,
        `Missed call (${normalizedStatus}) with valid consent — service follow-up text (${sendResult.deliveryStatus}) sent.`,
        JSON.stringify({
          provider: sendResult.provider,
          deliveryStatus: sendResult.deliveryStatus,
          consentRecordId: gate.consentRecordId,
        }),
        nowIso,
      ]
    );

    return {
      duplicateIgnored: false,
      callId,
      normalizedStatus,
      leadCreated,
      leadId,
      smsSent: sendResult.deliveryStatus !== "failed" && sendResult.deliveryStatus !== "blocked",
      smsBlockedReason: null,
      conversationId,
    };
  }, pgOverride);
}

export interface CallTimelineItem extends CallRecord {
  contact_name: string | null;
  lead_id: string | null;
  lead_status: string | null;
}

export async function listCallsForBusiness(
  userId: string,
  businessId: string,
  options?: { outcome?: string; includeDebugFields?: boolean },
  pgOverride?: PGlite
): Promise<CallTimelineItem[]> {
  return withUserRls(
    userId,
    async (tx) => {
      const params: unknown[] = [businessId];
      let whereOutcome = "";
      if (options?.outcome && options.outcome !== "all") {
        params.push(options.outcome);
        whereOutcome = `AND c.normalized_status = $${params.length}`;
      }

      const res = await tx.query<CallTimelineItem>(
        `SELECT
           c.*,
           ct.display_name AS contact_name,
           l.id AS lead_id,
           l.status AS lead_status
         FROM public.calls c
         LEFT JOIN public.contacts ct
           ON ct.business_id = c.business_id AND ct.phone_number = c.from_number
         LEFT JOIN public.leads l
           ON l.source_call_id = c.id
         WHERE c.business_id = $1
         ${whereOutcome}
         ORDER BY c.created_at DESC
         LIMIT 100;`,
        params
      );

      if (!options?.includeDebugFields) {
        return res.rows.map((row) => ({
          ...row,
          raw_event_reference: null,
          provider_call_sid: null,
        }));
      }

      return res.rows;
    },
    pgOverride
  );
}
