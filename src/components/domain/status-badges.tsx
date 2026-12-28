import { Badge } from "@/components/ui/badge";

function StatusDot({ colorClass }: { colorClass: string }) {
  return (
    <span
      aria-hidden="true"
      className={`h-1.5 w-1.5 shrink-0 rounded-full ${colorClass}`}
    />
  );
}

export function LeadStatusBadge({ status }: { status: string | null | undefined }) {
  switch (status) {
    case "new":
      return (
        <Badge variant="warning">
          <StatusDot colorClass="bg-amber-600" />
          New
        </Badge>
      );
    case "contacted":
      return (
        <Badge variant="info">
          <StatusDot colorClass="bg-sky-600" />
          Contacted
        </Badge>
      );
    case "quoted":
      return (
        <Badge variant="default">
          <StatusDot colorClass="bg-teal-700" />
          Quoted
        </Badge>
      );
    case "booked":
      return (
        <Badge variant="success">
          <StatusDot colorClass="bg-emerald-600" />
          Booked Job
        </Badge>
      );
    case "closed_lost":
      return (
        <Badge variant="secondary">
          <StatusDot colorClass="bg-stone-500" />
          Closed
        </Badge>
      );
    case "spam":
      return (
        <Badge variant="danger">
          <StatusDot colorClass="bg-rose-600" />
          Spam
        </Badge>
      );
    default:
      return <Badge variant="outline">{status || "—"}</Badge>;
  }
}

export function CallOutcomeBadge({ outcome }: { outcome: string | null | undefined }) {
  switch (outcome) {
    case "answered":
      return (
        <Badge variant="success">
          <StatusDot colorClass="bg-emerald-600" />
          Answered
        </Badge>
      );
    case "no_answer":
      return (
        <Badge variant="warning">
          <StatusDot colorClass="bg-amber-600" />
          No answer
        </Badge>
      );
    case "busy":
      return (
        <Badge variant="warning">
          <StatusDot colorClass="bg-amber-600" />
          Line busy
        </Badge>
      );
    case "failed":
      return (
        <Badge variant="danger">
          <StatusDot colorClass="bg-rose-600" />
          Failed
        </Badge>
      );
    case "canceled":
      return <Badge variant="secondary">Hung up</Badge>;
    default:
      return <Badge variant="outline">{outcome || "Unknown"}</Badge>;
  }
}

export function ConsentStateBadge({
  state,
  isSuppressed,
}: {
  state: string | null | undefined;
  isSuppressed?: boolean;
}) {
  if (isSuppressed || state === "revoked") {
    return (
      <Badge variant="danger">
        <StatusDot colorClass="bg-rose-600" />
        Opted out (STOP)
      </Badge>
    );
  }
  switch (state) {
    case "granted_service_followup":
      return (
        <Badge variant="success">
          <StatusDot colorClass="bg-emerald-600" />
          Consent granted
        </Badge>
      );
    case "denied":
      return (
        <Badge variant="danger">
          <StatusDot colorClass="bg-rose-600" />
          No texts (Declined)
        </Badge>
      );
    case "not_requested":
      return (
        <Badge variant="warning">
          <StatusDot colorClass="bg-amber-600" />
          No consent
        </Badge>
      );
    default:
      return (
        <Badge variant="secondary">
          <StatusDot colorClass="bg-stone-500" />
          No consent
        </Badge>
      );
  }
}

export function ConversationStatusBadge({ status }: { status: string | null | undefined }) {
  switch (status) {
    case "waiting_on_business":
      return (
        <Badge variant="warning">
          <StatusDot colorClass="bg-amber-600" />
          Needs reply
        </Badge>
      );
    case "waiting_on_customer":
      return (
        <Badge variant="info">
          <StatusDot colorClass="bg-sky-600" />
          Waiting on caller
        </Badge>
      );
    case "open":
      return <Badge variant="default">Open</Badge>;
    case "closed":
      return <Badge variant="secondary">Closed</Badge>;
    default:
      return <Badge variant="outline">No texts</Badge>;
  }
}
