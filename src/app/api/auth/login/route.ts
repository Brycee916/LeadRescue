import { z } from "zod";
import { createRequestId, handleApiError, jsonSuccess, AppError } from "@/lib/errors";
import { checkRateLimit, extractClientIp } from "@/lib/rate-limit";
import {
  authenticateLocalUser,
  setLocalSessionCookie,
} from "@/modules/auth/session";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required.").max(128),
});

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    const ip = extractClientIp(request);
    const rl = checkRateLimit(`auth:login:${ip}`, 20, 60_000);
    if (!rl.allowed) {
      throw new AppError(
        `Too many sign-in attempts. Try again in ${rl.retryAfterSeconds}s.`,
        429,
        "RATE_LIMITED"
      );
    }

    const body = loginSchema.parse(await request.json());
    const auth = await authenticateLocalUser(body.email, body.password);
    await setLocalSessionCookie(auth.userId, auth.businessId);

    return jsonSuccess({ signedIn: true, redirectTo: "/app" }, 200, requestId);
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
