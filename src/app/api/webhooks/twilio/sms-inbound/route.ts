import { getRuntimeSafetyConfig } from "@/lib/env";
import { createRequestId, handleApiError } from "@/lib/errors";
import { processInboundSmsMessage } from "@/modules/conversations/service";
import {
  buildEmptyTwiml,
  buildMessageTwiml,
  parseAndVerifyTwilioWebhookRequest,
  resolveBusinessByTwilioTrackingNumber,
  twimlXmlResponse,
} from "@/modules/integrations/twilio/adapter";

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    // Allow signed inbound SMS (especially STOP opt-outs) even when GLOBAL_SMS_KILL_SWITCH halts outbound texts
    const form = await parseAndVerifyTwilioWebhookRequest(request, {
      requireSmsEnabled: true,
      allowDuringKillSwitch: true,
    });

    const messageSid = form.MessageSid?.trim() || form.SmsSid?.trim();
    const fromRaw = form.From?.trim();
    const toRaw = form.To?.trim();
    const rawBody = (form.Body ?? "").slice(0, 1600).trim();
    const numMedia = Number.parseInt(form.NumMedia ?? "0", 10);
    const body =
      rawBody ||
      (Number.isFinite(numMedia) && numMedia > 0
        ? `[Customer sent ${numMedia} photo/media attachment${numMedia === 1 ? "" : "s"}]`
        : "");

    if (!messageSid || !fromRaw || !toRaw || !body) {
      return twimlXmlResponse(buildEmptyTwiml(), 400);
    }

    const { business } = await resolveBusinessByTwilioTrackingNumber(toRaw);

    const result = await processInboundSmsMessage({
      businessId: business.id,
      provider: "twilio",
      providerMessageSid: messageSid,
      providerEventId: `twilio_sms_in_${messageSid}`,
      fromNumber: fromRaw,
      body,
    });

    const runtime = getRuntimeSafetyConfig();
    if (result.autoReplyTwimlBody && !runtime.globalSmsKillSwitch) {
      return twimlXmlResponse(buildMessageTwiml(result.autoReplyTwimlBody));
    }

    return twimlXmlResponse(buildEmptyTwiml());
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
