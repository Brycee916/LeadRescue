import { buildCsvDocument } from "@/lib/csv";
import { createRequestId, handleApiError, jsonSuccess } from "@/lib/errors";
import { requireAdminSession } from "@/modules/auth/session";
import { exportBusinessTenantData } from "@/modules/businesses/service";
import { listCallsForBusiness } from "@/modules/calls/service";
import { listLeadsForBusiness } from "@/modules/leads/service";

export async function GET(request: Request) {
  const requestId = createRequestId();
  try {
    const session = await requireAdminSession();
    const { searchParams } = new URL(request.url);
    const format = (searchParams.get("format") || "json").toLowerCase();
    const slug = session.businessId.slice(0, 8);

    if (format === "leads-csv" || format === "csv") {
      const leads = await listLeadsForBusiness(session.userId, session.businessId);
      const csv = buildCsvDocument(
        [
          "Caller Name",
          "Phone Number",
          "Lead Status",
          "Call Outcome",
          "Text Permission",
          "Opted Out (STOP)",
          "Assigned To",
          "Summary",
          "Confirmed Value ($)",
          "Created At",
        ],
        leads.map((l) => [
          l.contact_name || "",
          l.contact_phone,
          l.status,
          l.call_outcome || "",
          l.consent_state,
          l.is_suppressed ? "Yes" : "No",
          l.assigned_user_name || "Unassigned",
          l.summary || "",
          l.booked_value_cents !== null ? (l.booked_value_cents / 100).toFixed(2) : "",
          l.created_at,
        ])
      );
      return new Response(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Cache-Control": "no-store",
          "Content-Disposition": `attachment; filename="leadrescue-leads-${slug}.csv"`,
          "x-request-id": requestId,
        },
      });
    }

    if (format === "calls-csv") {
      const calls = await listCallsForBusiness(session.userId, session.businessId, {
        includeDebugFields: false,
      });
      const csv = buildCsvDocument(
        [
          "Date & Time",
          "Caller Name",
          "Caller Phone",
          "Tracking Number",
          "Call Outcome",
          "Duration (Seconds)",
          "Text Permission",
          "Lead Status",
        ],
        calls.map((c) => [
          c.created_at,
          c.contact_name || "",
          c.from_number,
          c.to_number,
          c.normalized_status,
          c.duration_seconds ?? 0,
          c.consent_state,
          c.lead_status || "No lead (answered)",
        ])
      );
      return new Response(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Cache-Control": "no-store",
          "Content-Disposition": `attachment; filename="leadrescue-calls-${slug}.csv"`,
          "x-request-id": requestId,
        },
      });
    }

    const payload = await exportBusinessTenantData(session.userId, session.businessId);
    const res = jsonSuccess(payload, 200, requestId);
    res.headers.set("Cache-Control", "no-store");
    res.headers.set(
      "Content-Disposition",
      `attachment; filename="leadrescue-export-${slug}.json"`
    );
    return res;
  } catch (error) {
    return handleApiError(error, requestId);
  }
}
