import Link from "next/link";
import { AlertTriangle } from "lucide-react";

export default function TermsDraftPage() {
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
              STARTER TERMS OF SERVICE — NOT ATTORNEY-APPROVED
            </p>
            <p className="mt-1 text-xs">
              Includes Federal and California compliance obligations; review and customize before
              onboarding live commercial pilot customers.
            </p>
          </div>
        </div>
      </div>

      <h1 className="mt-8 text-3xl font-bold">Terms of Service (Starter Draft)</h1>
      <p className="mt-2 text-xs text-muted-foreground">
        Effective / Last Updated: December 28, 2026
      </p>

      <div className="mt-6 space-y-5 text-sm leading-relaxed text-muted-foreground">
        <section>
          <h2 className="text-base font-semibold text-foreground">
            1. Scope of Service &amp; Strictly Prohibited Uses
          </h2>
          <p className="mt-1">
            LeadRescue provides missed-call tracking, affirmative-consent transactional service
            follow-up messaging, and a shared lead inbox for independent local service businesses.
            Bulk marketing, cold outreach, purchased or scraped lead lists, outbound automated
            robocalls, and unsolicited promotional text messages (prohibited under the Federal TCPA
            and California Bus. &amp; Prof. Code § 17538.41) are strictly prohibited.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-foreground">
            2. Federal &amp; California Business Customer Responsibilities
          </h2>
          <p className="mt-1">
            Participating businesses must complete required US carrier registrations (A2P 10DLC),
            use accurate business identification, maintain valid affirmative consent before texting,
            honor all consumer opt-outs immediately—including standardized keywords and verbal or
            free-form revocation requests under FCC 47 CFR § 64.1200—respect quiet hours, and comply
            with all applicable federal and California laws (including TCPA, CCPA/CPRA, CalOPPA,
            and California Business &amp; Professions Code §§ 17538.41 and 17592).
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-foreground">
            3. No Call Recording Without All-Party Consent (California CIPA)
          </h2>
          <p className="mt-1">
            Call recording is disabled by default in LeadRescue. Because California Penal Code §§
            632 and 632.7 strictly require all-party consent before recording confidential telephone
            communications, businesses agree not to enable third-party or carrier-level call
            recording on LeadRescue tracking numbers without implementing compliant all-party audio
            disclosures.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-foreground">
            4. Telephony Usage, Two-Leg Call Forwarding &amp; Billing Notice
          </h2>
          <p className="mt-1">
            Calls routed through a tracking number incur separate inbound and outbound carrier
            legs, and SMS segments incur carrier messaging fees subject to plan allowances and
            daily spend caps. No automated recurring billing is active in this MVP release; before
            any paid auto-renewing subscription is offered to California subscribers, clear upfront
            renewal disclosures, affirmative consent, confirmation notices, and online cancellation
            controls will be provided in accordance with California&apos;s Automatic Renewal Law
            (Cal. Bus. &amp; Prof. Code §§ 17600–17606).
          </p>
        </section>
      </div>
    </div>
  );
}
