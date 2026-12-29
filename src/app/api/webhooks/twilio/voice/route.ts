import { getRuntimeSafetyConfig } from "@/lib/env";
import { AppError, createRequestId, handleApiError } from "@/lib/errors";
import { normalizePhoneNumber } from "@/lib/phone";
import { renderServiceFollowupTemplate } from "@/modules/consent/rules";
import { withServiceRole } from "@/modules/db/pglite";
import {
  buildEmptyTwiml,
  buildVoiceConsentGatherTwiml,
  parseAndVerifyTwilioWebhookRequest,
  resolveBusinessByTwilioTrackingNumber,
  twimlXmlResponse,
} from "@/modules/integrations/twilio/adapter";

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    const form = await parseAndVerifyTwilioWebhookRequest(request, {
      requireVoiceEnabled: true,
    });

    const callSid = form.CallSid?.trim();
    const fromRaw = form.From?.trim();
    const toRaw = form.To?.trim();
    if (!callSid || !fromRaw || !toRaw) {
      return twimlXmlResponse(buildEmptyTwiml(), 400);
    }

    const { business, phoneSettings } = await resolveBusinessByTwilioTrackingNumber(toRaw);
    const fromNorm = normalizePhoneNumber(fromRaw);
    const fromE164 = fromNorm.e164 || fromRaw;

    await withServiceRole(async (tx) => {
      await tx.query(
        `INSERT INTO public.webhook_events (provider, provider_event_id, event_type, processed_at, processing_status)
         VALUES ('twilio', $1, 'voice.inbound', now(), 'processed')
         ON CONFLICT (provider, provider_event_id) DO NOTHING;`,
        [`voice_init_${callSid}`]
      );

      await tx.query(
        `INSERT INTO public.contacts (business_id, phone_number)
         VALUES ($1, $2)
         ON CONFLICT (business_id, phone_number) DO NOTHING;`,
        [business.id, fromE164]
      );

      await tx.query(
        `INSERT INTO public.calls (
           business_id, provider, provider_call_sid, from_number, to_number,
           normalized_status, provider_status, direction, consent_state, started_at
         ) VALUES ($1, 'twilio', $2, $3, $4, 'unknown', $5, 'inbound', 'not_requested', now())
         ON CONFLICT (provider_call_sid) DO NOTHING;`,
        [business.id, callSid, fromE164, phoneSettings.tracking_phone_number, form.CallStatus || "ringing"]
      );
    });

    const appUrl = getRuntimeSafetyConfig().appUrl.replace(/\/$/, "");
    const promptText = renderServiceFollowupTemplate(
      phoneSettings.consent_prompt_text,
      business.display_name || business.name
    );

    const xml = buildVoiceConsentGatherTwiml({
      promptText,
      consentActionUrl: `${appUrl}/api/webhooks/twilio/consent`,
      fallbackDialActionUrl: `${appUrl}/api/webhooks/twilio/consent`,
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
