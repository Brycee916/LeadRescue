import { z } from "zod";
import { createRequestId, handleApiError, jsonSuccess } from "@/lib/errors";
import { requireAdminSession } from "@/modules/auth/session";
import { removeTeamMember, updateTeamMemberRole } from "@/modules/team/service";

const uuidSchema = z.string().uuid("Invalid member ID.");
const roleSchema = z.object({
  role: z.enum(["owner", "admin", "member"]),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ membershipId: string }> }
) {
  const requestId = createRequestId();
  try {
    const session = await requireAdminSession();
    const { membershipId: rawId } = await context.params;
    const membershipId = uuidSchema.parse(rawId);
    const { role } = roleSchema.parse(await request.json());

    const updated = await updateTeamMemberRole({
      actorUserId: session.userId,
      businessId: session.businessId,
      membershipId,
      nextRole: role,
    });
    return jsonSuccess({ member: updated }, 200, requestId);
  } catch (error) {
    return handleApiError(error, requestId);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ membershipId: string }> }
) {
  const requestId = createRequestId();
  try {
    const session = await requireAdminSession();
    const { membershipId: rawId } = await context.params;
    const membershipId = uuidSchema.parse(rawId);

    const result = await removeTeamMember({
      actorUserId: session.userId,
      businessId: session.businessId,
      membershipId,
    });
    return jsonSuccess(result, 200, requestId);
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
