import { z } from "zod";
import { createRequestId, handleApiError, jsonSuccess } from "@/lib/errors";
import { requireSession } from "@/modules/auth/session";
import { suppressLeadContact } from "@/modules/leads/service";

const uuidSchema = z.string().uuid("Invalid lead ID.");

const suppressSchema = z.object({
  reason: z.string().trim().max(240).optional(),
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

    let rawBody: unknown = {};
    try {
      rawBody = await request.json();
    } catch {
      rawBody = {};
    }
    const body = suppressSchema.parse(rawBody);

    const result = await suppressLeadContact({
      userId: session.userId,
      businessId: session.businessId,
      leadId,
      reason: body.reason,
    });

    return jsonSuccess(result, 200, requestId);
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
