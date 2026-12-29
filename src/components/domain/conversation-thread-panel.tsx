"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Send, ShieldAlert, Lock, FlaskConical, AlertCircle, PhoneCall } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { DemoSimulatorModal } from "@/components/domain/demo-simulator-modal";
import { estimateSmsSegments } from "@/modules/consent/rules";
import { formatPhoneDisplay } from "@/lib/phone";
import { formatDateTime } from "@/lib/utils";
import type { BusinessMode, ConsentState, MessageRecord } from "@/types/domain";

const PLUMBING_QUICK_REPLIES = [
  {
    label: "On a job — 15 min",
    body: "Hi! I'm wrapping up a plumbing job right now — can I call you back in about 15 minutes?",
  },
  {
    label: "Ask issue & address",
    body: "Hi! Sorry we missed your call. What plumbing issue are you dealing with, and what's the service address?",
  },
  {
    label: "Available today",
    body: "We have a plumber available today. What time window works best for us to stop by?",
  },
] as const;

interface ConversationMessageView extends MessageRecord {
  sender_name?: string | null;
}

interface ConversationThreadPanelProps {
  conversationId: string | null;
  contactPhone: string;
  contactName: string | null;
  consentState: ConsentState;
  isSuppressed: boolean;
  suppressionReason: string | null;
  businessMode: BusinessMode;
  messages: ConversationMessageView[];
}

export function ConversationThreadPanel({
  conversationId,
  contactPhone,
  contactName,
  consentState,
  isSuppressed,
  suppressionReason,
  businessMode,
  messages,
}: ConversationThreadPanelProps) {
  const router = useRouter();
  const [localMessages, setLocalMessages] = React.useState<ConversationMessageView[]>(messages);
  const [localSuppressed, setLocalSuppressed] = React.useState(isSuppressed);
  const [localSuppressionReason, setLocalSuppressionReason] = React.useState(suppressionReason);
  const [draft, setDraft] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [simReplyOpen, setSimReplyOpen] = React.useState(false);

  React.useEffect(() => {
    setLocalMessages(messages);
  }, [messages]);

  React.useEffect(() => {
    setLocalSuppressed(isSuppressed);
    setLocalSuppressionReason(suppressionReason);
  }, [isSuppressed, suppressionReason]);

  const isBusy = sending;
  const canSend =
    Boolean(conversationId) &&
    !localSuppressed &&
    consentState === "granted_service_followup";

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!conversationId || !draft.trim()) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch(`/api/conversations/${conversationId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: draft }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error?.message || "Message blocked by server consent gate.");
      } else {
        if (json.data?.message) {
          setLocalMessages((prev) => [
            ...prev,
            { ...json.data.message, sender_name: "You" },
          ]);
        }
        setDraft("");
        router.refresh();
      }
    } catch {
      setError("Network error while sending message.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="surface-elevated flex flex-col overflow-hidden rounded-2xl border border-border/80 bg-card">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div>
          <h3 className="text-sm font-semibold">
            SMS Conversation {contactName ? `· ${contactName}` : ""}
          </h3>
          <p className="text-xs text-muted-foreground">
            {businessMode === "demo"
              ? "Practice Mode — simulated thread (no real texts sent)"
              : "Live provider SMS thread"}
          </p>
        </div>
        {businessMode === "demo" && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setSimReplyOpen(true)}
            className="h-7 text-xs"
          >
            <FlaskConical className="h-3.5 w-3.5 text-amber-600" />
            Simulate Customer SMS
          </Button>
        )}
      </div>

      {/* Suppression / Consent Warning Banners */}
      {localSuppressed && (
        <div
          role="alert"
          className="flex items-start gap-2.5 border-b border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
          <div>
            <p className="font-semibold">Recipient Opted Out — Outbound Messaging Disabled</p>
            <p className="mt-0.5">
              {localSuppressionReason || "STOP keyword received."} Server-side suppression permanently
              blocks automated and manual texts to this number.
            </p>
          </div>
        </div>
      )}

      {!localSuppressed && consentState !== "granted_service_followup" && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-200/90 bg-[#FDF8EC] px-4 py-3 text-xs text-amber-950"
        >
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div>
              <p className="font-semibold">No Text Consent — Call Back Manually</p>
              <p className="mt-0.5 leading-relaxed text-stone-700">
                {consentState === "denied"
                  ? "This caller declined text messages. By law, texting is disabled — please call them instead."
                  : "This caller did not opt in to text follow-up. By law, texting is disabled — call them back directly."}
              </p>
            </div>
          </div>
          <Button asChild size="sm" variant="outline" className="shrink-0 bg-white">
            <a href={`tel:${contactPhone}`}>
              <PhoneCall className="h-3.5 w-3.5" />
              Call {formatPhoneDisplay(contactPhone)}
            </a>
          </Button>
        </div>
      )}

      {/* Chronological Message Bubbles */}
      <div className="max-h-[420px] min-h-[220px] flex-1 space-y-3 overflow-y-auto p-4">
        {localMessages.length === 0 ? (
          <div className="flex h-40 flex-col items-center justify-center text-center text-xs text-muted-foreground">
            <p className="font-medium text-foreground">No SMS messages recorded</p>
            <p className="mt-1 max-w-xs">
              {consentState === "granted_service_followup"
                ? "No messages in this thread yet."
                : "No text was sent because affirmative service-follow-up consent was not captured."}
            </p>
          </div>
        ) : (
          localMessages.map((msg) => {
            const isOutbound = msg.direction === "outbound";
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isOutbound ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm shadow-sm ${
                    isOutbound
                      ? "rounded-br-sm bg-primary text-primary-foreground"
                      : "rounded-bl-sm border border-border bg-muted/60 text-foreground"
                  }`}
                >
                  <p className="whitespace-pre-wrap leading-relaxed">{msg.body}</p>
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span>
                    {isOutbound
                      ? msg.sender_name
                        ? `Sent by ${msg.sender_name}`
                        : "Automated follow-up"
                      : contactName || "Customer"}
                  </span>
                  <span>·</span>
                  <span>{formatDateTime(msg.created_at)}</span>
                  <span>·</span>
                  <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                    {msg.delivery_status}
                  </Badge>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Composer */}
      <form onSubmit={handleSend} className="space-y-2 border-t border-border bg-muted/20 p-3">
        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-700" />
            <span>{error}</span>
          </div>
        )}

        {canSend && (
          <div className="flex flex-wrap items-center gap-1.5" aria-label="Quick reply templates">
            <span className="text-[11px] font-medium text-muted-foreground">Quick replies:</span>
            {PLUMBING_QUICK_REPLIES.map((tpl) => (
              <button
                key={tpl.label}
                type="button"
                disabled={isBusy}
                onClick={() => setDraft(tpl.body)}
                className="rounded-full border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-primary hover:bg-primary/5"
              >
                {tpl.label}
              </button>
            ))}
          </div>
        )}

        <div className="flex gap-2">
          <Textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && canSend && draft.trim() && !isBusy) {
                e.currentTarget.form?.requestSubmit();
              }
            }}
            disabled={!canSend || isBusy}
            rows={2}
            aria-label="Reply message composer"
            placeholder={
              canSend
                ? "Write a direct service reply or tap a quick reply above..."
                : localSuppressed
                  ? "Messaging disabled — contact opted out via STOP."
                  : "Messaging disabled — no valid SMS consent on file."
            }
            className="min-h-[60px] resize-none bg-card"
          />
          <Button
            type="submit"
            disabled={!canSend || isBusy || !draft.trim()}
            className="h-auto self-end px-4 py-2.5"
          >
            <Send className="h-4 w-4" />
            {isBusy ? "Sending..." : "Send"}
          </Button>
        </div>

        {canSend && draft.length > 0 && (
          <p className="text-right text-[11px] text-muted-foreground">
            {draft.length} chars · ~{estimateSmsSegments(draft)} SMS segment
            {estimateSmsSegments(draft) === 1 ? "" : "s"}
          </p>
        )}
      </form>

      {businessMode === "demo" && (
        <DemoSimulatorModal
          open={simReplyOpen}
          onClose={() => setSimReplyOpen(false)}
          defaultReplyPhone={contactPhone}
          initialTab="reply"
          onSimulatedReply={(res) => {
            setLocalMessages((prev) => [
              ...prev,
              {
                id: `sim_in_${Date.now()}`,
                business_id: "",
                conversation_id: conversationId || "",
                provider_message_sid: null,
                direction: "inbound",
                body: res.body,
                delivery_status: "received",
                segment_count: 1,
                sent_by_user_id: null,
                consent_record_id: null,
                created_at: new Date().toISOString(),
              },
            ]);
            if (res.contactSuppressed || res.keywordAction === "OPT_OUT_SUPPRESSED") {
              setLocalSuppressed(true);
              setLocalSuppressionReason("Inbound STOP keyword received");
            }
          }}
        />
      )}
    </div>
  );
}
