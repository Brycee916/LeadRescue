"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, MessageSquarePlus, ShieldOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, NativeSelect, Textarea } from "@/components/ui/input";
import { formatDateTime } from "@/lib/utils";
import type { LeadNoteRecord, LeadStatus } from "@/types/domain";

interface TeamMemberOption {
  user_id: string;
  full_name: string | null;
  email: string | null;
  role: string;
}

export function LeadLifecycleControls({
  leadId,
  initialStatus,
  initialAssigneeId,
  initialSummary,
  initialContactName,
  initialBookedCents,
  teamMembers,
}: {
  leadId: string;
  initialStatus: LeadStatus;
  initialAssigneeId: string | null;
  initialSummary: string | null;
  initialContactName: string | null;
  initialBookedCents: number | null;
  teamMembers: TeamMemberOption[];
}) {
  const router = useRouter();
  const [status, setStatus] = React.useState<LeadStatus>(initialStatus);
  const [assigneeId, setAssigneeId] = React.useState<string>(initialAssigneeId || "");
  const [summary, setSummary] = React.useState(initialSummary || "");
  const [contactName, setContactName] = React.useState(initialContactName || "");
  const [bookedDollars, setBookedDollars] = React.useState(
    initialBookedCents !== null ? (initialBookedCents / 100).toFixed(2) : ""
  );
  const [saving, setSaving] = React.useState(false);
  const [savedNotice, setSavedNotice] = React.useState<string | null>(null);

  async function handleSaveLead(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(null);
    try {
      const parsedDollars = Number.parseFloat(bookedDollars);
      const bookedValueCents =
        bookedDollars.trim() !== "" && Number.isFinite(parsedDollars) && parsedDollars >= 0
          ? Math.round(parsedDollars * 100)
          : null;

      await fetch(`/api/leads/${leadId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          summary,
          contactDisplayName: contactName,
          bookedValueCents: status === "booked" ? bookedValueCents : null,
        }),
      });

      if ((assigneeId || null) !== initialAssigneeId) {
        await fetch(`/api/leads/${leadId}/assign`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            assignedUserId: assigneeId || null,
          }),
        });
      }

      setSavedNotice("Lead details saved.");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function quickStatus(next: LeadStatus) {
    setStatus(next);
    setSaving(true);
    setSavedNotice(null);
    try {
      await fetch(`/api/leads/${leadId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      setSavedNotice(`Marked as ${next.replace("_", " ")}.`);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  const busy = saving;

  return (
    <form onSubmit={handleSaveLead} className="space-y-4">
      {/* Quick Status Action Bar */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { value: "contacted", label: "Mark Contacted" },
            { value: "quoted", label: "Mark Quoted" },
            { value: "booked", label: "Confirm Booked Job" },
            { value: "closed_lost", label: "Close Lead" },
          ] as const
        ).map((btn) => (
          <Button
            key={btn.value}
            type="button"
            size="sm"
            variant={status === btn.value ? "default" : "outline"}
            disabled={busy}
            onClick={() => quickStatus(btn.value)}
          >
            {btn.label}
          </Button>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="lead-status-select">Lead Status</Label>
          <NativeSelect
            id="lead-status-select"
            value={status}
            onChange={(e) => setStatus(e.target.value as LeadStatus)}
          >
            <option value="new">New</option>
            <option value="contacted">Contacted</option>
            <option value="quoted">Quoted</option>
            <option value="booked">Booked (Confirmed)</option>
            <option value="closed_lost">Closed — Not Booked</option>
            <option value="spam">Spam / Wrong Number</option>
          </NativeSelect>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="lead-assignee-select">Assigned Team Member</Label>
          <NativeSelect
            id="lead-assignee-select"
            value={assigneeId}
            onChange={(e) => setAssigneeId(e.target.value)}
          >
            <option value="">Unassigned</option>
            {teamMembers.map((m) => (
              <option key={m.user_id} value={m.user_id}>
                {m.full_name || m.email} ({m.role})
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="lead-caller-name">Caller Name</Label>
          <Input
            id="lead-caller-name"
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            placeholder="Add customer name"
          />
        </div>

        {status === "booked" && (
          <div className="space-y-1.5">
            <Label htmlFor="lead-booked-amount">
              Confirmed Job Value ($, Optional Actual Amount)
            </Label>
            <Input
              id="lead-booked-amount"
              type="number"
              min="0"
              step="0.01"
              value={bookedDollars}
              onChange={(e) => setBookedDollars(e.target.value)}
              placeholder="e.g. 350.00"
            />
          </div>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="lead-summary-input">Job Summary</Label>
        <Input
          id="lead-summary-input"
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder="Brief plumbing issue summary (e.g. Garage water heater leak)"
        />
      </div>

      <div className="flex items-center justify-between pt-1">
        {savedNotice ? (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
            <Check className="h-3.5 w-3.5" /> {savedNotice}
          </span>
        ) : (
          <span />
        )}
        <Button type="submit" size="sm" disabled={busy}>
          {busy ? "Saving..." : "Save Lead Changes"}
        </Button>
      </div>
    </form>
  );
}

export function LeadInternalNoteForm({
  leadId,
  initialNotes = [],
}: {
  leadId: string;
  initialNotes?: Array<LeadNoteRecord & { author_name: string | null }>;
}) {
  const router = useRouter();
  const [notes, setNotes] = React.useState(initialNotes);
  const [body, setBody] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    setNotes(initialNotes);
  }, [initialNotes]);

  const busy = submitting;

  async function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/leads/${leadId}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.data?.note) {
          setNotes((prev) => [
            { ...json.data.note, author_name: "You" },
            ...prev,
          ]);
        }
        setBody("");
        router.refresh();
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={handleAddNote} className="space-y-2">
        <Label htmlFor="new-lead-note" className="text-xs text-muted-foreground">
          Add internal staff note (gate code, parts needed, callback notes)
        </Label>
        <Textarea
          id="new-lead-note"
          value={body}
          disabled={busy}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Visible only to your business team..."
          rows={2}
        />
        <div className="flex justify-end">
          <Button type="submit" size="sm" variant="secondary" disabled={busy || !body.trim()}>
            <MessageSquarePlus className="h-3.5 w-3.5" />
            {busy ? "Adding..." : "Add Internal Note"}
          </Button>
        </div>
      </form>
      {notes.length > 0 && (
        <div className="divide-y divide-border border-t border-border pt-3">
          {notes.map((n) => (
            <div key={n.id} className="py-2.5 text-sm first:pt-0 last:pb-0">
              <p className="text-foreground">{n.body}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {n.author_name || "Team Member"} · {formatDateTime(n.created_at)}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function LeadSuppressButton({
  leadId,
  isSuppressed,
}: {
  leadId: string;
  isSuppressed: boolean;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = React.useState(false);
  const [reason, setReason] = React.useState(
    "Customer asked not to be texted (verbal or free-form request)"
  );
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  if (isSuppressed) {
    return null;
  }

  async function handleConfirmSuppress() {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/leads/${leadId}/suppress`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reason.trim() || undefined }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error?.message || "Unable to record opt-out suppression.");
      } else {
        setConfirming(false);
        router.refresh();
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (!confirming) {
    return (
      <div className="border-t border-border pt-3">
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="w-full border-rose-200 text-rose-800 hover:bg-rose-50 hover:text-rose-900"
          onClick={() => setConfirming(true)}
        >
          <ShieldOff className="h-3.5 w-3.5" />
          Mark Opted Out (Do Not Text)
        </Button>
        <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
          Use this immediately if the customer asked not to be texted by phone or in a plain-English
          reply (FCC &amp; California opt-out rule).
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2.5 rounded-lg border border-rose-200 bg-rose-50/70 p-3 text-xs">
      <p className="font-semibold text-rose-950">Confirm Do-Not-Text Suppression</p>
      <p className="text-rose-900">
        This permanently blocks automated and manual texts to this contact and revokes active SMS
        consent.
      </p>
      <div className="space-y-1">
        <Label htmlFor="manual-opt-out-reason" className="text-[11px] text-rose-950">
          Audit Reason
        </Label>
        <Input
          id="manual-opt-out-reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={240}
          className="h-8 bg-white text-xs"
        />
      </div>
      {error && <p className="font-medium text-rose-700">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="destructive"
          disabled={submitting}
          onClick={handleConfirmSuppress}
        >
          {submitting ? "Suppressing..." : "Confirm Opt-Out"}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={submitting}
          onClick={() => setConfirming(false)}
        >
          Cancel
        </Button>
      </div>
    </div>
  );
}

