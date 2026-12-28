import { z } from "zod";
import { createRequestId, handleApiError, jsonSuccess } from "@/lib/errors";
import { getDemoAccountIds, setLocalSessionCookie } from "@/modules/auth/session";
import { getPg } from "@/modules/db/pglite";

const demoLoginSchema = z.object({
  persona: z.enum(["owner", "member"]).default("owner"),
});

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    // Ensure embedded Postgres & demo seed are initialized
    await getPg();
    let rawBody: unknown = {};
    try {
      rawBody = await request.json();
    } catch {
      rawBody = {};
    }
    const { persona } = demoLoginSchema.parse(rawBody);
    const demoIds = getDemoAccountIds();

    const userId =
      persona === "member" ? demoIds.coordinatorUserId : demoIds.ownerUserId;
    await setLocalSessionCookie(userId, demoIds.businessId);

    return jsonSuccess(
      {
        signedIn: true,
        mode: "demo",
        persona,
        redirectTo: "/app",
      },
      200,
      requestId
    );
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
