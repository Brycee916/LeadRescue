import { createRequestId, handleApiError, jsonSuccess } from "@/lib/errors";
import { clearLocalSessionCookie } from "@/modules/auth/session";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/modules/db/supabase";

export async function POST() {
  const requestId = createRequestId();
  try {
    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      await supabase.auth.signOut().catch(() => undefined);
    }
    await clearLocalSessionCookie();
    return jsonSuccess({ signedOut: true, redirectTo: "/" }, 200, requestId);
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
