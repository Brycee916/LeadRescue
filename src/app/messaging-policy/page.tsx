import Link from "next/link";
import { AlertTriangle } from "lucide-react";

export default function MessagingPolicyDraftPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <Link href="/" className="text-sm text-primary hover:underline">
        &larr; Back to LeadRescue
      </Link>

      <div className="mt-6 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <div>
            <p className="font-semibold">
              STARTER MESSAGING POLICY FOR LEGAL &amp; CARRIER REVIEW — NOT ATTORNEY-APPROVED
            </p>
            <p className="mt-1 text-xs">
              Verify IVR consent wording, initial message disclosures, and A2P 10DLC campaign
              registration requirements with counsel and your messaging provider before live use.
            </p>
          </div>
        </div>
      </div>

      <h1 className="mt-8 text-3xl font-bold">Messaging &amp; Consent Policy (Starter Draft)</h1>
      <div className="mt-6 space-y-5 text-sm leading-relaxed text-muted-foreground">
        <section>
          <h2 className="text-base font-semibold text-foreground">
            1. Affirmative Consent Requirement
          </h2>
          <p className="mt-1">
            Calling a phone number or reaching voicemail does not by itself constitute SMS
            consent. LeadRescue sends an automated service follow-up text only when a caller
            takes an explicit affirmative action (such as pressing 1 during an approved IVR
            disclosure prompt) and that consent record is stored with its prompt version and
            timestamp.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-foreground">
            2. Opt-Out (STOP) &amp; Assistance (HELP)
          </h2>
          <p className="mt-1">
            Recipients may opt out at any time by replying{" "}
            <code className="rounded bg-muted px-1">STOP</code>,{" "}
            <code className="rounded bg-muted px-1">STOPALL</code>,{" "}
            <code className="rounded bg-muted px-1">UNSUBSCRIBE</code>,{" "}
            <code className="rounded bg-muted px-1">CANCEL</code>,{" "}
            <code className="rounded bg-muted px-1">END</code>, or{" "}
            <code className="rounded bg-muted px-1">QUIT</code>. LeadRescue immediately marks
            the contact suppressed and blocks automated and manual texts on the server. Replying{" "}
            <code className="rounded bg-muted px-1">HELP</code> returns business contact details.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-foreground">
            3. Message Frequency &amp; Rates
          </h2>
          <p className="mt-1">
            One initial service follow-up message is sent per eligible missed call with valid
            consent, followed only by direct responses to customer replies regarding their
            plumbing service inquiry. Message and data rates may apply.
          </p>
        </section>
      </div>
    </div>
  );
}
