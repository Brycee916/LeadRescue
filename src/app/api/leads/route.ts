import { createRequestId, handleApiError, jsonSuccess } from "@/lib/errors";
import { requireSession } from "@/modules/auth/session";
import { listLeadsForBusiness } from "@/modules/leads/service";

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
