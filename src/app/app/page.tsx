import Link from "next/link";
import {
  PhoneIncoming,
  PhoneMissed,
  MessageSquareShare,
  MessageSquareReply,
  CalendarCheck2,
  CheckCircle2,
  Circle,
  PhoneCall,
  ArrowRight,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-3xl font-bold tracking-tight">Overview</h1>
            {summary.businessMode === "demo" && (
              <Badge variant="warning">Practice Data</Badge>
            )}
          </div>
          <p className="mt-1 text-[15px] text-muted-foreground">
            Your missed calls, text replies, and confirmed booked jobs from the last{" "}
            {summary.rangeDays} days.
          </p>
        </div>

        <div
          className="inline-flex rounded-xl border-2 border-border bg-card p-1"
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
              className={`flex min-h-[40px] items-center rounded-lg px-4 py-1.5 text-sm font-semibold transition-colors ${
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

      {/* 5 Primary Query-Backed Metric Cards — large, clear numerals */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between text-foreground">
              <span className="text-sm font-semibold">Incoming Calls</span>
              <PhoneIncoming className="h-5 w-5 text-primary" />
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-4xl font-extrabold tracking-tight" data-testid="metric-incoming-calls">
              {summary.incomingCalls}
            </p>
            <p className="mt-1.5 text-sm text-muted-foreground">
              {summary.answeredCalls} answered live
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between text-foreground">
              <span className="text-sm font-semibold">Missed Calls</span>
              <PhoneMissed className="h-5 w-5 text-amber-700" />
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-4xl font-extrabold tracking-tight" data-testid="metric-missed-calls">
              {summary.missedCallsTotal}
            </p>
            <p className="mt-1.5 text-sm text-muted-foreground">
              {summary.missedBreakdown.noAnswer} no-ans · {summary.missedBreakdown.busy} busy ·{" "}
              {summary.missedBreakdown.failed} failed
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between text-foreground">
              <span className="text-sm font-semibold">Follow-Up Texts</span>
              <MessageSquareShare className="h-5 w-5 text-emerald-700" />
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-4xl font-extrabold tracking-tight" data-testid="metric-texts-sent">
              {summary.eligibleTextBacksSent}
            </p>
            <p className="mt-1.5 text-sm text-muted-foreground">
              {summary.missedCallsWithValidConsent} had permission
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between text-foreground">
              <span className="text-sm font-semibold">Customer Replies</span>
              <MessageSquareReply className="h-5 w-5 text-sky-700" />
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-4xl font-extrabold tracking-tight" data-testid="metric-customer-replies">
              {summary.customerRepliesReceived}
            </p>
            <p className="mt-1.5 text-sm text-muted-foreground">
              {summary.recoveredConversations} active threads
              {summary.medianResponseMinutes !== null
                ? ` · ${summary.medianResponseMinutes}m avg`
                : ""}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between text-foreground">
              <span className="text-sm font-semibold">Booked Jobs</span>
              <CalendarCheck2 className="h-5 w-5 text-emerald-800" />
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-4xl font-extrabold tracking-tight" data-testid="metric-booked-jobs">
              {summary.bookedJobs}
            </p>
            <p className="mt-1.5 text-sm text-muted-foreground">
              {summary.confirmedBookedValueCents > 0
                ? `${formatCurrencyCents(summary.confirmedBookedValueCents)} confirmed`
                : "Confirmed by you"}
            </p>
          </CardContent>
        </Card>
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
