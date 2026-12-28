import { z } from "zod";
import { createRequestId, handleApiError, jsonSuccess, AppError } from "@/lib/errors";
import { checkRateLimit, extractClientIp } from "@/lib/rate-limit";
import {
  authenticateLocalUser,
  setLocalSessionCookie,
} from "@/modules/auth/session";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/modules/db/supabase";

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

    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: body.email,
        password: body.password,
      });
      if (error || !data.user) {
        throw new AppError("Invalid email or password.", 401, "INVALID_CREDENTIALS");
      }
      return jsonSuccess(
        { signedIn: true, provider: "supabase", redirectTo: "/app" },
        200,
        requestId
      );
    }

    const auth = await authenticateLocalUser(body.email, body.password);
    await setLocalSessionCookie(auth.userId, auth.businessId);

    return jsonSuccess(
      { signedIn: true, provider: "local", redirectTo: "/app" },
      200,
      requestId
    );
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
