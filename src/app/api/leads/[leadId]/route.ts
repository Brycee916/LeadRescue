import { z } from "zod";
import { createRequestId, handleApiError, jsonSuccess } from "@/lib/errors";
import { requireSession } from "@/modules/auth/session";
import { getLeadDetail, updateLeadFields } from "@/modules/leads/service";

const uuidSchema = z.string().uuid("Invalid lead ID.");

const updateLeadSchema = z.object({
  status: z
    .enum(["new", "contacted", "quoted", "booked", "closed_lost", "spam"])
    .optional(),
  summary: z.string().max(500).optional(),
  serviceCategory: z.string().max(100).optional(),
  contactDisplayName: z.string().max(120).optional(),
  bookedValueCents: z.number().int().min(0).max(100_000_000).nullable().optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ leadId: string }> }
) {
  const requestId = createRequestId();
  try {
    const session = await requireSession();
    const { leadId: rawLeadId } = await context.params;
    const leadId = uuidSchema.parse(rawLeadId);
    const detail = await getLeadDetail(session.userId, session.businessId, leadId);
    return jsonSuccess(detail, 200, requestId);
  } catch (error) {
    return handleApiError(error, requestId);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ leadId: string }> }
) {
  const requestId = createRequestId();
  try {
    const session = await requireSession();
    const { leadId: rawLeadId } = await context.params;
    const leadId = uuidSchema.parse(rawLeadId);
    const body = updateLeadSchema.parse(await request.json());

    const updated = await updateLeadFields({
      userId: session.userId,
      businessId: session.businessId,
      leadId,
      ...body,
    });
    return jsonSuccess({ lead: updated }, 200, requestId);
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
