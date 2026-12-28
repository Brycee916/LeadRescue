import { createRequestId, handleApiError } from "@/lib/errors";
import { processInboundCallOutcome } from "@/modules/calls/service";
import { withServiceRole } from "@/modules/db/pglite";
import {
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
    const dialStatus = form.DialCallStatus?.trim() || form.CallStatus?.trim() || "unknown";
    const durationRaw = Number.parseInt(form.DialCallDuration || form.CallDuration || "0", 10);

    if (!callSid || !fromRaw || !toRaw) {
      return twimlXmlResponse(buildEmptyTwiml(), 400);
    }

    const { business } = await resolveBusinessByTwilioTrackingNumber(toRaw);

    // Look up recorded consent state captured during the /consent step
    const recordedConsentState = await withServiceRole(async (tx) => {
      const res = await tx.query<{ consent_state: ConsentState }>(
        `SELECT consent_state FROM public.calls WHERE provider_call_sid = $1 LIMIT 1;`,
        [callSid]
      );
      return res.rows[0]?.consent_state ?? "not_requested";
    });

    await processInboundCallOutcome({
      businessId: business.id,
      provider: "twilio",
      providerCallSid: callSid,
      providerEventId: `twilio_dial_status_${callSid}_${dialStatus}`,
      fromNumber: fromRaw,
      toNumber: toRaw,
      rawCallStatus: dialStatus,
      durationSeconds: Number.isFinite(durationRaw) ? durationRaw : 0,
      consentChoice: recordedConsentState,
      enforceQuietHours: true,
    });

    return twimlXmlResponse(buildEmptyTwiml());
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
