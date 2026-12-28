import crypto from "crypto";
import { z } from "zod";
import { AppError, createRequestId, handleApiError, jsonSuccess } from "@/lib/errors";
import { checkRateLimit } from "@/lib/rate-limit";
import { requireSession } from "@/modules/auth/session";
import { processInboundSmsMessage } from "@/modules/conversations/service";

const simulateReplySchema = z.object({
  fromNumber: z.string().trim().min(7, "Customer phone number is required."),
  body: z.string().trim().min(1, "Simulated reply text is required.").max(1000),
  providerMessageSid: z.string().trim().max(80).optional(),
});

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    const session = await requireSession();
    if (session.business.mode !== "demo") {
      throw new AppError(
        "Simulated customer replies are strictly disabled in live mode.",
        403,
        "DEMO_ONLY_ENDPOINT"
      );
    }

    const rl = checkRateLimit(`demo:reply:${session.businessId}`, 40, 60_000);
    if (!rl.allowed) {
      throw new AppError(
        `Demo simulator rate limit reached. Wait ${rl.retryAfterSeconds}s.`,
        429,
        "RATE_LIMITED"
      );
    }

    const body = simulateReplySchema.parse(await request.json());
    const bizPrefix = session.businessId.replace(/-/g, "").slice(0, 8);
    const msgSid = body.providerMessageSid
      ? `SM_sim_${bizPrefix}_${body.providerMessageSid.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64)}`
      : `SM_sim_in_${bizPrefix}_${crypto.randomBytes(8).toString("hex")}`;

    const result = await processInboundSmsMessage({
      businessId: session.businessId,
      provider: "mock",
      providerMessageSid: msgSid,
      fromNumber: body.fromNumber,
      body: body.body,
    });

    return jsonSuccess(result, 201, requestId);
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
