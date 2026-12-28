import { z } from "zod";
import { createRequestId, handleApiError, jsonSuccess } from "@/lib/errors";
import {
  clearLocalSessionCookie,
  requireAdminSession,
  requireSession,
} from "@/modules/auth/session";
import {
  cancelBusinessDeletionRequest,
  permanentlyDeleteBusinessWorkspace,
  requestBusinessDeletion,
} from "@/modules/businesses/service";

const confirmSchema = z.object({
  confirmPhrase: z.literal("DELETE MY WORKSPACE"),
});

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    const session = await requireAdminSession();
    confirmSchema.parse(await request.json());
    const business = await requestBusinessDeletion(session.userId, session.businessId);
    return jsonSuccess(
      {
        deletionRequestedAt: business.deletion_requested_at,
      },
      200,
      requestId
    );
  } catch (error) {
    return handleApiError(error, requestId);
  }
}

export async function DELETE() {
  const requestId = createRequestId();
  try {
    const session = await requireAdminSession();
    await cancelBusinessDeletionRequest(session.userId, session.businessId);
    return jsonSuccess({ canceled: true }, 200, requestId);
  } catch (error) {
    return handleApiError(error, requestId);
  }
}

export async function PUT(request: Request) {
  const requestId = createRequestId();
  try {
    const session = await requireSession();
    confirmSchema.parse(await request.json());
    await permanentlyDeleteBusinessWorkspace(session.userId, session.businessId);
    await clearLocalSessionCookie();
    return jsonSuccess({ deleted: true, redirectTo: "/" }, 200, requestId);
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
