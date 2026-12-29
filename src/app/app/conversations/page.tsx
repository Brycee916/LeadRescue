import Link from "next/link";
import { MessageSquare } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  ConsentStateBadge,
  ConversationStatusBadge,
  LeadStatusBadge,
} from "@/components/domain/status-badges";
import { ConversationThreadPanel } from "@/components/domain/conversation-thread-panel";
import { formatPhoneDisplay } from "@/lib/phone";
import { formatRelativeTime } from "@/lib/utils";
import { requireSession } from "@/modules/auth/session";
import {
  getConversationMessages,
  listConversationsForBusiness,
} from "@/modules/conversations/service";

export default async function ConversationsWorkspacePage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const session = await requireSession();
  const { id: selectedParam } = await searchParams;
  const conversations = await listConversationsForBusiness(
    session.userId,
    session.businessId
  );

  const activeId = selectedParam || conversations[0]?.id || null;
  const activeThread = activeId
    ? await getConversationMessages(session.userId, session.businessId, activeId).catch(
        () => null
      )
    : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Conversations</h1>
        <p className="text-sm text-muted-foreground">
          Two-way customer text threads. Only callers who opted in can be texted, and STOP
          opt-outs are blocked automatically.
        </p>
      </div>

      {conversations.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <MessageSquare className="h-10 w-10 text-muted-foreground/60" />
            <h2 className="mt-3 text-base font-semibold">No text threads yet</h2>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Threads start automatically when a missed caller opts in to receive service texts
              (for example, by pressing 1). Use the Call Simulator above to try one.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Thread List */}
          <div className="min-w-0 space-y-2.5 lg:col-span-4">
            {conversations.map((conv) => {
              const selected = conv.id === activeId;
              const needsReply = conv.status === "waiting_on_business" && !conv.is_suppressed;
              const initials = conv.contact_name
                ? conv.contact_name
                    .replace(/\(Demo\)/gi, "")
                    .trim()
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((p) => p[0])
                    .join("")
                    .toUpperCase()
                : conv.contact_phone.replace(/\D/g, "").slice(-2) || "##";
              return (
                <Link
                  key={conv.id}
                  href={`/app/conversations?id=${conv.id}#active-thread`}
                  className={`block rounded-2xl border p-4 transition-all ${
                    selected
                      ? "surface-elevated border-primary/60 border-l-[3px] border-l-primary bg-card"
                      : "border-border/80 bg-card hover:border-foreground/20 hover:bg-surface-subtle/50"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-display text-xs font-bold ${
                          conv.is_suppressed
                            ? "bg-rose-50 text-destructive ring-1 ring-rose-200"
                            : needsReply
                              ? "bg-copper-soft text-copper ring-1 ring-copper-border"
                              : "bg-teal-50 text-primary ring-1 ring-teal-200"
                        }`}
                      >
                        {initials}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-foreground">
                          {needsReply && (
                            <span
                              className="h-2 w-2 shrink-0 rounded-full bg-copper"
                              title="Waiting for your reply"
                              aria-hidden="true"
                            />
                          )}
                          <span className="truncate">
                            {conv.contact_name || formatPhoneDisplay(conv.contact_phone)}
                          </span>
                        </p>
                        <p className="text-xs tabular-nums text-muted-foreground">
                          {formatPhoneDisplay(conv.contact_phone)}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                      {formatRelativeTime(conv.last_message_at || conv.created_at)}
                    </span>
                  </div>

                  {conv.last_message_body && (
                    <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                      {conv.last_message_direction === "outbound" ? "You: " : ""}
                      {conv.last_message_body}
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <ConversationStatusBadge status={conv.status} />
                    <ConsentStateBadge
                      state={conv.consent_state}
                      isSuppressed={conv.is_suppressed}
                    />
                  </div>
                </Link>
              );
            })}
          </div>

          {/* Active Thread Detail */}
          <div id="active-thread" className="min-w-0 scroll-mt-24 space-y-3 lg:col-span-8">
            {activeThread ? (
              <>
                {activeThread.conversation.lead_id && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-4 py-2.5 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="text-muted-foreground">Linked Lead Status:</span>
                      <LeadStatusBadge status={activeThread.conversation.lead_status} />
                    </div>
                    <Button asChild variant="outline" size="sm" className="h-7 text-xs">
                      <Link href={`/app/leads/${activeThread.conversation.lead_id}`}>
                        Open Full Lead Record &rarr;
                      </Link>
                    </Button>
                  </div>
                )}

                <ConversationThreadPanel
                  conversationId={activeThread.conversation.id}
                  contactPhone={activeThread.conversation.contact_phone}
                  contactName={activeThread.conversation.contact_name}
                  consentState={activeThread.conversation.consent_state}
                  isSuppressed={activeThread.conversation.is_suppressed}
                  suppressionReason={activeThread.conversation.suppression_reason}
                  businessMode={session.business.mode}
                  messages={activeThread.messages}
                />
              </>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
