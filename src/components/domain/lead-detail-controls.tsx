"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, MessageSquarePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, NativeSelect, Textarea } from "@/components/ui/input";
import type { LeadStatus } from "@/types/domain";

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
  const [isRefreshing, startTransition] = React.useTransition();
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
      startTransition(() => {
        router.refresh();
      });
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
      startTransition(() => {
        router.refresh();
      });
    } finally {
      setSaving(false);
    }
  }

  const busy = saving || isRefreshing;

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

export function LeadInternalNoteForm({ leadId }: { leadId: string }) {
  const router = useRouter();
  const [isRefreshing, startTransition] = React.useTransition();
  const [body, setBody] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  const busy = submitting || isRefreshing;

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
        setBody("");
        startTransition(() => {
          router.refresh();
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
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
  );
}
