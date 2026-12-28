import { z } from "zod";
import { createRequestId, handleApiError, jsonSuccess } from "@/lib/errors";
import { requireAdminSession } from "@/modules/auth/session";
import { requestBusinessDeletion } from "@/modules/businesses/service";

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
