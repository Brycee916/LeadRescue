import { createRequestId, handleApiError, jsonSuccess } from "@/lib/errors";
import { clearLocalSessionCookie } from "@/modules/auth/session";

export async function POST() {
  const requestId = createRequestId();
  try {
    await clearLocalSessionCookie();
    return jsonSuccess({ signedOut: true, redirectTo: "/" }, 200, requestId);
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
