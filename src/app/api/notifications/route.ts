import { createRequestId, handleApiError, jsonSuccess } from "@/lib/errors";
import { requireSession } from "@/modules/auth/session";
import {
  getNotificationsForUser,
  markNotificationsRead,
} from "@/modules/notifications/service";

export async function GET() {
  const requestId = createRequestId();
  try {
    const session = await requireSession();
    const data = await getNotificationsForUser(session.userId, session.businessId);
    return jsonSuccess(data, 200, requestId);
  } catch (error) {
    return handleApiError(error, requestId);
  }
}

export async function POST() {
  const requestId = createRequestId();
  try {
    const session = await requireSession();
    const res = await markNotificationsRead(session.userId, session.businessId);
    return jsonSuccess(res, 200, requestId);
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
