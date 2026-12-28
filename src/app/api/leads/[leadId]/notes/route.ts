import { z } from "zod";
import { createRequestId, handleApiError, jsonSuccess } from "@/lib/errors";
import { requireSession } from "@/modules/auth/session";
import { addInternalLeadNote } from "@/modules/leads/service";

const uuidSchema = z.string().uuid("Invalid lead ID.");

const noteSchema = z.object({
  body: z.string().trim().min(1, "Note cannot be empty.").max(2000),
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
    const { body } = noteSchema.parse(await request.json());

    const note = await addInternalLeadNote({
      userId: session.userId,
      businessId: session.businessId,
      leadId,
      body,
    });
    return jsonSuccess({ note }, 201, requestId);
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
