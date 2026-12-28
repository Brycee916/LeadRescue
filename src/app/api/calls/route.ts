import { createRequestId, handleApiError, jsonSuccess } from "@/lib/errors";
import { requireSession } from "@/modules/auth/session";
import { listCallsForBusiness } from "@/modules/calls/service";

export async function GET(request: Request) {
  const requestId = createRequestId();
  try {
    const session = await requireSession();
    const { searchParams } = new URL(request.url);
    const outcome = searchParams.get("outcome") || undefined;
    const isAdmin = session.role === "owner" || session.role === "admin";

    const calls = await listCallsForBusiness(session.userId, session.businessId, {
      outcome,
      includeDebugFields: isAdmin,
    });
    return jsonSuccess({ calls, isAdmin }, 200, requestId);
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
