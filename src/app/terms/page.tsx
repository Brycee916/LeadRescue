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
              STARTER DRAFT FOR LEGAL COUNSEL REVIEW — NOT ATTORNEY-APPROVED
            </p>
            <p className="mt-1 text-xs">
              Must be reviewed and finalized by qualified counsel before onboarding live
              commercial pilot customers.
            </p>
          </div>
        </div>
      </div>

      <h1 className="mt-8 text-3xl font-bold">Terms of Service (Starter Draft)</h1>
      <div className="mt-6 space-y-5 text-sm leading-relaxed text-muted-foreground">
        <section>
          <h2 className="text-base font-semibold text-foreground">
            1. Scope of Service &amp; Fair Use
          </h2>
          <p className="mt-1">
            LeadRescue provides missed-call tracking, affirmative-consent service follow-up
            messaging, and a lead inbox for local service businesses. Bulk marketing, cold
            outreach, purchased lead lists, and unsolicited promotional messaging are strictly
            prohibited.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-foreground">
            2. Business Customer Responsibilities
          </h2>
          <p className="mt-1">
            Participating businesses must complete required carrier registrations (such as US
            A2P 10DLC), use accurate business identification, honor all consumer opt-outs
            immediately, and comply with federal and state telecommunications and privacy laws
            (including TCPA and state mini-TCPA rules).
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-foreground">
            3. Telephony Usage &amp; Two-Leg Call Forwarding
          </h2>
          <p className="mt-1">
            Calls routed through a tracking number incur separate inbound and outbound carrier
            legs, and SMS segments incur carrier messaging fees subject to plan allowances and
            spend caps.
          </p>
        </section>
      </div>
    </div>
  );
}
