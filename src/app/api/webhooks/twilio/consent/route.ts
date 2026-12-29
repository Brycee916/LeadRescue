import { decryptSensitiveValue } from "@/lib/crypto";
import { getRuntimeSafetyConfig } from "@/lib/env";
import { AppError, createRequestId, handleApiError } from "@/lib/errors";
import { normalizePhoneNumber } from "@/lib/phone";
import { renderServiceFollowupTemplate } from "@/modules/consent/rules";
import { withServiceRole } from "@/modules/db/pglite";
import {
  buildDialDestinationTwiml,
  buildEmptyTwiml,
  parseAndVerifyTwilioWebhookRequest,
  resolveBusinessByTwilioTrackingNumber,
  twimlXmlResponse,
} from "@/modules/integrations/twilio/adapter";
import type { ConsentState } from "@/types/domain";

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    const form = await parseAndVerifyTwilioWebhookRequest(request, {
      requireVoiceEnabled: true,
    });

    const callSid = form.CallSid?.trim();
    const fromRaw = form.From?.trim();
    const toRaw = form.To?.trim();
    const digits = form.Digits?.trim() || "";

    if (!callSid || !fromRaw || !toRaw) {
      return twimlXmlResponse(buildEmptyTwiml(), 400);
    }

    const { business, phoneSettings } = await resolveBusinessByTwilioTrackingNumber(toRaw);
    const fromE164 = normalizePhoneNumber(fromRaw).e164 || fromRaw;

    // Only explicit Digit "1" grants affirmative service follow-up consent; timeout/no press = not_requested
    const consentState: ConsentState =
      digits === "1" ? "granted_service_followup" : "not_requested";
    const promptSnapshot = renderServiceFollowupTemplate(
      phoneSettings.consent_prompt_text,
      business.display_name || business.name
    );

    await withServiceRole(async (tx) => {
      const evtIns = await tx.query<{ id: string }>(
        `INSERT INTO public.webhook_events (provider, provider_event_id, event_type, processed_at, processing_status)
         VALUES ('twilio', $1, 'voice.consent', now(), 'processed')
         ON CONFLICT (provider, provider_event_id) DO NOTHING
         RETURNING id;`,
        [`consent_${callSid}`]
      );
      if (evtIns.rows.length === 0) return;

      const contactRes = await tx.query<{ id: string; is_suppressed: boolean }>(
        `INSERT INTO public.contacts (business_id, phone_number)
         VALUES ($1, $2)
         ON CONFLICT (business_id, phone_number)
         DO UPDATE SET updated_at = now()
         RETURNING id, is_suppressed;`,
        [business.id, fromE164]
      );
      const contact = contactRes.rows[0]!;
      const finalState: ConsentState = contact.is_suppressed ? "revoked" : consentState;

      const callRes = await tx.query<{ id: string }>(
        `SELECT id FROM public.calls WHERE provider_call_sid = $1 LIMIT 1;`,
        [callSid]
      );
      const callId = callRes.rows[0]?.id ?? null;

      const consentIns = await tx.query<{ id: string }>(
        `INSERT INTO public.consent_records (
           business_id, contact_id, call_id, consent_scope, consent_state,
           source, prompt_version, prompt_text_snapshot, affirmative_action, consented_at
         ) VALUES ($1, $2, $3, 'service_followup', $4, $5, $6, $7, $8, $9)
         RETURNING id;`,
        [
          business.id,
          contact.id,
          callId,
          finalState,
          digits === "1" ? "ivr_press_1" : "ivr_timeout_no_keypress",
          phoneSettings.consent_prompt_version,
          promptSnapshot,
          digits === "1" ? "DTMF_1" : "NONE",
          finalState === "granted_service_followup" ? new Date().toISOString() : null,
        ]
      );

      if (callId) {
        await tx.query(
          `UPDATE public.calls SET consent_state = $1, consent_record_id = $2 WHERE id = $3;`,
          [finalState, consentIns.rows[0]!.id, callId]
        );
      }
    });

    const destinationE164 = decryptSensitiveValue(
      phoneSettings.destination_phone_encrypted
    );
    const trackingNumber = phoneSettings.tracking_phone_number || toRaw;
    if (!destinationE164 || destinationE164 === trackingNumber) {
      return twimlXmlResponse(
        buildEmptyTwiml("We are unable to connect your call right now. Please try again later.")
      );
    }

    const appUrl = getRuntimeSafetyConfig().appUrl.replace(/\/$/, "");
    const xml = buildDialDestinationTwiml({
      destinationE164,
      callerIdE164: trackingNumber,
      ringTimeoutSeconds: phoneSettings.ring_timeout_seconds,
      dialStatusCallbackUrl: `${appUrl}/api/webhooks/twilio/dial-status`,
    });

    return twimlXmlResponse(xml);
  } catch (error) {
    if (error instanceof AppError) {
      return handleApiError(error, requestId);
    }
    return twimlXmlResponse(
      buildEmptyTwiml("We are experiencing a temporary phone issue. Please call back shortly.")
    );
  }
}
