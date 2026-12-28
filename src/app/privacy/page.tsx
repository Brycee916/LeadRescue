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
              STARTER DRAFT FOR LEGAL COUNSEL REVIEW — NOT ATTORNEY-APPROVED
            </p>
            <p className="mt-1 text-xs">
              Review with qualified privacy and telecommunications counsel before collecting
              real consumer phone numbers or enabling live service.
            </p>
          </div>
        </div>
      </div>

      <h1 className="mt-8 text-3xl font-bold">Privacy Notice (Starter Draft)</h1>
      <div className="mt-6 space-y-5 text-sm leading-relaxed text-muted-foreground">
        <section>
          <h2 className="text-base font-semibold text-foreground">1. Data We Process</h2>
          <p className="mt-1">
            When you call a business&apos;s LeadRescue tracking number or interact by SMS,
            LeadRescue processes caller phone numbers (normalized in E.164 format), call
            timestamps, call outcomes (answered, no-answer, busy, failed), affirmative SMS
            consent elections, opt-out suppression records, and text conversation contents on
            behalf of that local service business. Calls are not recorded in version 1.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-foreground">
            2. Purpose &amp; No Third-Party Marketing Sale
          </h2>
          <p className="mt-1">
            Contact numbers and SMS consent records are used strictly to deliver requested
            service follow-up for the business you contacted and to honor opt-out requests.
            Mobile opt-in data and consent records are never shared with or sold to third
            parties for marketing or promotional purposes.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-foreground">
            3. Tenant Isolation, Retention &amp; Deletion
          </h2>
          <p className="mt-1">
            Each subscribing business&apos;s records are isolated by tenant Row Level Security.
            Business administrators can export workspace records or submit an account deletion
            and data purge request from Workspace Settings. Define and publish your exact
            retention window with legal counsel prior to production launch.
          </p>
        </section>
      </div>
    </div>
  );
}
