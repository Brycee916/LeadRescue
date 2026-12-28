import Link from "next/link";
import { AlertTriangle } from "lucide-react";

export default function PrivacyDraftPage() {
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
              STARTER PRIVACY NOTICE — NOT ATTORNEY-APPROVED
            </p>
            <p className="mt-1 text-xs">
              Structured around Federal (TCPA/CTIA) and California (CalOPPA, CCPA/CPRA, CIPA)
              requirements, but you must customize it with your business contact details and review
              it before enabling live consumer texting.
            </p>
          </div>
        </div>
      </div>

      <h1 className="mt-8 text-3xl font-bold">Privacy Notice (Starter Draft)</h1>
      <p className="mt-2 text-xs text-muted-foreground">
        Effective / Last Updated: December 28, 2026
      </p>

      <div className="mt-6 space-y-5 text-sm leading-relaxed text-muted-foreground">
        <section>
          <h2 className="text-base font-semibold text-foreground">
            1. Categories of Personal Information We Process
          </h2>
          <p className="mt-1">
            When you call a local service business&apos;s LeadRescue tracking number or exchange
            service text messages, LeadRescue processes: (a) identifiers such as phone numbers
            (normalized in E.164 format), caller display names, and business user email addresses;
            (b) call activity metadata including timestamps, duration, and call outcomes (answered,
            no-answer, busy, failed); (c) affirmative SMS consent records (prompt snapshot, version,
            action, and timestamp) and opt-out suppression records; and (d) two-way service text
            conversation contents strictly on behalf of that local service business.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-foreground">
            2. No Call Recording (California CIPA Notice)
          </h2>
          <p className="mt-1">
            LeadRescue does <strong>not</strong> record call audio in this version and explicitly
            disables call recording on forwarded calls (<code className="rounded bg-muted px-1">record=&quot;do-not-record&quot;</code>).
            Under the California Invasion of Privacy Act (Cal. Penal Code §§ 632 and 632.7),
            recording confidential calls requires all-party consent; businesses may not enable
            call recording without providing legally compliant all-party disclosures.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-foreground">
            3. No Sale or Sharing of Personal Info or Mobile Opt-In Data
          </h2>
          <p className="mt-1">
            We <strong>do not sell</strong> personal information and <strong>do not share</strong>{" "}
            personal information for cross-context behavioral advertising. No mobile information or
            SMS opt-in consent data will be shared with third parties or affiliates for marketing or
            promotional purposes. Data is disclosed only to essential infrastructure and telephony
            service providers (such as cloud hosting, database, and SMS/voice carrier providers)
            strictly to deliver the requested service follow-up and honor opt-out requests.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-foreground">
            4. California Consumer Privacy Rights (CCPA / CPRA &amp; CalOPPA)
          </h2>
          <p className="mt-1">
            LeadRescue acts as a Service Provider (Cal. Civ. Code § 1798.100(d)) processing caller
            and messaging records strictly on behalf of the subscribing local service business.
            California residents may request to: (i) know/access the personal information collected
            about them, (ii) correct inaccurate information, (iii) delete personal information
            (subject to statutory exceptions, including retaining Do-Not-Text suppression and TCPA
            consent/opt-out audit records), and (iv) opt out of text messaging at any time by
            replying <code className="rounded bg-muted px-1">STOP</code>,{" "}
            <code className="rounded bg-muted px-1">REVOKE</code>, or{" "}
            <code className="rounded bg-muted px-1">OPT OUT</code>, or by asking the business by
            phone. We will never discriminate against anyone for exercising privacy rights. To
            submit an access, correction, or deletion request, contact the local service business
            you called directly or use the Workspace Settings export and deletion tools.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-foreground">
            5. Browser &ldquo;Do Not Track&rdquo; (DNT) Disclosure (CalOPPA)
          </h2>
          <p className="mt-1">
            In accordance with Cal. Bus. &amp; Prof. Code § 22575(b)(5), LeadRescue does not use
            third-party advertising cookies, ad pixels, or cross-site behavioral tracking across
            third-party websites. Essential first-party session cookies are used strictly for
            authenticated workspace sign-in and security.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-foreground">
            6. Security, Tenant Isolation, Retention &amp; Policy Updates
          </h2>
          <p className="mt-1">
            Each business&apos;s records are isolated by PostgreSQL Row Level Security, sensitive
            forwarding numbers are encrypted at rest (AES-256-GCM), and passwords are stored with
            salted <code className="rounded bg-muted px-1">scrypt</code> hashes. Workspace
            administrators can export records or request full workspace deletion in Settings.
            Consent and opt-out suppression logs are retained as needed to honor Do-Not-Text
            preferences and maintain telecommunications compliance records (commonly at least 4
            years under federal TCPA limitations). Material updates to this notice will be posted
            here with an updated effective date.
          </p>
        </section>
      </div>
    </div>
  );
}
