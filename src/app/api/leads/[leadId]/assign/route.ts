import { z } from "zod";
import { createRequestId, handleApiError, jsonSuccess } from "@/lib/errors";
import { requireSession } from "@/modules/auth/session";
import { assignLeadToMember } from "@/modules/leads/service";

const uuidSchema = z.string().uuid("Invalid lead ID.");

const assignSchema = z.object({
  assignedUserId: z.string().uuid().nullable(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ leadId: string }> }
) {
  const requestId = createRequestId();
  try {
    const session = await requireSession();
    const { leadId: rawLeadId } = await context.params;
    const leadId = uuidSchema.parse(rawLeadId);
    const { assignedUserId } = assignSchema.parse(await request.json());

    const lead = await assignLeadToMember({
      actorUserId: session.userId,
      businessId: session.businessId,
      leadId,
      assignedUserId,
    });
    return jsonSuccess({ lead }, 200, requestId);
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
