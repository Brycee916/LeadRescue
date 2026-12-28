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
          Two-way service follow-up SMS threads. Outbound replies are server-gated by
          affirmative consent and STOP opt-out suppression.
        </p>
      </div>

      {conversations.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <MessageSquare className="h-10 w-10 text-muted-foreground/60" />
            <h2 className="mt-3 text-base font-semibold">No SMS threads yet</h2>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Threads are created automatically when a missed call has affirmative{" "}
              <code className="rounded bg-muted px-1">granted_service_followup</code> consent.
              Use the Call Simulator above to test one!
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Thread List */}
          <div className="min-w-0 space-y-2 lg:col-span-4">
            {conversations.map((conv) => {
              const selected = conv.id === activeId;
              return (
                <Link
                  key={conv.id}
                  href={`/app/conversations?id=${conv.id}#active-thread`}
                  className={`block rounded-lg border p-3.5 transition-colors ${
                    selected
                      ? "border-primary bg-primary/5"
                      : "border-border bg-card hover:bg-muted/40"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">
                        {conv.contact_name || formatPhoneDisplay(conv.contact_phone)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatPhoneDisplay(conv.contact_phone)}
                      </p>
                    </div>
                    <span className="shrink-0 text-[11px] text-muted-foreground">
                      {formatRelativeTime(conv.last_message_at || conv.created_at)}
                    </span>
                  </div>

                  {conv.last_message_body && (
                    <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">
                      {conv.last_message_direction === "outbound" ? "You: " : ""}
                      {conv.last_message_body}
                    </p>
                  )}

                  <div className="mt-2.5 flex flex-wrap gap-1.5">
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
