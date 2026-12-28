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
import { AddLeadButton } from "@/components/domain/add-lead-button";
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
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-[26px]">
            Leads Inbox
          </h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Missed calls and direct leads in one shared queue with clear consent status.
          </p>
        </div>
        <AddLeadButton />
      </div>

      {/* Status Filter Tabs (single scrollable row on mobile) */}
      <div
        className="-mx-1 flex flex-nowrap gap-1.5 overflow-x-auto px-1 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0"
        role="tablist"
        aria-label="Lead status filters"
      >
        {STATUS_TABS.map((tab) => {
          const isCurrent = activeStatus === tab.value;
          return (
            <Link
              key={tab.value}
              href={`/app/leads?status=${tab.value}`}
              role="tab"
              aria-selected={isCurrent}
              className={`inline-flex h-9 shrink-0 items-center rounded-md border px-3 text-[13px] font-medium transition-colors ${
                isCurrent
                  ? "border-primary bg-primary text-primary-foreground shadow-sm"
                  : "border-border bg-card text-foreground hover:bg-accent"
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>

      {/* Compact Search + Collapsible Advanced Filters */}
      <Card>
        <CardContent className="p-3 sm:p-4">
          <form method="GET" action="/app/leads" className="space-y-3">
            <input type="hidden" name="status" value={activeStatus} />
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  name="search"
                  defaultValue={filters.search || ""}
                  placeholder="Search caller, phone, or plumbing issue..."
                  aria-label="Search leads"
                  className="pl-9"
                />
              </div>
              <Button type="submit" variant="secondary" size="sm" className="min-h-[40px] shrink-0">
                Search
              </Button>
              {(filters.search ||
                (filters.callOutcome && filters.callOutcome !== "all") ||
                (filters.consentState && filters.consentState !== "all") ||
                (filters.assignedUserId && filters.assignedUserId !== "all")) && (
                <Button asChild variant="ghost" size="sm" className="min-h-[40px] shrink-0">
                  <Link href="/app/leads">Reset</Link>
                </Button>
              )}
            </div>

            <details
              open={Boolean(
                (filters.callOutcome && filters.callOutcome !== "all") ||
                  (filters.consentState && filters.consentState !== "all") ||
                  (filters.assignedUserId && filters.assignedUserId !== "all")
              )}
              className="group"
            >
              <summary className="cursor-pointer select-none text-xs font-semibold text-primary hover:underline">
                More Filters (Call Outcome, Text Consent, Team Member)
              </summary>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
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
                  <option value="all">All Text Consent States</option>
                  <option value="granted_service_followup">Text Consent Granted</option>
                  <option value="not_requested">No Consent (Call Back)</option>
                  <option value="denied">Consent Declined</option>
                  <option value="revoked">Opted Out (STOP)</option>
                </NativeSelect>

                <NativeSelect
                  name="assignedUserId"
                  defaultValue={filters.assignedUserId || "all"}
                  aria-label="Filter by assigned team member"
                >
                  <option value="all">Any Team Member</option>
                  <option value="unassigned">Unassigned</option>
                  {members.map((m) => (
                    <option key={m.user_id} value={m.user_id}>
                      {m.full_name || "Team Member"}
                    </option>
                  ))}
                </NativeSelect>

                <Button type="submit" variant="outline" className="min-h-[40px]">
                  Apply Filters
                </Button>
              </div>
            </details>
          </form>
        </CardContent>
      </Card>

      {/* Results: Spacious, Zero-Overflow Lead Cards (easy to read on every screen size) */}
      {leads.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <Inbox className="h-12 w-12 text-muted-foreground/60" />
            <h2 className="mt-3 text-lg font-bold">No leads match your current filters</h2>
            <p className="mt-1 max-w-md text-[15px] text-muted-foreground">
              Reset your search filters or click <strong>Simulate Call / SMS</strong> above to
              try a practice missed call.
            </p>
            <Button asChild variant="outline" className="mt-4">
              <Link href="/app/leads">Clear Filters</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {leads.map((lead) => (
            <Card key={lead.id} className="transition-shadow hover:shadow-md">
              <CardContent className="p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  {/* Left: Caller Identity, Summary & Badges */}
                  <div className="min-w-0 flex-1 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <Link
                        href={`/app/leads/${lead.id}`}
                        className="text-lg font-bold text-foreground hover:text-primary hover:underline"
                      >
                        {lead.contact_name || formatPhoneDisplay(lead.contact_phone)}
                      </Link>
                      <LeadStatusBadge status={lead.status} />
                      <ConsentStateBadge
                        state={lead.consent_state}
                        isSuppressed={lead.is_suppressed}
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                      <span className="font-semibold text-foreground">
                        {formatPhoneDisplay(lead.contact_phone)}
                      </span>
                      <span>Called {formatDateTime(lead.call_started_at || lead.created_at)}</span>
                      <span>Active {formatRelativeTime(lead.updated_at)}</span>
                      <span>
                        Assigned:{" "}
                        <strong className="text-foreground">
                          {lead.assigned_user_name || "Unassigned"}
                        </strong>
                      </span>
                    </div>

                    {lead.summary && (
                      <p className="text-[15px] text-foreground/90">{lead.summary}</p>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <CallOutcomeBadge outcome={lead.call_outcome} />
                      <ConversationStatusBadge status={lead.conversation_status} />
                    </div>
                  </div>

                  {/* Right: Big, unmistakable Action Buttons */}
                  <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-border pt-3 lg:flex-col lg:items-end lg:border-t-0 lg:pt-0">
                    <Button asChild size="default">
                      <Link href={`/app/leads/${lead.id}`}>Open Lead &rarr;</Link>
                    </Button>
                    <LeadRowQuickActions
                      leadId={lead.id}
                      currentStatus={lead.status}
                      contactPhone={lead.contact_phone}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
