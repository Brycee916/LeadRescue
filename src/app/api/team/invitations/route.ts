import { z } from "zod";
import { createRequestId, handleApiError, jsonSuccess } from "@/lib/errors";
import { requireAdminSession, requireSession } from "@/modules/auth/session";
import { createTeamInvitation, listTeamInvitations } from "@/modules/team/service";

const createInviteSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  invitedName: z.string().trim().max(100).optional(),
  role: z.enum(["admin", "member"]).default("member"),
});

export async function GET() {
  const requestId = createRequestId();
  try {
    const session = await requireSession();
    const invitations = await listTeamInvitations(session.userId, session.businessId);
    return jsonSuccess({ invitations }, 200, requestId);
  } catch (error) {
    return handleApiError(error, requestId);
  }
}

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    const session = await requireAdminSession();
    const body = createInviteSchema.parse(await request.json());

    const { invitation, rawToken } = await createTeamInvitation({
      actorUserId: session.userId,
      businessId: session.businessId,
      email: body.email,
      invitedName: body.invitedName,
      role: body.role,
    });

    const origin = new URL(request.url).origin;
    return jsonSuccess(
      {
        invitation,
        inviteUrl: `${origin}/invite/${rawToken}`,
      },
      201,
      requestId
    );
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
