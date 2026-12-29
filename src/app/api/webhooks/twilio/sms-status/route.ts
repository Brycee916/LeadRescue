import { createRequestId, handleApiError, jsonSuccess } from "@/lib/errors";
import { withServiceRole } from "@/modules/db/pglite";
import { parseAndVerifyTwilioWebhookRequest } from "@/modules/integrations/twilio/adapter";
import type { MessageDeliveryStatus } from "@/types/domain";

const STATUS_RANK: Record<MessageDeliveryStatus, number> = {
  queued: 1,
  sent: 2,
  delivered: 3,
  failed: 3,
  blocked: 3,
  simulated: 3,
  received: 3,
};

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
      allowDuringKillSwitch: true,
    });

    const messageSid = form.MessageSid?.trim() || form.SmsSid?.trim();
    const messageStatus = form.MessageStatus?.trim() || form.SmsStatus?.trim() || "queued";
    const errorCode = form.ErrorCode?.trim() || null;

    if (!messageSid) {
      return jsonSuccess({ updated: false }, 200, requestId);
    }

    const mappedStatus = mapTwilioDeliveryStatus(messageStatus);
    const eventKey = `twilio_sms_status_${messageSid}_${mappedStatus}_${errorCode ?? "ok"}`;

    let updated = false;
    let carrierAutoSuppressed = false;

    await withServiceRole(async (tx) => {
      const evtIns = await tx.query<{ id: string }>(
        `INSERT INTO public.webhook_events (provider, provider_event_id, event_type, processed_at, processing_status)
         VALUES ('twilio', $1, 'sms.status', now(), 'processed')
         ON CONFLICT (provider, provider_event_id) DO NOTHING
         RETURNING id;`,
        [eventKey]
      );
      if (evtIns.rows.length === 0) return;

      const msgRes = await tx.query<{
        id: string;
        business_id: string;
        conversation_id: string;
        delivery_status: MessageDeliveryStatus;
      }>(
        `SELECT id, business_id, conversation_id, delivery_status
         FROM public.messages
         WHERE provider_message_sid = $1
         LIMIT 1;`,
        [messageSid]
      );
      const existing = msgRes.rows[0];
      if (!existing) return;

      // Enforce monotonic status transitions so out-of-order Twilio callbacks never downgrade delivered/failed -> sent/queued
      const currentRank = STATUS_RANK[existing.delivery_status] ?? 0;
      const nextRank = STATUS_RANK[mappedStatus] ?? 0;
      if (nextRank >= currentRank && existing.delivery_status !== mappedStatus) {
        await tx.query(`UPDATE public.messages SET delivery_status = $1 WHERE id = $2;`, [
          mappedStatus,
          existing.id,
        ]);
        updated = true;
      }

      // Twilio error 21610: carrier-level STOP / unsubscribed recipient — auto-suppress contact permanently
      if (errorCode === "21610") {
        const nowIso = new Date().toISOString();
        const convRes = await tx.query<{ contact_id: string }>(
          `SELECT contact_id FROM public.conversations WHERE id = $1 LIMIT 1;`,
          [existing.conversation_id]
        );
        const contactId = convRes.rows[0]?.contact_id;
        if (contactId) {
          await tx.query(
            `UPDATE public.contacts
             SET is_suppressed = true,
                 suppression_reason = 'Carrier opt-out rejection (Twilio error 21610)',
                 suppressed_at = $1,
                 updated_at = $1
             WHERE id = $2;`,
            [nowIso, contactId]
          );
          await tx.query(
            `UPDATE public.consent_records
             SET consent_state = 'revoked', revoked_at = $1
             WHERE business_id = $2 AND contact_id = $3 AND consent_state = 'granted_service_followup';`,
            [nowIso, existing.business_id, contactId]
          );
          await tx.query(
            `INSERT INTO public.activity_events (business_id, entity_type, entity_id, event_type, summary, created_at)
             VALUES ($1, 'conversation', $2, 'sms.carrier_opt_out_21610',
                     'Carrier reported unsubscribed recipient (Twilio 21610) — contact automatically suppressed.', $3);`,
            [existing.business_id, existing.conversation_id, nowIso]
          );
          carrierAutoSuppressed = true;
        }
      }
    });

    return jsonSuccess(
      { updated, status: mappedStatus, carrierAutoSuppressed },
      200,
      requestId
    );
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
