import type { PGlite } from "@electric-sql/pglite";
import crypto from "crypto";
import { AppError } from "@/lib/errors";
import { getRuntimeSafetyConfig } from "@/lib/env";
import { normalizePhoneNumber } from "@/lib/phone";
import {
  classifyInboundSmsKeyword,
  estimateSmsSegments,
  evaluateOutboundSmsGate,
  getStartOfLocalDayIso,
} from "@/modules/consent/rules";
import { withServiceRole, withUserRls } from "@/modules/db/pglite";
import { resolveCommunicationsProvider } from "@/modules/integrations/registry";
import type {
  BusinessPhoneSettingsRecord,
  BusinessRecord,
  ConsentState,
  ConversationRecord,
  MessageRecord,
} from "@/types/domain";

export interface ProcessInboundSmsInput {
  businessId: string;
  provider: "mock" | "twilio";
  providerMessageSid: string;
  providerEventId?: string;
  fromNumber: string;
  body: string;
  now?: Date;
}

export interface ProcessInboundSmsResult {
  duplicateIgnored: boolean;
  conversationId: string;
  messageId: string;
  keywordAction: "NONE" | "OPT_OUT_SUPPRESSED" | "HELP_REPLIED";
  contactSuppressed: boolean;
  autoReplyTwimlBody: string | null;
}

export async function processInboundSmsMessage(
  input: ProcessInboundSmsInput,
  pgOverride?: PGlite
): Promise<ProcessInboundSmsResult> {
  const normalizedFrom = normalizePhoneNumber(input.fromNumber);
  if (!normalizedFrom.valid || !normalizedFrom.e164) {
    throw new AppError(normalizedFrom.error ?? "Invalid sender phone number.", 400, "INVALID_PHONE");
  }
  const trimmedBody = input.body.trim();
  if (!trimmedBody) {
    throw new AppError("Message body cannot be empty.", 400, "EMPTY_MESSAGE");
  }

  const fromE164 = normalizedFrom.e164;
  const eventId = input.providerEventId || `sms_evt_${input.providerMessageSid}`;
  const now = input.now ?? new Date();
  const nowIso = now.toISOString();

  return withServiceRole(async (tx) => {
    // 1. Idempotency check
    const evtInsert = await tx.query<{ id: string }>(
      `INSERT INTO public.webhook_events (provider, provider_event_id, event_type, processed_at, processing_status)
       VALUES ($1, $2, 'sms.inbound', $3, 'processed')
       ON CONFLICT (provider, provider_event_id) DO NOTHING
       RETURNING id;`,
      [input.provider, eventId, nowIso]
    );

    if (evtInsert.rows.length === 0) {
      const existingMsg = await tx.query<{ id: string; conversation_id: string }>(
        `SELECT id, conversation_id FROM public.messages WHERE provider_message_sid = $1 LIMIT 1;`,
        [input.providerMessageSid]
      );
      return {
        duplicateIgnored: true,
        conversationId: existingMsg.rows[0]?.conversation_id ?? "",
        messageId: existingMsg.rows[0]?.id ?? "",
        keywordAction: "NONE",
        contactSuppressed: false,
        autoReplyTwimlBody: null,
      };
    }

    const bizRes = await tx.query<BusinessRecord>(
      `SELECT * FROM public.businesses WHERE id = $1 LIMIT 1;`,
      [input.businessId]
    );
    const business = bizRes.rows[0];
    if (!business) {
      throw new AppError("Business not found.", 404, "BUSINESS_NOT_FOUND");
    }

    // 2. Find or create contact
    const contactRes = await tx.query<{ id: string; display_name: string | null; is_suppressed: boolean }>(
      `INSERT INTO public.contacts (business_id, phone_number, created_at, updated_at)
       VALUES ($1, $2, $3, $3)
       ON CONFLICT (business_id, phone_number)
       DO UPDATE SET updated_at = EXCLUDED.updated_at
       RETURNING id, display_name, is_suppressed;`,
      [business.id, fromE164, nowIso]
    );
    const contact = contactRes.rows[0]!;

    // 3. Find latest lead and conversation
    const leadRes = await tx.query<{ id: string }>(
      `SELECT id FROM public.leads
       WHERE business_id = $1 AND contact_id = $2
       ORDER BY created_at DESC LIMIT 1;`,
      [business.id, contact.id]
    );
    const latestLeadId = leadRes.rows[0]?.id ?? null;

    const convRes = await tx.query<{ id: string }>(
      `SELECT id FROM public.conversations
       WHERE business_id = $1 AND contact_id = $2
       ORDER BY created_at DESC LIMIT 1;`,
      [business.id, contact.id]
    );

    let conversationId = convRes.rows[0]?.id;
    if (!conversationId) {
      const createdConv = await tx.query<{ id: string }>(
        `INSERT INTO public.conversations (business_id, contact_id, lead_id, status, last_message_at, created_at, updated_at)
         VALUES ($1, $2, $3, 'waiting_on_business', $4, $4, $4)
         RETURNING id;`,
        [business.id, contact.id, latestLeadId, nowIso]
      );
      conversationId = createdConv.rows[0]!.id;
    }

    // 4. Persist inbound message
    const msgIns = await tx.query<{ id: string }>(
      `INSERT INTO public.messages (
        business_id, conversation_id, provider_message_sid, direction, body,
        delivery_status, segment_count, created_at
      ) VALUES ($1, $2, $3, 'inbound', $4, 'received', $5, $6)
      RETURNING id;`,
      [
        business.id,
        conversationId,
        input.providerMessageSid,
        trimmedBody,
        estimateSmsSegments(trimmedBody),
        nowIso,
      ]
    );
    const messageId = msgIns.rows[0]!.id;

    // 5. Evaluate STOP / HELP keywords
    const classification = classifyInboundSmsKeyword(trimmedBody);

    if (classification.kind === "OPT_OUT") {
      await tx.query(
        `UPDATE public.contacts
         SET is_suppressed = true,
             suppression_reason = $1,
             suppressed_at = $2,
             updated_at = $2
         WHERE id = $3;`,
        [`Inbound ${classification.keyword} keyword received`, nowIso, contact.id]
      );

      await tx.query(
        `UPDATE public.consent_records
         SET consent_state = 'revoked',
             revoked_at = $1
         WHERE business_id = $2 AND contact_id = $3 AND consent_state = 'granted_service_followup';`,
        [nowIso, business.id, contact.id]
      );

      await tx.query(
        `UPDATE public.conversations
         SET status = 'closed', last_message_at = $1, updated_at = $1
         WHERE id = $2;`,
        [nowIso, conversationId]
      );

      await tx.query(
        `INSERT INTO public.activity_events (business_id, entity_type, entity_id, event_type, summary, created_at)
         VALUES ($1, 'conversation', $2, 'sms.opt_out_stop', $3, $4);`,
        [
          business.id,
          conversationId,
          `Contact ${contact.display_name || fromE164} sent ${classification.keyword} — opted out and permanently suppressed from outbound texts.`,
          nowIso,
        ]
      );

      return {
        duplicateIgnored: false,
        conversationId,
        messageId,
        keywordAction: "OPT_OUT_SUPPRESSED",
        contactSuppressed: true,
        autoReplyTwimlBody: null,
      };
    }

    if (classification.kind === "HELP") {
      const helpBody = `${business.display_name || business.name}: For service assistance, call us directly or email ${business.owner_email || "our office"}. Msg & data rates may apply. Reply STOP to opt out.`;
      await tx.query(
        `INSERT INTO public.messages (
          business_id, conversation_id, provider_message_sid, direction, body,
          delivery_status, segment_count, created_at
        ) VALUES ($1, $2, $3, 'outbound', $4, $5, $6, $7);`,
        [
          business.id,
          conversationId,
          `SM_help_${crypto.randomBytes(6).toString("hex")}`,
          helpBody,
          business.mode === "demo" ? "simulated" : "queued",
          estimateSmsSegments(helpBody),
          nowIso,
        ]
      );

      await tx.query(
        `UPDATE public.conversations SET last_message_at = $1, updated_at = $1 WHERE id = $2;`,
        [nowIso, conversationId]
      );

      return {
        duplicateIgnored: false,
        conversationId,
        messageId,
        keywordAction: "HELP_REPLIED",
        contactSuppressed: contact.is_suppressed,
        // Returned to Twilio webhook as <Response><Message>...</Message></Response> so the caller genuinely receives it
        autoReplyTwimlBody: input.provider === "twilio" ? helpBody : null,
      };
    }

    // Standard customer reply
    await tx.query(
      `UPDATE public.conversations
       SET status = 'waiting_on_business', last_message_at = $1, updated_at = $1
       WHERE id = $2;`,
      [nowIso, conversationId]
    );

    if (latestLeadId) {
      await tx.query(`UPDATE public.leads SET updated_at = $1 WHERE id = $2;`, [
        nowIso,
        latestLeadId,
      ]);
    }

    await tx.query(
      `INSERT INTO public.activity_events (business_id, entity_type, entity_id, event_type, summary, created_at)
       VALUES ($1, 'conversation', $2, 'sms.inbound_reply', $3, $4);`,
      [
        business.id,
        conversationId,
        `Customer reply received from ${contact.display_name || fromE164}.`,
        nowIso,
      ]
    );

    return {
      duplicateIgnored: false,
      conversationId,
      messageId,
      keywordAction: "NONE",
      contactSuppressed: contact.is_suppressed,
      autoReplyTwimlBody: null,
    };
  }, pgOverride);
}

export async function sendManualConversationMessage(
  params: {
    userId: string;
    businessId: string;
    conversationId: string;
    body: string;
  },
  pgOverride?: PGlite
): Promise<MessageRecord> {
  const trimmedBody = params.body.trim();
  if (!trimmedBody) {
    throw new AppError("Reply message cannot be empty.", 400, "EMPTY_MESSAGE");
  }
  if (trimmedBody.length > 1000) {
    throw new AppError("Reply message must be 1,000 characters or fewer.", 400, "MESSAGE_TOO_LONG");
  }

  return withUserRls(
    params.userId,
    async (tx) => {
      const convRes = await tx.query<
        ConversationRecord & {
          phone_number: string;
          is_suppressed: boolean;
        }
      >(
        `SELECT cv.*, ct.phone_number, ct.is_suppressed
         FROM public.conversations cv
         JOIN public.contacts ct ON ct.id = cv.contact_id
         WHERE cv.id = $1 AND cv.business_id = $2
         LIMIT 1;`,
        [params.conversationId, params.businessId]
      );
      const conv = convRes.rows[0];
      if (!conv) {
        throw new AppError("Conversation not found.", 404, "CONVERSATION_NOT_FOUND");
      }

      const bizRes = await tx.query<BusinessRecord>(
        `SELECT * FROM public.businesses WHERE id = $1 LIMIT 1;`,
        [params.businessId]
      );
      const business = bizRes.rows[0]!;

      const phoneRes = await tx.query<BusinessPhoneSettingsRecord>(
        `SELECT * FROM public.business_phone_settings WHERE business_id = $1 LIMIT 1;`,
        [params.businessId]
      );
      const phoneSettings = phoneRes.rows[0];

      // Fetch latest consent record for contact
      const consentRes = await tx.query<{ id: string; consent_state: ConsentState }>(
        `SELECT id, consent_state
         FROM public.consent_records
         WHERE business_id = $1 AND contact_id = $2
         ORDER BY created_at DESC LIMIT 1;`,
        [params.businessId, conv.contact_id]
      );
      const latestConsent = consentRes.rows[0];

      const startOfLocalDayIso = getStartOfLocalDayIso(new Date(), business.timezone);
      const sentTodayRes = await tx.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count
         FROM public.messages
         WHERE business_id = $1
           AND direction = 'outbound'
           AND delivery_status IN ('queued', 'sent', 'delivered', 'simulated')
           AND created_at >= $2::timestamptz;`,
        [params.businessId, startOfLocalDayIso]
      );
      const sentTodayCount = Number.parseInt(sentTodayRes.rows[0]?.count ?? "0", 10);

      // Authoritative server-side consent & suppression check on manual replies too!
      const gate = evaluateOutboundSmsGate({
        businessMode: business.mode,
        isContactSuppressed: conv.is_suppressed,
        consentState: latestConsent?.consent_state ?? "unknown",
        activeConsentRecordId:
          latestConsent?.consent_state === "granted_service_followup"
            ? latestConsent.id
            : null,
        sentTodayCount,
        businessDailyCap: business.daily_sms_cap,
        timezone: business.timezone,
        quietHoursStart: business.quiet_hours_start,
        quietHoursEnd: business.quiet_hours_end,
        enforceQuietHours: false, // Direct human reply to an active customer thread
        phoneSettingsSmsEnabled: phoneSettings?.sms_enabled ?? false,
        phoneSettingsSmsMode: phoneSettings?.sms_mode ?? "disabled",
        runtimeConfig: getRuntimeSafetyConfig(),
      });

      if (!gate.allowed) {
        throw new AppError(gate.reason, 403, gate.code);
      }

      const provider = resolveCommunicationsProvider(business.mode);
      const sendResult = await provider.sendSms({
        to: conv.phone_number,
        from: phoneSettings?.tracking_phone_number || "+15035550199",
        body: trimmedBody,
        businessId: business.id,
        consentRecordId: gate.consentRecordId,
      });

      const nowIso = new Date().toISOString();
      const inserted = await tx.query<MessageRecord>(
        `INSERT INTO public.messages (
          business_id, conversation_id, provider_message_sid, direction, body,
          delivery_status, segment_count, sent_by_user_id, consent_record_id, created_at
        ) VALUES ($1, $2, $3, 'outbound', $4, $5, $6, $7, $8, $9)
        RETURNING *;`,
        [
          params.businessId,
          conv.id,
          sendResult.providerMessageSid,
          trimmedBody,
          sendResult.deliveryStatus,
          sendResult.segmentCount,
          params.userId,
          gate.consentRecordId,
          nowIso,
        ]
      );

      await tx.query(
        `UPDATE public.conversations
         SET status = 'waiting_on_customer', last_message_at = $1, updated_at = $1
         WHERE id = $2;`,
        [nowIso, conv.id]
      );

      if (conv.lead_id) {
        await tx.query(
          `UPDATE public.leads
           SET first_response_at = COALESCE(first_response_at, $1),
               updated_at = $1
           WHERE id = $2;`,
          [nowIso, conv.lead_id]
        );
      }

      await tx.query(
        `INSERT INTO public.activity_events (business_id, actor_user_id, entity_type, entity_id, event_type, summary, created_at)
         VALUES ($1, $2, 'conversation', $3, 'sms.manual_reply_sent', 'Staff member sent reply message.', $4);`,
        [params.businessId, params.userId, conv.id, nowIso]
      );

      return inserted.rows[0]!;
    },
    pgOverride
  );
}

export interface ConversationListItem extends ConversationRecord {
  contact_phone: string;
  contact_name: string | null;
  is_suppressed: boolean;
  suppression_reason: string | null;
  consent_state: ConsentState;
  lead_status: string | null;
  last_message_body: string | null;
  last_message_direction: "inbound" | "outbound" | null;
}

export async function listConversationsForBusiness(
  userId: string,
  businessId: string,
  pgOverride?: PGlite
): Promise<ConversationListItem[]> {
  return withUserRls(
    userId,
    async (tx) => {
      const res = await tx.query<ConversationListItem>(
        `SELECT
           cv.*,
           ct.phone_number AS contact_phone,
           ct.display_name AS contact_name,
           ct.is_suppressed,
           ct.suppression_reason,
           COALESCE(
             (SELECT cr.consent_state FROM public.consent_records cr
              WHERE cr.business_id = cv.business_id AND cr.contact_id = cv.contact_id
              ORDER BY cr.created_at DESC LIMIT 1),
             'unknown'
           ) AS consent_state,
           l.status AS lead_status,
           (SELECT m.body FROM public.messages m
            WHERE m.conversation_id = cv.id
            ORDER BY m.created_at DESC LIMIT 1) AS last_message_body,
           (SELECT m.direction FROM public.messages m
            WHERE m.conversation_id = cv.id
            ORDER BY m.created_at DESC LIMIT 1) AS last_message_direction
         FROM public.conversations cv
         JOIN public.contacts ct ON ct.id = cv.contact_id
         LEFT JOIN public.leads l ON l.id = cv.lead_id
         WHERE cv.business_id = $1
         ORDER BY COALESCE(cv.last_message_at, cv.created_at) DESC;`,
        [businessId]
      );
      return res.rows;
    },
    pgOverride
  );
}

export async function getConversationMessages(
  userId: string,
  businessId: string,
  conversationId: string,
  pgOverride?: PGlite
) {
  return withUserRls(
    userId,
    async (tx) => {
      const headerRes = await tx.query<ConversationListItem>(
        `SELECT
           cv.*,
           ct.phone_number AS contact_phone,
           ct.display_name AS contact_name,
           ct.is_suppressed,
           ct.suppression_reason,
           COALESCE(
             (SELECT cr.consent_state FROM public.consent_records cr
              WHERE cr.business_id = cv.business_id AND cr.contact_id = cv.contact_id
              ORDER BY cr.created_at DESC LIMIT 1),
             'unknown'
           ) AS consent_state,
           l.status AS lead_status,
           NULL::text AS last_message_body,
           NULL::text AS last_message_direction
         FROM public.conversations cv
         JOIN public.contacts ct ON ct.id = cv.contact_id
         LEFT JOIN public.leads l ON l.id = cv.lead_id
         WHERE cv.id = $1 AND cv.business_id = $2
         LIMIT 1;`,
        [conversationId, businessId]
      );
      const conversation = headerRes.rows[0];
      if (!conversation) {
        throw new AppError("Conversation not found.", 404, "CONVERSATION_NOT_FOUND");
      }

      const msgRes = await tx.query<MessageRecord & { sender_name: string | null }>(
        `SELECT m.*, p.full_name AS sender_name
         FROM public.messages m
         LEFT JOIN public.profiles p ON p.id = m.sent_by_user_id
         WHERE m.conversation_id = $1 AND m.business_id = $2
         ORDER BY m.created_at ASC;`,
        [conversationId, businessId]
      );

      return {
        conversation,
        messages: msgRes.rows,
      };
    },
    pgOverride
  );
}
