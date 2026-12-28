import Link from "next/link";
import {
  CheckCircle2,
  Circle,
  PhoneCall,
  ArrowRight,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  CallOutcomeBadge,
  ConsentStateBadge,
  LeadStatusBadge,
} from "@/components/domain/status-badges";
import { formatPhoneDisplay } from "@/lib/phone";
import { formatCurrencyCents, formatRelativeTime } from "@/lib/utils";
import { getDashboardSummary } from "@/modules/analytics/service";
import { requireSession } from "@/modules/auth/session";

export default async function OverviewDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  const session = await requireSession();
  const params = await searchParams;
  const rangeStr = params.range || "30";
  const rangeDays = [7, 30, 90].includes(Number(rangeStr)) ? Number(rangeStr) : 30;

  const summary = await getDashboardSummary(session.userId, session.businessId, rangeDays);

  return (
    <div className="space-y-6">
      {/* Header & Range Selector */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-[26px]">
            Overview
          </h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Missed calls, customer replies, and confirmed bookings over the last{" "}
            {summary.rangeDays} days.
          </p>
        </div>

        <div
          className="inline-flex self-start rounded-md border border-border bg-card p-0.5 shadow-[0_1px_2px_rgba(16,24,40,0.03)] sm:self-auto"
          role="group"
          aria-label="Date range filter"
        >
          {[
            { days: 7, label: "7 days" },
            { days: 30, label: "30 days" },
            { days: 90, label: "90 days" },
          ].map((opt) => (
            <Link
              key={opt.days}
              href={`/app?range=${opt.days}`}
              className={`flex h-8 items-center rounded-[5px] px-3 text-xs font-medium transition-colors ${
                summary.rangeDays === opt.days
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {opt.label}
            </Link>
          ))}
        </div>
      </div>

      {/* Unified Horizontal KPI Strip */}
      <div className="grid grid-cols-2 overflow-hidden rounded-lg border border-border/90 bg-card shadow-[0_1px_2px_rgba(16,24,40,0.04)] lg:grid-cols-5">
        <div className="border-b border-r border-border/80 p-4 sm:p-5 lg:border-b-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Incoming Calls
          </p>
          <p
            className="mt-2 font-display text-3xl font-bold tabular-nums tracking-tight text-foreground"
            data-testid="metric-incoming-calls"
          >
            {summary.incomingCalls}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {summary.answeredCalls} answered live
          </p>
        </div>

        <div className="border-b border-border/80 p-4 sm:p-5 lg:border-b-0 lg:border-r">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Missed Calls
          </p>
          <p
            className="mt-2 font-display text-3xl font-bold tabular-nums tracking-tight text-foreground"
            data-testid="metric-missed-calls"
          >
            {summary.missedCallsTotal}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {summary.missedBreakdown.noAnswer} no-ans · {summary.missedBreakdown.busy} busy ·{" "}
            {summary.missedBreakdown.failed} failed
          </p>
        </div>

        <div className="border-b border-r border-border/80 p-4 sm:p-5 lg:border-b-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Follow-Up Texts
          </p>
          <p
            className="mt-2 font-display text-3xl font-bold tabular-nums tracking-tight text-foreground"
            data-testid="metric-texts-sent"
          >
            {summary.eligibleTextBacksSent}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {summary.missedCallsWithValidConsent} with consent
          </p>
        </div>

        <div className="border-b border-border/80 p-4 sm:p-5 lg:border-b-0 lg:border-r">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Customer Replies
          </p>
          <p
            className="mt-2 font-display text-3xl font-bold tabular-nums tracking-tight text-foreground"
            data-testid="metric-customer-replies"
          >
            {summary.customerRepliesReceived}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {summary.recoveredConversations} active threads
            {summary.medianResponseMinutes !== null
              ? ` · ${summary.medianResponseMinutes}m avg`
              : ""}
          </p>
        </div>

        <div className="col-span-2 p-4 sm:p-5 lg:col-span-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">
            Booked Jobs
          </p>
          <p
            className="mt-2 font-display text-3xl font-bold tabular-nums tracking-tight text-foreground"
            data-testid="metric-booked-jobs"
          >
            {summary.bookedJobs}
          </p>
          <p className="mt-1 text-xs font-medium text-emerald-800">
            {summary.confirmedBookedValueCents > 0
              ? `${formatCurrencyCents(summary.confirmedBookedValueCents)} confirmed`
              : "Confirmed by you"}
          </p>
        </div>
      </div>

      {/* Action Queues: Leads Needing Response + Recent Leads */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="min-w-0">
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2 sm:items-center">
            <div className="min-w-0 flex-1">
              <CardTitle>Leads Needing Attention</CardTitle>
              <CardDescription>
                Unworked missed calls or customers waiting on your reply
              </CardDescription>
            </div>
            <Button asChild variant="outline" size="sm" className="shrink-0">
              <Link href="/app/leads?status=new">View Inbox</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {summary.leadsNeedingResponse.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                All caught up! No new missed-call leads are waiting for a response.
              </div>
            ) : (
              <div className="divide-y divide-border">
                {summary.leadsNeedingResponse.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/app/leads/${item.id}`}
                        className="block truncate font-medium text-foreground hover:text-primary hover:underline"
                      >
                        {item.contactName || formatPhoneDisplay(item.contactPhone)}
                      </Link>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <span>{formatPhoneDisplay(item.contactPhone)}</span>
                        <span>·</span>
                        <span>{formatRelativeTime(item.createdAt)}</span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <ConsentStateBadge state={item.consentState} />
                      {item.consentState !== "granted_service_followup" ? (
                        <Button asChild size="sm" variant="secondary">
                          <a href={`tel:${item.contactPhone}`}>
                            <PhoneCall className="h-3.5 w-3.5" />
                            Call Back
                          </a>
                        </Button>
                      ) : (
                        <Button asChild size="sm" variant="outline">
                          <Link href={`/app/leads/${item.id}`}>
                            Reply <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2 sm:items-center">
            <div className="min-w-0 flex-1">
              <CardTitle>Recent Leads</CardTitle>
              <CardDescription>Latest missed-call opportunities captured</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm" className="shrink-0">
              <Link href="/app/leads">All Leads &rarr;</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {summary.recentLeads.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                No missed-call leads recorded in this period yet. Use{" "}
                <strong>Call Simulator</strong> above to test a missed call.
              </div>
            ) : (
              <div className="divide-y divide-border">
                {summary.recentLeads.map((lead) => (
                  <div
                    key={lead.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/app/leads/${lead.id}`}
                        className="block truncate font-medium hover:text-primary hover:underline"
                      >
                        {lead.contactName || formatPhoneDisplay(lead.contactPhone)}
                      </Link>
                      <p className="truncate text-xs text-muted-foreground">
                        {lead.summary || "Missed call inquiry"}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {lead.callOutcome && <CallOutcomeBadge outcome={lead.callOutcome} />}
                      <LeadStatusBadge status={lead.status} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bottom Row: Call Outcomes Trend, Recent Activity & Pilot Readiness Checklist */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Call Outcomes by Day</CardTitle>
            <CardDescription>Answered vs. missed inbound calls</CardDescription>
          </CardHeader>
          <CardContent>
            {summary.dailyTrend.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No calls recorded in the selected date window.
              </p>
            ) : (
              <div className="space-y-3">
                {summary.dailyTrend.map((point) => {
                  const total = point.answered + point.missed || 1;
                  const missedPct = Math.round((point.missed / total) * 100);
                  return (
                    <div key={point.day} className="space-y-1 text-xs">
                      <div className="flex justify-between font-medium">
                        <span>{point.day}</span>
                        <span className="text-muted-foreground">
                          {point.answered} answered · {point.missed} missed
                        </span>
                      </div>
                      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-emerald-100">
                        <div
                          className="bg-amber-500 transition-all"
                          style={{ width: `${missedPct}%` }}
                          title={`${point.missed} missed`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>Audit log of calls, consent gates &amp; replies</CardDescription>
          </CardHeader>
          <CardContent>
            {summary.recentActivity.length === 0 ? (
              <p className="text-sm text-muted-foreground">No workspace events recorded yet.</p>
            ) : (
              <ul className="space-y-3 text-xs">
                {summary.recentActivity.map((ev) => (
                  <li key={ev.id} className="border-l-2 border-border pl-3">
                    <p className="break-words text-foreground">{ev.summary}</p>
                    <span className="text-[11px] text-muted-foreground">
                      {formatRelativeTime(ev.created_at)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Live Pilot Readiness Checklist</CardTitle>
            <CardDescription>
              Required gates before enabling real calls or SMS
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {summary.setupChecklist.map((step) => (
              <div key={step.id} className="flex items-start gap-2.5 text-xs">
                {step.completed ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <Circle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                )}
                <div>
                  <p className="font-medium text-foreground">{step.label}</p>
                  <p className="text-muted-foreground">{step.detail}</p>
                </div>
              </div>
            ))}
            <div className="pt-2">
              <Button asChild variant="outline" size="sm" className="w-full">
                <Link href="/app/settings">Review Phone &amp; Compliance Settings</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
