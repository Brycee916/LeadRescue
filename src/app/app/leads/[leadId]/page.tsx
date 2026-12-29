import Link from "next/link";
import { notFound } from "next/navigation";
import { PhoneCall, ShieldCheck, ArrowLeft, Clock, FileText } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  CallOutcomeBadge,
  ConsentStateBadge,
  LeadStatusBadge,
} from "@/components/domain/status-badges";
import { ConversationThreadPanel } from "@/components/domain/conversation-thread-panel";
import {
  LeadInternalNoteForm,
  LeadLifecycleControls,
  LeadSuppressButton,
} from "@/components/domain/lead-detail-controls";
import { AppError } from "@/lib/errors";
import { formatPhoneDisplay } from "@/lib/phone";
import { formatCurrencyCents, formatDateTime, formatRelativeTime } from "@/lib/utils";
import { requireSession } from "@/modules/auth/session";
import { getLeadDetail } from "@/modules/leads/service";

export const dynamic = "force-dynamic";

export default async function LeadDetailPage({
  params,
}: {
  params: Promise<{ leadId: string }>;
}) {
  const session = await requireSession();
  const { leadId } = await params;

  let detail;
  try {
    detail = await getLeadDetail(session.userId, session.businessId, leadId);
  } catch (err) {
    if (err instanceof AppError && err.statusCode === 404) {
      notFound();
    }
    throw err;
  }

  const { lead, calls, consentRecords, conversation, messages, notes, activity, teamMembers } =
    detail;
  const latestConsent = consentRecords[0];
  const effectiveConsentState = latestConsent?.consent_state ?? "unknown";

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb & Job-Ticket Header */}
      <div className="space-y-3">
        <Link
          href="/app/leads"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Leads Inbox
        </Link>

        <div className="flex flex-col gap-4 rounded-lg border border-border bg-card p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
                {lead.contact_name || formatPhoneDisplay(lead.contact_phone)}
              </h1>
              <LeadStatusBadge status={lead.status} />
              <ConsentStateBadge
                state={effectiveConsentState}
                isSuppressed={lead.is_suppressed}
              />
            </div>
            <p className="mt-1.5 text-sm tabular-nums text-muted-foreground">
              {formatPhoneDisplay(lead.contact_phone)} · Created{" "}
              {formatDateTime(lead.created_at)}
              {lead.booked_value_cents ? (
                <span className="font-semibold text-success">
                  {" "}
                  · Confirmed Job: {formatCurrencyCents(lead.booked_value_cents)}
                </span>
              ) : null}
            </p>
          </div>

          <Button asChild size="lg" className="w-full shrink-0 sm:w-auto">
            <a href={`tel:${lead.contact_phone}`}>
              <PhoneCall className="h-4 w-4" />
              Call {formatPhoneDisplay(lead.contact_phone)}
            </a>
          </Button>
        </div>
      </div>

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Lifecycle Controls + Conversation Thread + Internal Notes */}
        <div className="min-w-0 space-y-6 lg:col-span-7">
          <Card className="min-w-0">
            <CardHeader>
              <CardTitle>Lead Status &amp; Ownership</CardTitle>
              <CardDescription>
                Confirm outcomes manually—unanswered calls are never marked booked automatically
              </CardDescription>
            </CardHeader>
            <CardContent>
              <LeadLifecycleControls
                leadId={lead.id}
                initialStatus={lead.status}
                initialAssigneeId={lead.assigned_user_id}
                initialSummary={lead.summary}
                initialContactName={lead.contact_name}
                initialBookedCents={lead.booked_value_cents}
                teamMembers={teamMembers}
              />
            </CardContent>
          </Card>

          <ConversationThreadPanel
            conversationId={conversation?.id ?? null}
            contactPhone={lead.contact_phone}
            contactName={lead.contact_name}
            consentState={effectiveConsentState}
            isSuppressed={lead.is_suppressed}
            suppressionReason={lead.suppression_reason}
            businessMode={session.business.mode}
            messages={messages}
          />

          <Card className="min-w-0">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-primary" />
                Internal Team Notes ({notes.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <LeadInternalNoteForm leadId={lead.id} initialNotes={notes} />
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Consent Evidence Proof + Call History + Audit Trail */}
        <div className="min-w-0 space-y-6 lg:col-span-5">
          {/* Consent Evidence Panel (Internal Business Staff Only — Spec Section 9) */}
          <Card className="min-w-0">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Consent &amp; Suppression Evidence
              </CardTitle>
              <CardDescription>
                Internal compliance audit record (visible only to authorized business staff)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-border pb-2">
                <span className="text-muted-foreground">Current State</span>
                <ConsentStateBadge
                  state={effectiveConsentState}
                  isSuppressed={lead.is_suppressed}
                />
              </div>

              <div className="flex items-center justify-between border-b border-border pb-2">
                <span className="text-muted-foreground">STOP Suppression</span>
                <span className="font-medium">
                  {lead.is_suppressed
                    ? `Suppressed (${formatDateTime(lead.suppressed_at)})`
                    : "Not suppressed"}
                </span>
              </div>

              {latestConsent ? (
                <>
                  <div className="flex items-center justify-between border-b border-border pb-2">
                    <span className="text-muted-foreground">Scope / Source</span>
                    <span className="font-mono">
                      {latestConsent.consent_scope} · {latestConsent.source}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-b border-border pb-2">
                    <span className="text-muted-foreground">Affirmative Action</span>
                    <span className="font-mono">
                      {latestConsent.affirmative_action || "NONE"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-b border-border pb-2">
                    <span className="text-muted-foreground">Prompt Version</span>
                    <span className="font-mono">{latestConsent.prompt_version || "—"}</span>
                  </div>
                  <div className="flex items-center justify-between border-b border-border pb-2">
                    <span className="text-muted-foreground">Recorded Timestamp</span>
                    <span>
                      {formatDateTime(
                        latestConsent.consented_at || latestConsent.created_at
                      )}
                    </span>
                  </div>
                  {latestConsent.prompt_text_snapshot && (
                    <div className="rounded-md bg-muted/60 p-2.5 text-[11px] leading-relaxed text-muted-foreground">
                      <span className="block font-semibold text-foreground">
                        Prompt Text Snapshot:
                      </span>
                      &ldquo;{latestConsent.prompt_text_snapshot}&rdquo;
                    </div>
                  )}
                </>
              ) : (
                <p className="text-muted-foreground">
                  No affirmative consent record on file for this contact.
                </p>
              )}

              <LeadSuppressButton leadId={lead.id} isSuppressed={lead.is_suppressed} />
            </CardContent>
          </Card>

          {/* Call History Timeline */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-primary" />
                Call Timeline ({calls.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {calls.length === 0 ? (
                <p className="text-xs text-muted-foreground">No call records attached.</p>
              ) : (
                <div className="space-y-3">
                  {calls.map((call) => (
                    <div
                      key={call.id}
                      className="rounded-md border border-border p-3 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <CallOutcomeBadge outcome={call.normalized_status} />
                        <span className="text-muted-foreground">
                          {formatDateTime(call.created_at)}
                        </span>
                      </div>
                      <p className="mt-1.5 text-muted-foreground">
                        Duration: {call.duration_seconds ?? 0}s · Consent:{" "}
                        <code className="rounded bg-muted px-1">{call.consent_state}</code>
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Activity Audit Trail */}
          <Card>
            <CardHeader>
              <CardTitle>Activity Audit History</CardTitle>
            </CardHeader>
            <CardContent>
              {activity.length === 0 ? (
                <p className="text-xs text-muted-foreground">No audit events recorded.</p>
              ) : (
                <ul className="space-y-3 text-xs">
                  {activity.map((ev) => (
                    <li key={ev.id} className="border-l-2 border-border pl-3">
                      <p className="text-foreground">{ev.summary}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {ev.actor_name ? `${ev.actor_name} · ` : "System · "}
                        {formatRelativeTime(ev.created_at)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
