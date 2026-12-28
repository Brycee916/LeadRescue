import Link from "next/link";
import { PhoneCall, Lock } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  CallOutcomeBadge,
  ConsentStateBadge,
  LeadStatusBadge,
} from "@/components/domain/status-badges";
import { formatPhoneDisplay } from "@/lib/phone";
import { formatDateTime } from "@/lib/utils";
import { requireSession } from "@/modules/auth/session";
import { listCallsForBusiness } from "@/modules/calls/service";

const OUTCOME_FILTERS = [
  { value: "all", label: "All Calls" },
  { value: "answered", label: "Answered" },
  { value: "no_answer", label: "No Answer" },
  { value: "busy", label: "Busy" },
  { value: "failed", label: "Failed" },
];

export default async function CallActivityPage({
  searchParams,
}: {
  searchParams: Promise<{ outcome?: string }>;
}) {
  const session = await requireSession();
  const { outcome = "all" } = await searchParams;
  const isAdmin = session.role === "owner" || session.role === "admin";

  const calls = await listCallsForBusiness(session.userId, session.businessId, {
    outcome,
    includeDebugFields: isAdmin,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Call Activity</h1>
          <p className="text-sm text-muted-foreground">
            Chronological log of all inbound calls—including answered calls that intentionally do
            not generate missed-call leads.
          </p>
        </div>
        {!isAdmin && (
          <Badge variant="outline" className="gap-1">
            <Lock className="h-3 w-3" /> Raw provider SIDs hidden for Member role
          </Badge>
        )}
      </div>

      <div
        className="-mx-1 flex flex-nowrap gap-1.5 overflow-x-auto px-1 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0"
        role="tablist"
        aria-label="Call outcome filters"
      >
        {OUTCOME_FILTERS.map((f) => {
          const current = outcome === f.value;
          return (
            <Link
              key={f.value}
              href={`/app/calls?outcome=${f.value}`}
              className={`inline-flex h-9 shrink-0 items-center rounded-md border px-3 text-[13px] font-medium transition-colors ${
                current
                  ? "border-primary bg-primary text-primary-foreground shadow-sm"
                  : "border-border bg-card text-foreground hover:bg-accent"
              }`}
            >
              {f.label}
            </Link>
          );
        })}
      </div>

      {calls.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <PhoneCall className="h-10 w-10 text-muted-foreground/60" />
            <h2 className="mt-3 text-base font-semibold">No calls logged for this filter</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Use the Demo Call Simulator above to simulate answered or missed inbound calls.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Mobile Call Cards */}
          <div className="space-y-3 md:hidden">
            {calls.map((c) => (
              <Card key={c.id} className="min-w-0">
                <CardContent className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-base font-bold text-foreground">
                        {c.contact_name || formatPhoneDisplay(c.from_number)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatPhoneDisplay(c.from_number)} · {formatDateTime(c.created_at)}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-medium text-muted-foreground">
                      {c.duration_seconds ?? 0}s
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <CallOutcomeBadge outcome={c.normalized_status} />
                    <ConsentStateBadge state={c.consent_state} />
                    {c.lead_id && <LeadStatusBadge status={c.lead_status} />}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5">
                    <Button asChild size="sm" variant="secondary">
                      <a href={`tel:${c.from_number}`}>
                        <PhoneCall className="h-3.5 w-3.5" />
                        Call Back
                      </a>
                    </Button>
                    {c.lead_id ? (
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/app/leads/${c.lead_id}`}>View Lead &rarr;</Link>
                      </Button>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        Answered (no missed lead)
                      </span>
                    )}
                  </div>

                  {isAdmin && (
                    <details className="text-xs">
                      <summary className="cursor-pointer font-medium text-primary">
                        Inspect metadata
                      </summary>
                      <div className="mt-1.5 space-y-0.5 break-all rounded bg-muted p-2 font-mono text-[11px]">
                        <div>Provider: {c.provider}</div>
                        <div>Raw status: {c.provider_status || "—"}</div>
                        <div>SID: {c.provider_call_sid || "—"}</div>
                        <div>Ref: {c.raw_event_reference || "—"}</div>
                      </div>
                    </details>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Desktop Call Table */}
          <Card className="hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-muted/50 text-xs font-medium uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3">Caller</th>
                    <th className="px-4 py-3">Outcome</th>
                    <th className="px-4 py-3">Duration</th>
                    <th className="px-4 py-3">Consent Captured</th>
                    <th className="px-4 py-3">Lead Link</th>
                    {isAdmin && <th className="px-4 py-3">Admin Debug</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {calls.map((c) => (
                    <tr key={c.id} className="hover:bg-muted/30">
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                        {formatDateTime(c.created_at)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium">
                          {c.contact_name || formatPhoneDisplay(c.from_number)}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {formatPhoneDisplay(c.from_number)} &rarr;{" "}
                          {formatPhoneDisplay(c.to_number)}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <CallOutcomeBadge outcome={c.normalized_status} />
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {c.duration_seconds ?? 0}s
                      </td>
                      <td className="px-4 py-3">
                        <ConsentStateBadge state={c.consent_state} />
                      </td>
                      <td className="px-4 py-3">
                        {c.lead_id ? (
                          <div className="flex items-center gap-2">
                            <LeadStatusBadge status={c.lead_status} />
                            <Button asChild variant="link" size="sm" className="h-auto p-0 text-xs">
                              <Link href={`/app/leads/${c.lead_id}`}>View Lead</Link>
                            </Button>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            None (Answered / Non-missed)
                          </span>
                        )}
                      </td>
                      {isAdmin && (
                        <td className="px-4 py-3">
                          <details className="text-xs">
                            <summary className="cursor-pointer font-medium text-primary">
                              Inspect metadata
                            </summary>
                            <div className="mt-1.5 space-y-0.5 rounded bg-muted p-2 font-mono text-[11px]">
                              <div>Provider: {c.provider}</div>
                              <div>Raw status: {c.provider_status || "—"}</div>
                              <div>SID: {c.provider_call_sid || "—"}</div>
                              <div>Ref: {c.raw_event_reference || "—"}</div>
                            </div>
                          </details>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
