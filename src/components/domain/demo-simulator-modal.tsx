"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { PhoneIncoming, MessageSquarePlus, ShieldAlert, CheckCircle2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, NativeSelect, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

interface DemoSimulatorModalProps {
  open: boolean;
  onClose: () => void;
  defaultReplyPhone?: string;
  initialTab?: "call" | "reply";
  onSimulatedReply?: (result: {
    body: string;
    keywordAction: "NONE" | "OPT_OUT_SUPPRESSED" | "HELP_REPLIED";
    contactSuppressed: boolean;
  }) => void;
}

export function DemoSimulatorModal({
  open,
  onClose,
  defaultReplyPhone = "+15035550177",
  initialTab = "call",
  onSimulatedReply,
}: DemoSimulatorModalProps) {
  const router = useRouter();
  const [tab, setTab] = React.useState<"call" | "reply">(initialTab);

  // Call simulator fields
  const [fromNumber, setFromNumber] = React.useState("(503) 555-0177");
  const [callerName, setCallerName] = React.useState("Jordan Patel (Demo Caller)");
  const [outcome, setOutcome] = React.useState<"no_answer" | "busy" | "failed" | "answered">(
    "no_answer"
  );
  const [consentState, setConsentState] = React.useState<
    "granted_service_followup" | "not_requested" | "denied" | "unknown"
  >("granted_service_followup");

  // Reply simulator fields
  const [replyFrom, setReplyFrom] = React.useState(defaultReplyPhone);
  const [replyBody, setReplyBody] = React.useState(
    "Yes, our kitchen sink pipe burst under the cabinet! Can someone come out today?"
  );

  const [submitting, setSubmitting] = React.useState(false);
  const [resultFeedback, setResultFeedback] = React.useState<{
    type: "success" | "error";
    title: string;
    detail: string;
    leadId?: string | null;
  } | null>(null);

  const needsRefreshRef = React.useRef(false);

  const handleClose = React.useCallback(() => {
    if (needsRefreshRef.current) {
      needsRefreshRef.current = false;
      router.refresh();
    }
    onClose();
  }, [onClose, router]);

  React.useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  React.useEffect(() => {
    if (defaultReplyPhone) {
      setReplyFrom(defaultReplyPhone);
    }
  }, [defaultReplyPhone]);

  React.useEffect(() => {
    if (!open) {
      setResultFeedback(null);
      needsRefreshRef.current = false;
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, handleClose]);

  if (!open) return null;

  async function handleSimulateCall(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setResultFeedback(null);
    try {
      const res = await fetch("/api/demo/simulate-call", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromNumber,
          callerName: callerName.trim() || undefined,
          outcome,
          consentState,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setResultFeedback({
          type: "error",
          title: "Simulation rejected",
          detail: json.error?.message || "Unable to simulate call.",
        });
      } else {
        const d = json.data;
        const summaryParts: string[] = [
          `Call recorded (${d.normalizedStatus}).`,
          d.leadCreated ? "Missed-call lead created." : "No missed-call lead created.",
          d.smsSent
            ? "Simulated follow-up SMS sent (valid consent confirmed)."
            : `No SMS sent: ${d.smsBlockedReason || "Blocked by consent gate."}`,
        ];
        setResultFeedback({
          type: "success",
          title: "Simulated call processed",
          detail: summaryParts.join(" "),
          leadId: d.leadId,
        });
        setReplyFrom(fromNumber);
        needsRefreshRef.current = true;
      }
    } catch {
      setResultFeedback({
        type: "error",
        title: "Network error",
        detail: "Could not reach local demo endpoint.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSimulateReply(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setResultFeedback(null);
    try {
      const res = await fetch("/api/demo/simulate-reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromNumber: replyFrom,
          body: replyBody,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setResultFeedback({
          type: "error",
          title: "Reply simulation failed",
          detail: json.error?.message || "Unable to simulate customer reply.",
        });
      } else {
        const d = json.data;
        const detail =
          d.keywordAction === "OPT_OUT_SUPPRESSED"
            ? "STOP opt-out processed: contact permanently suppressed and active consent revoked."
            : d.keywordAction === "HELP_REPLIED"
              ? "HELP keyword processed: automated assistance message appended to thread."
              : "Customer reply attached to conversation and marked 'Needs response'.";
        setResultFeedback({
          type: "success",
          title: "Simulated customer SMS processed",
          detail,
        });
        onSimulatedReply?.({
          body: replyBody.trim(),
          keywordAction: d.keywordAction,
          contactSuppressed: Boolean(d.contactSuppressed),
        });
        router.refresh();
      }
    } catch {
      setResultFeedback({
        type: "error",
        title: "Network error",
        detail: "Could not reach local demo endpoint.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="demo-simulator-title"
    >
      <div className="relative flex max-h-[90vh] w-full max-w-lg flex-col rounded-xl border border-border bg-card shadow-2xl">
        <div className="flex shrink-0 items-start justify-between border-b border-border p-4 sm:p-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="demo-simulator-title" className="text-lg font-semibold">
                Demo Call &amp; SMS Simulator
              </h2>
              <Badge variant="warning">Practice Mode ($0)</Badge>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Test missed calls, consent rules, and customer replies safely with zero real calls or
              texts sent.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close simulator"
            className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex shrink-0 border-b border-border bg-muted/40 px-4 pt-2 sm:px-5">
          <button
            type="button"
            onClick={() => {
              setTab("call");
              setResultFeedback(null);
            }}
            className={`flex items-center gap-2 border-b-2 px-3 py-2.5 text-xs font-medium transition-colors sm:px-4 sm:text-sm ${
              tab === "call"
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <PhoneIncoming className="h-4 w-4" />
            1. Simulate Inbound Call
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("reply");
              setResultFeedback(null);
            }}
            className={`flex items-center gap-2 border-b-2 px-3 py-2.5 text-xs font-medium transition-colors sm:px-4 sm:text-sm ${
              tab === "reply"
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <MessageSquarePlus className="h-4 w-4" />
            2. Simulate Customer SMS
          </button>
        </div>

        <div className="overflow-y-auto p-4 sm:p-5">
          {tab === "call" ? (
            <form onSubmit={handleSimulateCall} className="space-y-4">
              {/* 1-Click Quick Scenarios */}
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-muted-foreground">
                  Quick test scenarios (1-tap fill):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setFromNumber("(503) 555-0177");
                      setCallerName("Jordan Patel");
                      setOutcome("no_answer");
                      setConsentState("granted_service_followup");
                    }}
                    className="rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-100"
                  >
                    Missed + Pressed 1 (Sends Text)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFromNumber("(503) 555-0178");
                      setCallerName("Casey Miller");
                      setOutcome("no_answer");
                      setConsentState("not_requested");
                    }}
                    className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-950 hover:bg-amber-100"
                  >
                    Missed — No Consent (Blocks Text)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFromNumber("(503) 555-0179");
                      setCallerName("Morgan Lee");
                      setOutcome("answered");
                      setConsentState("not_requested");
                    }}
                    className="rounded-full border border-border bg-muted/60 px-2.5 py-1 text-[11px] font-semibold text-foreground hover:bg-muted"
                  >
                    Answered Call (No Lead)
                  </button>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="sim-caller-phone">Caller Phone Number</Label>
                  <Input
                    id="sim-caller-phone"
                    value={fromNumber}
                    onChange={(e) => setFromNumber(e.target.value)}
                    placeholder="(503) 555-0177"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="sim-caller-name">Caller Display Name (Optional)</Label>
                  <Input
                    id="sim-caller-name"
                    value={callerName}
                    onChange={(e) => setCallerName(e.target.value)}
                    placeholder="Jordan Patel"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="sim-call-outcome">Call Forwarding Outcome</Label>
                <NativeSelect
                  id="sim-call-outcome"
                  value={outcome}
                  onChange={(e) =>
                    setOutcome(
                      e.target.value as "no_answer" | "busy" | "failed" | "answered"
                    )
                  }
                >
                  <option value="no_answer">Missed — No Answer (creates lead)</option>
                  <option value="busy">Missed — Line Busy (creates lead)</option>
                  <option value="failed">Missed — Carrier Failed (creates lead)</option>
                  <option value="answered">Answered by Business (must NOT create lead)</option>
                </NativeSelect>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="sim-consent-state">Caller IVR Text-Follow-Up Consent</Label>
                <NativeSelect
                  id="sim-consent-state"
                  value={consentState}
                  onChange={(e) =>
                    setConsentState(
                      e.target.value as
                        | "granted_service_followup"
                        | "not_requested"
                        | "denied"
                        | "unknown"
                    )
                  }
                >
                  <option value="granted_service_followup">
                    Pressed 1 — Affirmative service follow-up consent granted
                  </option>
                  <option value="not_requested">
                    No keypress / Timeout — Stayed on line (NO SMS permitted)
                  </option>
                  <option value="denied">
                    Explicitly declined text prompt (NO SMS permitted)
                  </option>
                  <option value="unknown">
                    Unknown / Ambiguous state (NO SMS permitted)
                  </option>
                </NativeSelect>
                <p className="text-xs text-muted-foreground">
                  Rule enforced on server: a missed call alone never sends a text unless{" "}
                  <code className="rounded bg-muted px-1">granted_service_followup</code> is recorded.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={handleClose}>
                  Close
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Simulating..." : "Run Call Simulation"}
                </Button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleSimulateReply} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="sim-reply-phone">Customer Phone Number</Label>
                <Input
                  id="sim-reply-phone"
                  value={replyFrom}
                  onChange={(e) => setReplyFrom(e.target.value)}
                  placeholder="+15035550141"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="sim-reply-body">Inbound SMS Body</Label>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setReplyBody(
                          "Yes! Water heater is leaking in our basement. Can you come at 2 PM?"
                        )
                      }
                      className="rounded bg-secondary px-2 py-0.5 text-xs hover:bg-accent"
                    >
                      Service Reply
                    </button>
                    <button
                      type="button"
                      onClick={() => setReplyBody("STOP")}
                      className="rounded bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-800 hover:bg-rose-100"
                    >
                      Test STOP
                    </button>
                    <button
                      type="button"
                      onClick={() => setReplyBody("HELP")}
                      className="rounded bg-secondary px-2 py-0.5 text-xs hover:bg-accent"
                    >
                      Test HELP
                    </button>
                  </div>
                </div>
                <Textarea
                  id="sim-reply-body"
                  value={replyBody}
                  onChange={(e) => setReplyBody(e.target.value)}
                  rows={3}
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button type="button" variant="outline" disabled={submitting} onClick={handleClose}>
                  Close
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Sending..." : "Simulate Inbound Customer SMS"}
                </Button>
              </div>
            </form>
          )}

          {resultFeedback && (
            <div
              role="status"
              className={`mt-4 rounded-lg border p-3.5 text-sm ${
                resultFeedback.type === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : "border-rose-200 bg-rose-50 text-rose-900"
              }`}
            >
              <div className="flex items-start gap-2.5">
                {resultFeedback.type === "success" ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                ) : (
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
                )}
                <div className="space-y-1">
                  <p className="font-semibold">{resultFeedback.title}</p>
                  <p className="text-xs leading-relaxed">{resultFeedback.detail}</p>
                  {resultFeedback.leadId && (
                    <div className="pt-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          const targetId = resultFeedback.leadId;
                          needsRefreshRef.current = false;
                          onClose();
                          router.push(`/app/leads/${targetId}`);
                        }}
                      >
                        Inspect Created Lead &rarr;
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
