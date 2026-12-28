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
              Aligned with Federal TCPA (47 U.S.C. § 227), FCC Consent Revocation Rules (47 CFR §
              64.1200), California anti-spam texting law (Cal. Bus. &amp; Prof. Code § 17538.41),
              and US A2P 10DLC carrier guidelines. Customize and verify before live use.
            </p>
          </div>
        </div>
      </div>

      <h1 className="mt-8 text-3xl font-bold">Messaging &amp; Consent Policy (Starter Draft)</h1>
      <p className="mt-2 text-xs text-muted-foreground">
        Effective / Last Updated: December 28, 2026
      </p>

      <div className="mt-6 space-y-5 text-sm leading-relaxed text-muted-foreground">
        <section>
          <h2 className="text-base font-semibold text-foreground">
            1. Affirmative Consent Requirement (Transactional Service Follow-Up Only)
          </h2>
          <p className="mt-1">
            Calling a phone number or reaching voicemail does <strong>not</strong> by itself
            constitute SMS consent. LeadRescue sends an automated missed-call service follow-up text
            only when a caller takes an explicit affirmative action (such as pressing 1 during an
            IVR disclosure prompt) and that consent record is stored with its prompt snapshot,
            version, and timestamp. Promotional blasts, bulk marketing, and unsolicited commercial
            text advertisements (prohibited under TCPA and Cal. Bus. &amp; Prof. Code § 17538.41)
            are strictly disallowed.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-foreground">
            2. Opt-Out (STOP / Revocation by Any Reasonable Means) &amp; HELP
          </h2>
          <p className="mt-1">
            Recipients may opt out at any time by replying{" "}
            <code className="rounded bg-muted px-1">STOP</code>,{" "}
            <code className="rounded bg-muted px-1">STOPALL</code>,{" "}
            <code className="rounded bg-muted px-1">UNSUBSCRIBE</code>,{" "}
            <code className="rounded bg-muted px-1">CANCEL</code>,{" "}
            <code className="rounded bg-muted px-1">END</code>,{" "}
            <code className="rounded bg-muted px-1">QUIT</code>,{" "}
            <code className="rounded bg-muted px-1">REVOKE</code>,{" "}
            <code className="rounded bg-muted px-1">OPTOUT</code>, or{" "}
            <code className="rounded bg-muted px-1">OPT OUT</code>. In accordance with FCC 47 CFR §
            64.1200, recipients may also revoke consent by any reasonable verbal or plain-English
            means, and staff can immediately apply server-side Do-Not-Text suppression from the
            Lead Detail screen. Once suppressed, both automated and manual outbound texts are
            permanently blocked on the server. Replying{" "}
            <code className="rounded bg-muted px-1">HELP</code> or{" "}
            <code className="rounded bg-muted px-1">INFO</code> returns business contact details.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-foreground">
            3. Quiet Hours &amp; Daily Safeguards
          </h2>
          <p className="mt-1">
            Automated missed-call follow-up texts are blocked during quiet hours (default{" "}
            <strong>9:00 PM – 8:00 AM</strong> in the business&apos;s local timezone, consistent
            with Federal TCPA and California calling/texting hours) and are subject to strict
            per-business daily SMS caps measured in the business&apos;s local calendar day.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-foreground">
            4. Message Frequency, Carrier Rates &amp; Privacy
          </h2>
          <p className="mt-1">
            One initial service follow-up message is sent per eligible missed call with valid
            consent, followed only by direct human responses to customer replies regarding their
            plumbing service inquiry. Message and data rates may apply. Carriers are not liable for
            delayed or undelivered messages. Mobile opt-in and consent data are never shared with
            or sold to third parties or affiliates for marketing purposes; see our{" "}
            <Link href="/privacy" className="font-medium text-primary underline">
              Privacy Notice
            </Link>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
