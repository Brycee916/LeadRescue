import { createRequestId, handleApiError, jsonSuccess } from "@/lib/errors";
import { requireSession } from "@/modules/auth/session";
import { listConversationsForBusiness } from "@/modules/conversations/service";

export async function GET() {
  const requestId = createRequestId();
  try {
    const session = await requireSession();
    const conversations = await listConversationsForBusiness(
      session.userId,
      session.businessId
    );
    return jsonSuccess({ conversations }, 200, requestId);
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
