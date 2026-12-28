import { z } from "zod";
import { createRequestId, handleApiError, jsonSuccess } from "@/lib/errors";
import { requireAdminSession, requireSession } from "@/modules/auth/session";
import {
  getBusinessSettingsBundle,
  updateBusinessProfileAndMessaging,
} from "@/modules/businesses/service";

const hourEntrySchema = z.object({
  weekday: z.number().int().min(0).max(6),
  opensAt: z.string().nullable(),
  closesAt: z.string().nullable(),
  isClosed: z.boolean(),
});

const safeWebsiteSchema = z
  .string()
  .trim()
  .max(200)
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === "https:" || parsed.protocol === "http:";
      } catch {
        return false;
      }
    },
    { message: "Website must be a valid http:// or https:// URL." }
  );

const patchBusinessSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  category: z.string().trim().min(2).max(60).optional(),
  website: safeWebsiteSchema.nullable().optional(),
  timezone: z.string().trim().min(2).max(80).optional(),
  serviceArea: z.string().trim().max(200).nullable().optional(),
  ownerEmail: z.string().trim().email().nullable().or(z.literal("")).optional(),
  displayName: z.string().trim().max(120).nullable().optional(),
  messageTemplate: z.string().trim().min(10).max(480).optional(),
  quietHoursStart: z.string().regex(/^\d{2}:\d{2}/).nullable().optional(),
  quietHoursEnd: z.string().regex(/^\d{2}:\d{2}/).nullable().optional(),
  dailySmsCap: z.number().int().min(0).max(500).optional(),
  hours: z.array(hourEntrySchema).max(7).optional(),
});

export async function GET() {
  const requestId = createRequestId();
  try {
    const session = await requireSession();
    const bundle = await getBusinessSettingsBundle(session.userId, session.businessId);
    return jsonSuccess({ ...bundle, viewerRole: session.role }, 200, requestId);
  } catch (error) {
    return handleApiError(error, requestId);
  }
}

export async function PATCH(request: Request) {
  const requestId = createRequestId();
  try {
    const session = await requireAdminSession();
    const body = patchBusinessSchema.parse(await request.json());

    const business = await updateBusinessProfileAndMessaging({
      userId: session.userId,
      businessId: session.businessId,
      ...body,
      ownerEmail: body.ownerEmail === "" ? null : body.ownerEmail,
    });
    return jsonSuccess({ business }, 200, requestId);
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
