import { createRequestId, handleApiError, jsonSuccess } from "@/lib/errors";
import { withServiceRole } from "@/modules/db/pglite";
import { parseAndVerifyTwilioWebhookRequest } from "@/modules/integrations/twilio/adapter";
import type { MessageDeliveryStatus } from "@/types/domain";

function mapTwilioDeliveryStatus(raw: string): MessageDeliveryStatus {
  switch (raw.toLowerCase()) {
    case "delivered":
      return "delivered";
    case "sent":
      return "sent";
    case "failed":
    case "undelivered":
      return "failed";
    default:
      return "queued";
  }
}

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    const form = await parseAndVerifyTwilioWebhookRequest(request, {
      requireSmsEnabled: true,
    });

    const messageSid = form.MessageSid?.trim() || form.SmsSid?.trim();
    const messageStatus = form.MessageStatus?.trim() || form.SmsStatus?.trim() || "queued";

    if (!messageSid) {
      return jsonSuccess({ updated: false }, 200, requestId);
    }

    const mappedStatus = mapTwilioDeliveryStatus(messageStatus);
    const eventKey = `twilio_sms_status_${messageSid}_${mappedStatus}`;

    await withServiceRole(async (tx) => {
      const evtIns = await tx.query<{ id: string }>(
        `INSERT INTO public.webhook_events (provider, provider_event_id, event_type, processed_at, processing_status)
         VALUES ('twilio', $1, 'sms.status', now(), 'processed')
         ON CONFLICT (provider, provider_event_id) DO NOTHING
         RETURNING id;`,
        [eventKey]
      );
      if (evtIns.rows.length === 0) return;

      await tx.query(
        `UPDATE public.messages SET delivery_status = $1 WHERE provider_message_sid = $2;`,
        [mappedStatus, messageSid]
      );
    });

    return jsonSuccess({ updated: true, status: mappedStatus }, 200, requestId);
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
