import { createRequestId, handleApiError } from "@/lib/errors";
import { processInboundSmsMessage } from "@/modules/conversations/service";
import {
  buildEmptyTwiml,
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
    const body = form.Body ?? "";

    if (!messageSid || !fromRaw || !toRaw) {
      return twimlXmlResponse(buildEmptyTwiml(), 400);
    }

    const { business } = await resolveBusinessByTwilioTrackingNumber(toRaw);

    await processInboundSmsMessage({
      businessId: business.id,
      provider: "twilio",
      providerMessageSid: messageSid,
      providerEventId: `twilio_sms_in_${messageSid}`,
      fromNumber: fromRaw,
      body,
    });

    return twimlXmlResponse(buildEmptyTwiml());
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
