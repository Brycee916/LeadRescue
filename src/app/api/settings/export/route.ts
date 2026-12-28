import { createRequestId, handleApiError, jsonSuccess } from "@/lib/errors";
import { requireAdminSession } from "@/modules/auth/session";
import { exportBusinessTenantData } from "@/modules/businesses/service";

export async function GET() {
  const requestId = createRequestId();
  try {
    const session = await requireAdminSession();
    const payload = await exportBusinessTenantData(session.userId, session.businessId);
    const res = jsonSuccess(payload, 200, requestId);
    res.headers.set("Cache-Control", "no-store");
    res.headers.set(
      "Content-Disposition",
      `attachment; filename="leadrescue-export-${session.businessId.slice(0, 8)}.json"`
    );
    return res;
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
