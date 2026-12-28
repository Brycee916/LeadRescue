import { z } from "zod";
import { createRequestId, handleApiError, jsonSuccess, AppError } from "@/lib/errors";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  registerLocalOwnerAndBusiness,
  setLocalSessionCookie,
} from "@/modules/auth/session";

const signupSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name.").max(100),
  email: z.string().trim().email("Enter a valid work email."),
  password: z.string().min(8, "Password must be at least 8 characters.").max(128),
  businessName: z.string().trim().min(2, "Enter your plumbing business name.").max(120),
  timezone: z.string().trim().min(2).max(80).default("America/Los_Angeles"),
  serviceArea: z.string().trim().max(160).optional(),
});

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    const ip = request.headers.get("x-forwarded-for") || "local";
    const rl = checkRateLimit(`auth:signup:${ip}`, 10, 60_000);
    if (!rl.allowed) {
      throw new AppError(
        `Too many sign-up attempts. Try again in ${rl.retryAfterSeconds}s.`,
        429,
        "RATE_LIMITED"
      );
    }

    const body = signupSchema.parse(await request.json());
    const created = await registerLocalOwnerAndBusiness(body);
    await setLocalSessionCookie(created.userId, created.businessId);

    return jsonSuccess(
      { created: true, businessId: created.businessId, redirectTo: "/app" },
      201,
      requestId
    );
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
