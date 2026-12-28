import { z } from "zod";
import { createRequestId, handleApiError, jsonSuccess } from "@/lib/errors";
import { requireAdminSession } from "@/modules/auth/session";
import { revokeTeamInvitation } from "@/modules/team/service";

const uuidSchema = z.string().uuid("Invalid invitation ID.");

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ invitationId: string }> }
) {
  const requestId = createRequestId();
  try {
    const session = await requireAdminSession();
    const { invitationId: rawId } = await context.params;
    const invitationId = uuidSchema.parse(rawId);
    const result = await revokeTeamInvitation({
      actorUserId: session.userId,
      businessId: session.businessId,
      invitationId,
    });
    return jsonSuccess(result, 200, requestId);
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
