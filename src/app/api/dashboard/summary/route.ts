import { createRequestId, handleApiError, jsonSuccess } from "@/lib/errors";
import { getDashboardSummary } from "@/modules/analytics/service";
import { requireSession } from "@/modules/auth/session";

export async function GET(request: Request) {
  const requestId = createRequestId();
  try {
    const session = await requireSession();
    const { searchParams } = new URL(request.url);
    const rangeParam = searchParams.get("range") || "30d";
    const parsedDays = Number.parseInt(rangeParam.replace(/d$/i, ""), 10);
    const rangeDays = Number.isFinite(parsedDays) && parsedDays > 0 ? parsedDays : 30;

    const summary = await getDashboardSummary(session.userId, session.businessId, rangeDays);
    return jsonSuccess(summary, 200, requestId);
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
