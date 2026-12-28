import Link from "next/link";
import { Search, Inbox } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import {
  CallOutcomeBadge,
  ConsentStateBadge,
  ConversationStatusBadge,
  LeadStatusBadge,
} from "@/components/domain/status-badges";
import { LeadRowQuickActions } from "@/components/domain/lead-quick-actions";
import { formatPhoneDisplay } from "@/lib/phone";
import { formatDateTime, formatRelativeTime } from "@/lib/utils";
import { requireSession } from "@/modules/auth/session";
import { withUserRls } from "@/modules/db/pglite";
import { listLeadsForBusiness } from "@/modules/leads/service";

const STATUS_TABS = [
  { value: "all", label: "All" },
  { value: "new", label: "New" },
  { value: "contacted", label: "Contacted" },
  { value: "quoted", label: "Quoted" },
  { value: "booked", label: "Booked" },
  { value: "closed_lost", label: "Closed" },
  { value: "spam", label: "Spam" },
];

export default async function LeadsInboxPage({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string;
    callOutcome?: string;
    consentState?: string;
    assignedUserId?: string;
    rangeDays?: string;
    search?: string;
  }>;
}) {
  const session = await requireSession();
  const filters = await searchParams;
  const activeStatus = filters.status || "all";

  const [leads, members] = await Promise.all([
    listLeadsForBusiness(session.userId, session.businessId, {
      status: activeStatus,
      callOutcome: filters.callOutcome,
      consentState: filters.consentState,
      assignedUserId: filters.assignedUserId,
      search: filters.search,
      rangeDays: filters.rangeDays ? Number(filters.rangeDays) : undefined,
    }),
    withUserRls(session.userId, async (tx) => {
      const res = await tx.query<{ user_id: string; full_name: string | null }>(
        `SELECT bm.user_id, p.full_name
         FROM public.business_memberships bm
         JOIN public.profiles p ON p.id = bm.user_id
         WHERE bm.business_id = $1
         ORDER BY bm.created_at ASC;`,
        [session.businessId]
      );
      return res.rows;
    }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Leads Inbox</h1>
          <p className="text-sm text-muted-foreground">
            Every unanswered, busy, or failed call in one shared queue with clear consent status
            and ownership.
          </p>
        </div>
      </div>

      {/* Status Filter Pills */}
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Lead status filters">
        {STATUS_TABS.map((tab) => {
          const isCurrent = activeStatus === tab.value;
          return (
            <Link
              key={tab.value}
              href={`/app/leads?status=${tab.value}`}
              role="tab"
              aria-selected={isCurrent}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                isCurrent
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>

      {/* Search & Multi-Facet Filter Form */}
      <Card>
        <CardContent className="p-4">
          <form method="GET" action="/app/leads" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <input type="hidden" name="status" value={activeStatus} />
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                name="search"
                defaultValue={filters.search || ""}
                placeholder="Search caller name, phone, summary..."
                aria-label="Search leads"
                className="pl-9"
              />
            </div>

            <NativeSelect
              name="callOutcome"
              defaultValue={filters.callOutcome || "all"}
              aria-label="Filter by call outcome"
            >
              <option value="all">All Call Outcomes</option>
              <option value="no_answer">No Answer</option>
              <option value="busy">Busy</option>
              <option value="failed">Failed</option>
            </NativeSelect>

            <NativeSelect
              name="consentState"
              defaultValue={filters.consentState || "all"}
              aria-label="Filter by SMS consent"
            >
              <option value="all">All Consent States</option>
              <option value="granted_service_followup">Consent Granted</option>
              <option value="not_requested">No Consent (Manual Call)</option>
              <option value="denied">Consent Denied</option>
              <option value="revoked">Opted Out (STOP)</option>
            </NativeSelect>

            <NativeSelect
              name="assignedUserId"
              defaultValue={filters.assignedUserId || "all"}
              aria-label="Filter by assigned team member"
            >
              <option value="all">Any Assignee</option>
              <option value="unassigned">Unassigned</option>
              {members.map((m) => (
                <option key={m.user_id} value={m.user_id}>
                  {m.full_name || "Team Member"}
                </option>
              ))}
            </NativeSelect>

            <div className="flex gap-2">
              <Button type="submit" variant="secondary" className="flex-1">
                Apply
              </Button>
              <Button asChild variant="ghost">
                <Link href="/app/leads">Reset</Link>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Results: Desktop Table + Mobile Cards */}
      {leads.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <Inbox className="h-10 w-10 text-muted-foreground/60" />
            <h2 className="mt-3 text-base font-semibold">No leads match your current filters</h2>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Reset your search filters or use the Demo Call Simulator in the top banner to
              simulate a new missed plumbing call.
            </p>
            <Button asChild variant="outline" size="sm" className="mt-4">
              <Link href="/app/leads">Clear Filters</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Desktop Table */}
          <Card className="hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-muted/50 text-xs font-medium uppercase text-muted-foreground">
                  <tr>
                    <th className="px-3.5 py-3">Caller</th>
                    <th className="px-3 py-3">Time</th>
                    <th className="px-3 py-3">Outcome</th>
                    <th className="px-3 py-3">SMS Consent</th>
                    <th className="px-3 py-3">Thread</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-3 py-3">Assigned</th>
                    <th className="px-3.5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {leads.map((lead) => (
                    <tr key={lead.id} className="hover:bg-muted/30">
                      <td className="px-3.5 py-3">
                        <Link
                          href={`/app/leads/${lead.id}`}
                          className="font-semibold text-foreground hover:text-primary hover:underline"
                        >
                          {lead.contact_name || formatPhoneDisplay(lead.contact_phone)}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          {formatPhoneDisplay(lead.contact_phone)}
                        </p>
                        {lead.summary && (
                          <p className="mt-0.5 max-w-[200px] truncate text-xs text-muted-foreground">
                            {lead.summary}
                          </p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-xs text-muted-foreground">
                        <div>{formatDateTime(lead.call_started_at || lead.created_at)}</div>
                        <div>Active {formatRelativeTime(lead.updated_at)}</div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <CallOutcomeBadge outcome={lead.call_outcome} />
                      </td>
                      <td className="px-3 py-3">
                        <ConsentStateBadge
                          state={lead.consent_state}
                          isSuppressed={lead.is_suppressed}
                        />
                      </td>
                      <td className="px-3 py-3">
                        <ConversationStatusBadge status={lead.conversation_status} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <LeadStatusBadge status={lead.status} />
                      </td>
                      <td className="px-3 py-3 text-xs text-muted-foreground">
                        {lead.assigned_user_name || "Unassigned"}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3 text-right">
                        <div className="flex flex-col items-end gap-1.5">
                          <Button asChild size="sm" variant="default" className="h-7 px-3 text-xs">
                            <Link href={`/app/leads/${lead.id}`}>Open Lead</Link>
                          </Button>
                          <LeadRowQuickActions
                            leadId={lead.id}
                            currentStatus={lead.status}
                            contactPhone={lead.contact_phone}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Mobile Responsive Cards */}
          <div className="space-y-3 md:hidden">
            {leads.map((lead) => (
              <Card key={lead.id}>
                <CardContent className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link
                        href={`/app/leads/${lead.id}`}
                        className="font-semibold text-foreground hover:text-primary"
                      >
                        {lead.contact_name || formatPhoneDisplay(lead.contact_phone)}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {formatPhoneDisplay(lead.contact_phone)} ·{" "}
                        {formatRelativeTime(lead.created_at)}
                      </p>
                    </div>
                    <LeadStatusBadge status={lead.status} />
                  </div>

                  {lead.summary && (
                    <p className="text-xs text-muted-foreground">{lead.summary}</p>
                  )}

                  <div className="flex flex-wrap gap-1.5">
                    <CallOutcomeBadge outcome={lead.call_outcome} />
                    <ConsentStateBadge
                      state={lead.consent_state}
                      isSuppressed={lead.is_suppressed}
                    />
                    <ConversationStatusBadge status={lead.conversation_status} />
                  </div>

                  <div className="flex items-center justify-between border-t border-border pt-2.5">
                    <LeadRowQuickActions
                      leadId={lead.id}
                      currentStatus={lead.status}
                      contactPhone={lead.contact_phone}
                    />
                    <Button asChild size="sm" className="h-7 text-xs">
                      <Link href={`/app/leads/${lead.id}`}>Open Lead</Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
