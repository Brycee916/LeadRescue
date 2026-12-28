import { z } from "zod";
import { AppError, createRequestId, handleApiError, jsonSuccess } from "@/lib/errors";
import { getRuntimeSafetyConfig } from "@/lib/env";
import { normalizePhoneNumber } from "@/lib/phone";
import { checkRateLimit } from "@/lib/rate-limit";
import { requireAdminSession } from "@/modules/auth/session";
import { renderServiceFollowupTemplate } from "@/modules/consent/rules";
import { withUserRls } from "@/modules/db/pglite";
import { resolveCommunicationsProvider } from "@/modules/integrations/registry";

const testSmsSchema = z.object({
  toPhone: z.string().trim().min(7, "Enter a phone number to test."),
  confirmOwnerConsent: z.literal(true, {
    errorMap: () => ({
      message: "Please confirm this is your own phone number and you agree to receive a test text.",
    }),
  }),
});

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    const session = await requireAdminSession();
    const rl = checkRateLimit(`sms:test:${session.businessId}`, 5, 3600_000);
    if (!rl.allowed) {
      throw new AppError(
        `Test message limit reached. Please wait ${rl.retryAfterSeconds}s before testing again.`,
        429,
        "RATE_LIMITED"
      );
    }

    const body = testSmsSchema.parse(await request.json());
    const norm = normalizePhoneNumber(body.toPhone);
    if (!norm.valid || !norm.e164) {
      throw new AppError(norm.error ?? "Invalid phone number.", 400, "INVALID_PHONE");
    }

    const runtime = getRuntimeSafetyConfig();
    if (
      session.business.mode === "live" &&
      (runtime.globalSmsKillSwitch || !runtime.liveSmsEnabled || runtime.communicationsProvider !== "twilio")
    ) {
      throw new AppError(
        "Real texting is currently turned OFF by the safety switch. Complete Twilio setup first to send a live test text.",
        403,
        "LIVE_SMS_DISABLED"
      );
    }

    const previewBody = renderServiceFollowupTemplate(
      session.business.message_template,
      session.business.display_name || session.business.name
    );

    const provider = resolveCommunicationsProvider(session.business.mode);
    const result = await provider.sendSms({
      to: norm.e164,
      from: process.env.TWILIO_PHONE_NUMBER || "+15035550199",
      body: `[TEST] ${previewBody}`,
      businessId: session.businessId,
      consentRecordId: `owner_self_test_${session.userId}`,
    });

    await withUserRls(session.userId, async (tx) => {
      await tx.query(
        `INSERT INTO public.activity_events (business_id, actor_user_id, entity_type, entity_id, event_type, summary)
         VALUES ($1, $2, 'business', $1, 'sms.owner_test', $3);`,
        [
          session.businessId,
          session.userId,
          result.deliveryStatus === "simulated"
            ? `Sent simulated test message to owner phone ending in ${norm.last4}.`
            : `Sent live test message (${result.deliveryStatus}) to owner phone ending in ${norm.last4}.`,
        ]
      );
    });

    return jsonSuccess(
      {
        provider: result.provider,
        deliveryStatus: result.deliveryStatus,
        recipientDisplay: norm.nationalDisplay,
        previewText: `[TEST] ${previewBody}`,
      },
      200,
      requestId
    );
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
