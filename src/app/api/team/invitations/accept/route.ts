import { z } from "zod";
import { AppError, createRequestId, handleApiError, jsonSuccess } from "@/lib/errors";
import { checkRateLimit, extractClientIp } from "@/lib/rate-limit";
import { setLocalSessionCookie } from "@/modules/auth/session";
import { acceptTeamInvitation } from "@/modules/team/service";

const acceptSchema = z.object({
  token: z.string().trim().min(16, "Invalid invitation link."),
  fullName: z.string().trim().min(2, "Please enter your full name.").max(100),
  password: z.string().min(8, "Choose a password with at least 8 characters.").max(128),
});

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    const ip = extractClientIp(request);
    const rl = checkRateLimit(`invite:accept:${ip}`, 15, 60_000);
    if (!rl.allowed) {
      throw new AppError(
        `Too many attempts. Try again in ${rl.retryAfterSeconds}s.`,
        429,
        "RATE_LIMITED"
      );
    }

    const body = acceptSchema.parse(await request.json());
    const joined = await acceptTeamInvitation({
      rawToken: body.token,
      fullName: body.fullName,
      password: body.password,
    });

    await setLocalSessionCookie(joined.userId, joined.businessId);
    return jsonSuccess(
      {
        joined: true,
        businessId: joined.businessId,
        redirectTo: "/app",
      },
      200,
      requestId
    );
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
