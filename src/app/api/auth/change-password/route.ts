import { z } from "zod";
import { AppError, createRequestId, handleApiError, jsonSuccess } from "@/lib/errors";
import { checkRateLimit, extractClientIp } from "@/lib/rate-limit";
import {
  changeLocalUserPassword,
  requireSession,
} from "@/modules/auth/session";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/modules/db/supabase";

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required.").max(128),
  newPassword: z
    .string()
    .min(8, "New password must be at least 8 characters.")
    .max(128, "New password must be 128 characters or fewer."),
});

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    const session = await requireSession();

    const ip = extractClientIp(request);
    const rl = checkRateLimit(`auth:change-password:${session.userId}:${ip}`, 10, 60_000);
    if (!rl.allowed) {
      throw new AppError(
        `Too many password update attempts. Try again in ${rl.retryAfterSeconds}s.`,
        429,
        "RATE_LIMITED"
      );
    }

    const body = changePasswordSchema.parse(await request.json());

    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { error: verifyErr } = await supabase.auth.signInWithPassword({
        email: session.email,
        password: body.currentPassword,
      });
      if (verifyErr) {
        throw new AppError("Current password is incorrect.", 401, "INVALID_CURRENT_PASSWORD");
      }
      const { error: updateErr } = await supabase.auth.updateUser({
        password: body.newPassword,
      });
      if (updateErr) {
        throw new AppError(
          updateErr.message || "Unable to update password.",
          400,
          "PASSWORD_UPDATE_FAILED"
        );
      }
      return jsonSuccess({ updated: true, provider: "supabase" }, 200, requestId);
    }

    await changeLocalUserPassword({
      userId: session.userId,
      businessId: session.businessId,
      currentPassword: body.currentPassword,
      newPassword: body.newPassword,
    });

    return jsonSuccess({ updated: true, provider: "local" }, 200, requestId);
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
