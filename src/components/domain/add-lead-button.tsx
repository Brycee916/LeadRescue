"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus, X, AlertCircle, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";

export function AddLeadButton() {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [callerName, setCallerName] = React.useState("");
  const [phoneNumber, setPhoneNumber] = React.useState("");
  const [summary, setSummary] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          callerName: callerName.trim() || undefined,
          phoneNumber: phoneNumber.trim(),
          summary: summary.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error?.message || "Could not save lead. Check the phone number.");
      } else {
        setCallerName("");
        setPhoneNumber("");
        setSummary("");
        setOpen(false);
        if (json.data?.leadId) {
          router.push(`/app/leads/${json.data.leadId}`);
        } else {
          router.refresh();
        }
      }
    } catch {
      setError("Network error while saving lead.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <Button type="button" size="sm" onClick={() => setOpen(true)} className="shrink-0">
        <Plus className="h-4 w-4" />
        Add Lead
      </Button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-lead-title"
        >
          <div className="relative flex max-h-[90vh] w-full max-w-md flex-col rounded-lg border border-border bg-card shadow-2xl">
            <div className="flex shrink-0 items-start justify-between border-b border-border p-4 sm:p-5">
              <div>
                <h2 id="add-lead-title" className="font-display text-base font-bold text-foreground">
                  Add a Direct Call or Referral Lead
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Keep direct cell-phone calls or referrals organized in your shared inbox.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close add lead form"
                onClick={() => setOpen(false)}
                className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 overflow-y-auto p-4 sm:p-5">
              <div className="space-y-1.5">
                <Label htmlFor="manual-lead-phone">Customer Phone Number</Label>
                <Input
                  id="manual-lead-phone"
                  type="tel"
                  required
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="(503) 555-0199"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="manual-lead-name">Customer Name (Optional)</Label>
                <Input
                  id="manual-lead-name"
                  value={callerName}
                  onChange={(e) => setCallerName(e.target.value)}
                  placeholder="e.g. Robert Alvarez"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="manual-lead-summary">What do they need help with?</Label>
                <Textarea
                  id="manual-lead-summary"
                  rows={3}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="e.g. Kitchen drain backed up — called my cell while I was on a roof"
                />
              </div>

              <div className="flex items-start gap-2 rounded-md border border-amber-200/90 bg-[#FDF8EC] p-3 text-xs text-stone-700">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
                <p className="leading-relaxed">
                  <strong>Callback only:</strong> Manually added leads do not have SMS consent, so
                  LeadRescue will never text them automatically.
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-md border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-700" />
                  <span>{error}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  disabled={submitting}
                  onClick={() => setOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Saving..." : "Save Lead"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
