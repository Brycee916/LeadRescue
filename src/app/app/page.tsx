import Link from "next/link";
import {
  CheckCircle2,
  Circle,
  PhoneCall,
  PhoneMissed,
  MessageSquare,
  MessagesSquare,
  CalendarCheck2,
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

function getInitials(name: string | null | undefined, phone: string): string {
  if (name && name.trim()) {
    const parts = name
      .replace(/\(Demo\)/gi, "")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
    }
    if (parts[0]) {
      return parts[0].slice(0, 2).toUpperCase();
    }
  }
  const digits = phone.replace(/\D/g, "");
  return digits.slice(-2) || "##";
}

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
      {/* Header & Modern Segmented Range Pill */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-foreground sm:text-[28px]">
            Overview
          </h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Missed calls, customer replies, and confirmed bookings over the last{" "}
            {summary.rangeDays} days.
          </p>
        </div>

        <div
          className="inline-flex self-start rounded-xl border border-border/80 bg-card p-1 shadow-[0_1px_2px_rgba(17,22,29,0.04)] sm:self-auto"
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
              className={`flex h-8 items-center rounded-lg px-3.5 text-xs font-semibold transition-all ${
                summary.rangeDays === opt.days
                  ? "bg-sidebar text-white shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {opt.label}
            </Link>
          ))}
        </div>
      </div>

      {/* Elevated 5-Tile Modern Metric Strip */}
      <div className="grid grid-cols-2 gap-3.5 sm:gap-4 lg:grid-cols-5">
        <div className="surface-elevated rounded-2xl border border-border/80 bg-card p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Incoming Calls
            </p>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-surface-subtle text-foreground/80">
              <PhoneCall className="h-4 w-4" />
            </span>
          </div>
          <p
            className="mt-3 font-display text-3xl font-extrabold tabular-nums tracking-tight text-foreground"
            data-testid="metric-incoming-calls"
          >
            {summary.incomingCalls}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {summary.answeredCalls} answered live
          </p>
        </div>

        <div className="surface-elevated rounded-2xl border border-border/80 bg-card p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Missed Calls
            </p>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-copper-soft text-copper">
              <PhoneMissed className="h-4 w-4" />
            </span>
          </div>
          <p
            className="mt-3 font-display text-3xl font-extrabold tabular-nums tracking-tight text-foreground"
            data-testid="metric-missed-calls"
          >
            {summary.missedCallsTotal}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {summary.missedBreakdown.noAnswer} no-ans · {summary.missedBreakdown.busy} busy ·{" "}
            {summary.missedBreakdown.failed} failed
          </p>
        </div>

        <div className="surface-elevated rounded-2xl border border-border/80 bg-card p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Follow-Up Texts
            </p>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 text-primary">
              <MessageSquare className="h-4 w-4" />
            </span>
          </div>
          <p
            className="mt-3 font-display text-3xl font-extrabold tabular-nums tracking-tight text-foreground"
            data-testid="metric-texts-sent"
          >
            {summary.eligibleTextBacksSent}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {summary.missedCallsWithValidConsent} with consent
          </p>
        </div>

        <div className="surface-elevated rounded-2xl border border-border/80 bg-card p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Customer Replies
            </p>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
              <MessagesSquare className="h-4 w-4" />
            </span>
          </div>
          <p
            className="mt-3 font-display text-3xl font-extrabold tabular-nums tracking-tight text-foreground"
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

        {/* Highlighted Booked Jobs & Revenue Card */}
        <div className="dark-panel-sheen surface-elevated col-span-2 rounded-2xl bg-sidebar p-4 text-white sm:p-5 lg:col-span-1">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
              Booked Jobs
            </p>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-emerald-300">
              <CalendarCheck2 className="h-4 w-4" />
            </span>
          </div>
          <p
            className="mt-3 font-display text-3xl font-extrabold tabular-nums tracking-tight text-white"
            data-testid="metric-booked-jobs"
          >
            {summary.bookedJobs}
          </p>
          <p className="mt-1 text-xs font-semibold text-emerald-300">
            {summary.confirmedBookedValueCents > 0
              ? `${formatCurrencyCents(summary.confirmedBookedValueCents)} confirmed`
              : "Confirmed by you"}
          </p>
        </div>
      </div>

      {/* Action Queues: Leads Needing Attention + Recent Leads */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="min-w-0">
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2 sm:items-center">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <CardTitle>Leads Needing Attention</CardTitle>
                {summary.leadsNeedingResponse.length > 0 && (
                  <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-copper px-1.5 text-[11px] font-bold tabular-nums text-white">
                    {summary.leadsNeedingResponse.length}
                  </span>
                )}
              </div>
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
              <div className="rounded-xl border border-dashed border-border bg-surface-subtle/50 p-6 text-center text-sm text-muted-foreground">
                All caught up! No new missed-call leads are waiting for a response.
              </div>
            ) : (
              <div className="space-y-1.5">
                {summary.leadsNeedingResponse.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-transparent px-2.5 py-2.5 transition-colors hover:border-border/80 hover:bg-surface-subtle/55"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-display text-xs font-bold ${
                          item.consentState === "granted_service_followup"
                            ? "bg-teal-50 text-primary ring-1 ring-teal-200/80"
                            : "bg-copper-soft text-copper ring-1 ring-copper-border"
                        }`}
                      >
                        {getInitials(item.contactName, item.contactPhone)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/app/leads/${item.id}`}
                          className="block truncate text-sm font-semibold text-foreground hover:text-primary hover:underline"
                        >
                          {item.contactName || formatPhoneDisplay(item.contactPhone)}
                        </Link>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs tabular-nums text-muted-foreground">
                          <span>{formatPhoneDisplay(item.contactPhone)}</span>
                          <span>·</span>
                          <span>{formatRelativeTime(item.createdAt)}</span>
                        </div>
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
              <div className="rounded-xl border border-dashed border-border bg-surface-subtle/50 p-6 text-center text-sm text-muted-foreground">
                No missed-call leads recorded in this period yet. Use{" "}
                <strong>Call Simulator</strong> above to test a missed call.
              </div>
            ) : (
              <div className="space-y-1.5">
                {summary.recentLeads.map((lead) => (
                  <div
                    key={lead.id}
                    className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-transparent px-2.5 py-2.5 transition-colors hover:border-border/80 hover:bg-surface-subtle/55"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-subtle font-display text-xs font-bold text-foreground/80 ring-1 ring-border/80">
                        {getInitials(lead.contactName, lead.contactPhone)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/app/leads/${lead.id}`}
                          className="block truncate text-sm font-semibold text-foreground hover:text-primary hover:underline"
                        >
                          {lead.contactName || formatPhoneDisplay(lead.contactPhone)}
                        </Link>
                        <p className="truncate text-xs text-muted-foreground">
                          {lead.summary || "Missed call inquiry"}
                        </p>
                      </div>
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
            <div className="flex items-center gap-4 pt-2 text-[11px] font-medium text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-primary" />
                Answered
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-copper" />
                Missed
              </span>
            </div>
          </CardHeader>
          <CardContent>
            {summary.dailyTrend.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No calls recorded in the selected date window.
              </p>
            ) : (
              <div className="space-y-3.5">
                {summary.dailyTrend.map((point) => {
                  const total = point.answered + point.missed || 1;
                  const missedPct = Math.round((point.missed / total) * 100);
                  return (
                    <div key={point.day} className="space-y-1.5 text-xs">
                      <div className="flex justify-between font-medium">
                        <span className="tabular-nums text-foreground">{point.day}</span>
                        <span className="tabular-nums text-muted-foreground">
                          {point.answered} answered · {point.missed} missed
                        </span>
                      </div>
                      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-primary/85">
                        <div
                          className="bg-copper transition-all"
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
              <ul className="space-y-3.5 text-xs">
                {summary.recentActivity.map((ev) => (
                  <li key={ev.id} className="relative border-l-2 border-border/90 pl-3.5">
                    <span
                      className="absolute -left-[5px] top-1.5 h-2 w-2 rounded-full bg-primary/70"
                      aria-hidden="true"
                    />
                    <p className="break-words leading-relaxed text-foreground">{ev.summary}</p>
                    <span className="mt-0.5 block text-[11px] tabular-nums text-muted-foreground">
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
              <div
                key={step.id}
                className="flex items-start gap-2.5 rounded-xl bg-surface-subtle/50 p-2.5 text-xs"
              >
                {step.completed ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                ) : (
                  <Circle className="mt-0.5 h-4 w-4 shrink-0 text-copper" />
                )}
                <div>
                  <p className="font-semibold text-foreground">{step.label}</p>
                  <p className="mt-0.5 text-muted-foreground">{step.detail}</p>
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
