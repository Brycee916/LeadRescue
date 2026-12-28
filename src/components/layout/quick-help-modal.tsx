"use client";

import * as React from "react";
import { X, HelpCircle, PhoneCall, ShieldCheck, Users, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { BusinessMode } from "@/types/domain";

export function QuickHelpModal({
  open,
  onClose,
  businessMode,
}: {
  open: boolean;
  onClose: () => void;
  businessMode: BusinessMode;
}) {
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-help-title"
    >
      <div className="relative flex max-h-[90vh] w-full max-w-lg flex-col rounded-lg border border-border bg-card shadow-2xl">
        <div className="flex shrink-0 items-start justify-between border-b border-border p-4 sm:p-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary/10 text-primary">
              <HelpCircle className="h-4 w-4" />
            </div>
            <div>
              <h2 id="quick-help-title" className="font-display text-base font-bold text-foreground">
                Quick Help Guide
              </h2>
              <p className="text-xs text-muted-foreground">
                Plain-English answers for you and your crew
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close help guide"
            className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-4 text-sm sm:p-5">
          <div className="rounded-md border border-border bg-muted/40 p-3.5 text-xs">
            <p className="font-semibold text-foreground">
              {businessMode === "demo"
                ? "Right now you are in Practice Mode ($0)"
                : "Your workspace is in Live Mode"}
            </p>
            <p className="mt-1 leading-relaxed text-muted-foreground">
              {businessMode === "demo"
                ? "Nothing you click sends a real text or calls a real customer. Feel free to test everything safely."
                : "Missed calls with verified consent can send real follow-up texts within your daily cap and outside quiet hours."}
            </p>
          </div>

          <div className="space-y-3.5">
            <div className="flex items-start gap-3">
              <PhoneCall className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <div>
                <p className="font-semibold text-foreground">What happens when I miss a call?</p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  Unanswered, busy, or failed calls automatically appear in your{" "}
                  <strong>Leads</strong> tab. Calls you answer live stay in{" "}
                  <strong>Call History</strong> so they don&apos;t clutter your missed-call list.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <div>
                <p className="font-semibold text-foreground">
                  Why is texting locked on some leads?
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  By federal &amp; California law, a missed call alone is not permission to text.
                  LeadRescue only unlocks texting if the caller pressed 1 to opt in. If they
                  didn&apos;t, just tap <strong>Call Back</strong> to phone them directly.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <div>
                <p className="font-semibold text-foreground">
                  What if a customer asks not to be texted?
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  If they text <strong>STOP</strong>, <strong>REVOKE</strong>, or{" "}
                  <strong>OPT OUT</strong>, LeadRescue blocks future texts instantly. If they ask
                  you on the phone or in a regular message, open their lead and tap{" "}
                  <strong>Mark Opted Out (Do Not Text)</strong>.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Users className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <div>
                <p className="font-semibold text-foreground">
                  How do I add my office helper or technician?
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  Go to <strong>Settings &rarr; Team &amp; Backups</strong> to create a one-time
                  invite link. Staff Members can reply to leads and add notes without being able to
                  change your phone routing or billing settings.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 justify-end border-t border-border p-3.5 sm:px-5">
          <Button type="button" size="sm" onClick={onClose}>
            Got it
          </Button>
        </div>
      </div>
    </div>
  );
}
