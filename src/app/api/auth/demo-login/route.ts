import { z } from "zod";
import { AppError, createRequestId, handleApiError, jsonSuccess } from "@/lib/errors";
import { checkRateLimit, extractClientIp } from "@/lib/rate-limit";
import { getDemoAccountIds, setLocalSessionCookie } from "@/modules/auth/session";
import { getPg } from "@/modules/db/pglite";

const demoLoginSchema = z.object({
  persona: z.enum(["owner", "member"]).default("owner"),
});

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    const demoDisabled =
      process.env.DEMO_LOGIN_ENABLED?.toLowerCase() === "false" ||
      (process.env.COMMUNICATIONS_PROVIDER === "twilio" &&
        process.env.LIVE_SMS_ENABLED === "true" &&
        process.env.DEMO_LOGIN_ENABLED?.toLowerCase() !== "true");

    if (demoDisabled) {
      throw new AppError(
        "Demo sign-in is disabled in this environment.",
        403,
        "DEMO_LOGIN_DISABLED"
      );
    }

    const ip = extractClientIp(request);
    const rl = checkRateLimit(`auth:demo:${ip}`, 30, 60_000);
    if (!rl.allowed) {
      throw new AppError(
        `Too many demo sign-in attempts. Try again in ${rl.retryAfterSeconds}s.`,
        429,
        "RATE_LIMITED"
      );
    }

    // Ensure embedded Postgres & demo seed are initialized
    await getPg();
    let rawBody: unknown = {};
    try {
      rawBody = await request.json();
    } catch {
      rawBody = {};
    }
    const { persona } = demoLoginSchema.parse(rawBody);
    const demoIds = getDemoAccountIds();

    const userId =
      persona === "member" ? demoIds.coordinatorUserId : demoIds.ownerUserId;
    await setLocalSessionCookie(userId, demoIds.businessId);

    return jsonSuccess(
      {
        signedIn: true,
        mode: "demo",
        persona,
        redirectTo: "/app",
      },
      200,
      requestId
    );
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
