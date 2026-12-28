import { NextResponse } from "next/server";
import { getRuntimeSafetyConfig } from "@/lib/env";
import { withServiceRole } from "@/modules/db/pglite";

export const dynamic = "force-dynamic";

/**
 * Unauthenticated operational health probe for hosting platforms & uptime monitors.
 * Never exposes secrets, phone numbers, credentials, or tenant PII.
 */
export async function GET() {
  const safety = getRuntimeSafetyConfig();
  const timestamp = new Date().toISOString();

  try {
    await withServiceRole(async (tx) => {
      await tx.query("SELECT 1 AS ok;");
    });

    return NextResponse.json(
      {
        ok: true,
        status: "healthy",
        database: "connected",
        runtime: {
          communicationsProvider: safety.communicationsProvider,
          liveCallsEnabled: safety.liveCallsEnabled,
          liveSmsEnabled: safety.liveSmsEnabled,
          globalSmsKillSwitch: safety.globalSmsKillSwitch,
        },
        timestamp,
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch {
    return NextResponse.json(
      {
        ok: false,
        status: "degraded",
        database: "unavailable",
        timestamp,
      },
      {
        status: 503,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }
}
