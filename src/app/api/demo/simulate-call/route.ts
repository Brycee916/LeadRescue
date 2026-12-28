import crypto from "crypto";
import { z } from "zod";
import { AppError, createRequestId, handleApiError, jsonSuccess } from "@/lib/errors";
import { checkRateLimit } from "@/lib/rate-limit";
import { requireSession } from "@/modules/auth/session";
import { processInboundCallOutcome } from "@/modules/calls/service";

const simulateCallSchema = z.object({
  fromNumber: z.string().trim().min(7, "Caller phone number is required."),
  callerName: z.string().trim().max(100).optional(),
  outcome: z.enum(["answered", "no_answer", "busy", "failed"]),
  consentState: z.enum([
    "not_requested",
    "granted_service_followup",
    "denied",
    "unknown",
  ]),
  durationSeconds: z.number().int().min(0).max(3600).optional(),
  providerCallSid: z.string().trim().max(80).optional(),
  enforceQuietHours: z.boolean().optional(),
});

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    const session = await requireSession();
    if (session.business.mode !== "demo") {
      throw new AppError(
        "Demo call simulation is strictly disabled in live mode.",
        403,
        "DEMO_ONLY_ENDPOINT"
      );
    }

    const rl = checkRateLimit(`demo:call:${session.businessId}`, 40, 60_000);
    if (!rl.allowed) {
      throw new AppError(
        `Demo simulator rate limit reached. Wait ${rl.retryAfterSeconds}s.`,
        429,
        "RATE_LIMITED"
      );
    }

    const body = simulateCallSchema.parse(await request.json());
    // Namespace any caller-supplied SID by tenant so simulated calls can never collide across businesses
    const bizPrefix = session.businessId.replace(/-/g, "").slice(0, 8);
    const callSid = body.providerCallSid
      ? `CA_sim_${bizPrefix}_${body.providerCallSid.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64)}`
      : `CA_sim_${bizPrefix}_${crypto.randomBytes(8).toString("hex")}`;

    const result = await processInboundCallOutcome({
      businessId: session.businessId,
      provider: "mock",
      providerCallSid: callSid,
      fromNumber: body.fromNumber,
      callerName: body.callerName,
      rawCallStatus: body.outcome,
      durationSeconds: body.durationSeconds,
      consentChoice: body.consentState,
      consentSource:
        body.consentState === "granted_service_followup"
          ? "demo_simulator_ivr_press_1"
          : "demo_simulator_no_consent",
      affirmativeAction:
        body.consentState === "granted_service_followup" ? "SIMULATED_DTMF_1" : "NONE",
      enforceQuietHours: body.enforceQuietHours ?? false,
    });

    return jsonSuccess(result, 201, requestId);
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
