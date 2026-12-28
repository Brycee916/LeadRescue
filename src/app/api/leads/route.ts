import { z } from "zod";
import { AppError, createRequestId, handleApiError, jsonSuccess } from "@/lib/errors";
import { checkRateLimit, extractClientIp } from "@/lib/rate-limit";
import { requireSession } from "@/modules/auth/session";
import { createManualLead, listLeadsForBusiness } from "@/modules/leads/service";

const createLeadSchema = z.object({
  phoneNumber: z.string().trim().min(7, "Enter a valid phone number.").max(32),
  callerName: z.string().trim().max(120).optional(),
  summary: z.string().trim().max(500).optional(),
});

export async function GET(request: Request) {
  const requestId = createRequestId();
  try {
    const session = await requireSession();
    const { searchParams } = new URL(request.url);
    const rangeRaw = searchParams.get("rangeDays");
    const rangeDays = rangeRaw ? Number.parseInt(rangeRaw, 10) : undefined;

    const leads = await listLeadsForBusiness(session.userId, session.businessId, {
      status: searchParams.get("status") || undefined,
      callOutcome: searchParams.get("callOutcome") || undefined,
      consentState: searchParams.get("consentState") || undefined,
      assignedUserId: searchParams.get("assignedUserId") || undefined,
      search: searchParams.get("search") || undefined,
      rangeDays: Number.isFinite(rangeDays) ? rangeDays : undefined,
    });

    return jsonSuccess({ leads }, 200, requestId);
  } catch (error) {
    return handleApiError(error, requestId);
  }
}

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    const session = await requireSession();
    const ip = extractClientIp(request);
    const rl = checkRateLimit(`leads:create:${session.businessId}:${ip}`, 30, 60_000);
    if (!rl.allowed) {
      throw new AppError(
        `Too many leads added in a short time. Try again in ${rl.retryAfterSeconds}s.`,
        429,
        "RATE_LIMITED"
      );
    }

    const body = createLeadSchema.parse(await request.json());
    const created = await createManualLead({
      userId: session.userId,
      businessId: session.businessId,
      phoneNumber: body.phoneNumber,
      callerName: body.callerName,
      summary: body.summary,
    });

    return jsonSuccess(created, 201, requestId);
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
