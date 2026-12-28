import { z } from "zod";
import { createRequestId, handleApiError, jsonSuccess } from "@/lib/errors";
import { requireAdminSession } from "@/modules/auth/session";
import { updateBusinessPhoneSettings } from "@/modules/businesses/service";

const patchPhoneSchema = z.object({
  destinationPhone: z.string().trim().max(30).optional(),
  trackingPhoneNumber: z.string().trim().max(30).optional(),
  ringTimeoutSeconds: z.number().int().min(5).max(60).optional(),
  consentPromptText: z.string().trim().min(15).max(480).optional(),
  consentPromptVersion: z.string().trim().min(1).max(40).optional(),
});

export async function PATCH(request: Request) {
  const requestId = createRequestId();
  try {
    const session = await requireAdminSession();
    const body = patchPhoneSchema.parse(await request.json());

    const phoneSettings = await updateBusinessPhoneSettings({
      userId: session.userId,
      businessId: session.businessId,
      ...body,
    });
    return jsonSuccess({ phoneSettings }, 200, requestId);
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
