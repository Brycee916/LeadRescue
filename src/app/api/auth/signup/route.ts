import { z } from "zod";
import { createRequestId, handleApiError, jsonSuccess, AppError } from "@/lib/errors";
import { checkRateLimit, extractClientIp } from "@/lib/rate-limit";
import {
  registerLocalOwnerAndBusiness,
  setLocalSessionCookie,
} from "@/modules/auth/session";
import {
  createSupabaseServerClient,
  createSupabaseServiceRoleClient,
  isSupabaseConfigured,
} from "@/modules/db/supabase";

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
    const ip = extractClientIp(request);
    const rl = checkRateLimit(`auth:signup:${ip}`, 10, 60_000);
    if (!rl.allowed) {
      throw new AppError(
        `Too many sign-up attempts. Try again in ${rl.retryAfterSeconds}s.`,
        429,
        "RATE_LIMITED"
      );
    }

    const body = signupSchema.parse(await request.json());

    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase.auth.signUp({
        email: body.email,
        password: body.password,
        options: {
          data: {
            full_name: body.fullName,
          },
        },
      });
      if (error || !data.user) {
        throw new AppError(
          error?.message || "Unable to create account.",
          400,
          "SIGNUP_FAILED"
        );
      }

      // Provision initial profile, business, membership, phone settings & hours via server-only service role
      if (process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
        const admin = createSupabaseServiceRoleClient();
        await admin.from("profiles").upsert({
          id: data.user.id,
          full_name: body.fullName.trim(),
          email: body.email.trim().toLowerCase(),
        });
        const { data: biz, error: bizErr } = await admin
          .from("businesses")
          .insert({
            name: body.businessName.trim(),
            display_name: body.businessName.trim(),
            category: "plumbing",
            timezone: body.timezone,
            service_area: body.serviceArea?.trim() || null,
            owner_email: body.email.trim().toLowerCase(),
            mode: "demo",
          })
          .select("id")
          .single();
        if (!bizErr && biz) {
          await admin.from("business_memberships").insert({
            business_id: biz.id,
            user_id: data.user.id,
            role: "owner",
          });
          await admin.from("business_phone_settings").insert({
            business_id: biz.id,
            provider: "mock",
            ring_timeout_seconds: 20,
            sms_mode: "disabled",
            sms_enabled: false,
          });
          await admin.from("business_hours").insert(
            Array.from({ length: 7 }).map((_, day) => ({
              business_id: biz.id,
              weekday: day,
              opens_at: day === 0 ? null : "08:00",
              closes_at: day === 0 ? null : "17:00",
              is_closed: day === 0,
            }))
          );
        }
      }

      return jsonSuccess(
        {
          created: true,
          provider: "supabase",
          needsEmailConfirmation: !data.session,
          redirectTo: data.session ? "/app" : "/login",
        },
        201,
        requestId
      );
    }

    const created = await registerLocalOwnerAndBusiness(body);
    await setLocalSessionCookie(created.userId, created.businessId);

    return jsonSuccess(
      {
        created: true,
        provider: "local",
        businessId: created.businessId,
        redirectTo: "/app",
      },
      201,
      requestId
    );
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
