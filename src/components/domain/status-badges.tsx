import { Badge } from "@/components/ui/badge";

export function LeadStatusBadge({ status }: { status: string | null | undefined }) {
  switch (status) {
    case "new":
      return <Badge variant="warning">New</Badge>;
    case "contacted":
      return <Badge variant="info">Contacted</Badge>;
    case "quoted":
      return <Badge variant="default">Quoted</Badge>;
    case "booked":
      return <Badge variant="success">Booked</Badge>;
    case "closed_lost":
      return <Badge variant="secondary">Closed</Badge>;
    case "spam":
      return <Badge variant="danger">Spam</Badge>;
    default:
      return <Badge variant="outline">{status || "—"}</Badge>;
  }
}

export function CallOutcomeBadge({ outcome }: { outcome: string | null | undefined }) {
  switch (outcome) {
    case "answered":
      return <Badge variant="success">Answered</Badge>;
    case "no_answer":
      return <Badge variant="warning">No answer</Badge>;
    case "busy":
      return <Badge variant="warning">Busy</Badge>;
    case "failed":
      return <Badge variant="danger">Failed</Badge>;
    case "canceled":
      return <Badge variant="secondary">Canceled</Badge>;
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
    return <Badge variant="danger">Opted out (STOP)</Badge>;
  }
  switch (state) {
    case "granted_service_followup":
      return <Badge variant="success">Consent granted</Badge>;
    case "denied":
      return <Badge variant="danger">Consent denied</Badge>;
    case "not_requested":
      return <Badge variant="warning">No consent (manual call)</Badge>;
    default:
      return <Badge variant="secondary">No consent on file</Badge>;
  }
}

export function ConversationStatusBadge({ status }: { status: string | null | undefined }) {
  switch (status) {
    case "waiting_on_business":
      return <Badge variant="warning">Needs response</Badge>;
    case "waiting_on_customer":
      return <Badge variant="info">Waiting on customer</Badge>;
    case "open":
      return <Badge variant="default">Open</Badge>;
    case "closed":
      return <Badge variant="secondary">Closed</Badge>;
    default:
      return <Badge variant="outline">No SMS thread</Badge>;
  }
}
