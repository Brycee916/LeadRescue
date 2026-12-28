import { createRequestId, handleApiError, jsonSuccess } from "@/lib/errors";
import { requireAdminSession } from "@/modules/auth/session";
import { exportBusinessTenantData } from "@/modules/businesses/service";

export async function GET() {
  const requestId = createRequestId();
  try {
    const session = await requireAdminSession();
    const payload = await exportBusinessTenantData(session.userId, session.businessId);
    return jsonSuccess(payload, 200, requestId);
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
