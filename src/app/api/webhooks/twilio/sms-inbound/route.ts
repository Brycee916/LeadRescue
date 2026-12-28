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
    const form = await parseAndVerifyTwilioWebhookRequest(request, {
      requireSmsEnabled: true,
    });

    const messageSid = form.MessageSid?.trim() || form.SmsSid?.trim();
    const fromRaw = form.From?.trim();
    const toRaw = form.To?.trim();
    const body = (form.Body ?? "").slice(0, 1600);

    if (!messageSid || !fromRaw || !toRaw) {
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

    if (result.autoReplyTwimlBody) {
      return twimlXmlResponse(buildMessageTwiml(result.autoReplyTwimlBody));
    }

    return twimlXmlResponse(buildEmptyTwiml());
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
