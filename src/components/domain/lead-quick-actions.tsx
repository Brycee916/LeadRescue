"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { PhoneCall } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { LeadStatus } from "@/types/domain";

export function LeadRowQuickActions({
  leadId,
  currentStatus,
  contactPhone,
}: {
  leadId: string;
  currentStatus: LeadStatus;
  contactPhone: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);

  async function updateStatus(nextStatus: LeadStatus) {
    setBusy(true);
    try {
      const res = await fetch(`/api/leads/${leadId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Button asChild variant="ghost" size="sm" className="h-7 px-2 text-xs">
        <a href={`tel:${contactPhone}`} aria-label={`Call ${contactPhone}`}>
          <PhoneCall className="h-3.5 w-3.5" />
          Call
        </a>
      </Button>
      {currentStatus === "new" && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busy}
          onClick={() => updateStatus("contacted")}
          className="h-7 px-2 text-xs"
        >
          Mark Contacted
        </Button>
      )}
      {currentStatus !== "booked" && currentStatus !== "closed_lost" && (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={busy}
          onClick={() => updateStatus("booked")}
          className="h-7 px-2 text-xs"
        >
          Mark Booked
        </Button>
      )}
    </div>
  );
}
