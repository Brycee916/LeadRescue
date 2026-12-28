import {
  CheckCircle2,
  PhoneMissed,
  PhoneOff,
  Phone,
  Ban,
  Clock,
  MessageSquare,
  Sparkles,
  FileText,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

export function LeadStatusBadge({ status }: { status: string | null | undefined }) {
  switch (status) {
    case "new":
      return (
        <Badge variant="warning">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          New
        </Badge>
      );
    case "contacted":
      return (
        <Badge variant="info">
          <Phone className="h-3.5 w-3.5" aria-hidden="true" />
          Contacted
        </Badge>
      );
    case "quoted":
      return (
        <Badge variant="default">
          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
          Quoted
        </Badge>
      );
    case "booked":
      return (
        <Badge variant="success">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          Booked Job
        </Badge>
      );
    case "closed_lost":
      return (
        <Badge variant="secondary">
          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
          Closed
        </Badge>
      );
    case "spam":
      return (
        <Badge variant="danger">
          <Ban className="h-3.5 w-3.5" aria-hidden="true" />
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
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          Answered
        </Badge>
      );
    case "no_answer":
      return (
        <Badge variant="warning">
          <PhoneMissed className="h-3.5 w-3.5" aria-hidden="true" />
          No answer
        </Badge>
      );
    case "busy":
      return (
        <Badge variant="warning">
          <PhoneOff className="h-3.5 w-3.5" aria-hidden="true" />
          Line busy
        </Badge>
      );
    case "failed":
      return (
        <Badge variant="danger">
          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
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
        <Ban className="h-3.5 w-3.5" aria-hidden="true" />
        Opted out (STOP)
      </Badge>
    );
  }
  switch (state) {
    case "granted_service_followup":
      return (
        <Badge variant="success">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          Consent granted
        </Badge>
      );
    case "denied":
      return (
        <Badge variant="danger">
          <Ban className="h-3.5 w-3.5" aria-hidden="true" />
          No texts (Declined)
        </Badge>
      );
    case "not_requested":
      return (
        <Badge variant="warning">
          <Phone className="h-3.5 w-3.5" aria-hidden="true" />
          No consent
        </Badge>
      );
    default:
      return (
        <Badge variant="secondary">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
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
          <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
          Needs reply
        </Badge>
      );
    case "waiting_on_customer":
      return (
        <Badge variant="info">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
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
