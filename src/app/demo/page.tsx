import Link from "next/link";
import { Wrench, ArrowLeft, Check } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LaunchDemoButton } from "@/components/domain/launch-demo-button";

export default function DemoEntryPage() {
  return (
    <div className="min-h-screen bg-background">
      <div className="border-b border-amber-200/90 bg-[#FDF8EC] px-4 py-2 text-center text-xs font-medium text-stone-800">
        <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-amber-500" aria-hidden="true" />
        <strong className="font-semibold text-stone-950">
          Demo mode — no real calls or texts are sent.
        </strong>{" "}
        Safe practice workspace ($0 cost).
      </div>

      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to LeadRescue
        </Link>

        <div className="mt-6 max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-primary">
            <Wrench className="h-3.5 w-3.5" />
            Interactive Plumbing Sandbox
          </div>
          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-foreground">
            Harbor Plumbing &amp; Drain (Demo)
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
            Choose a role below to step inside a pre-loaded plumbing shop. Simulate missed calls,
            see how text consent is verified, and try replying or blocking opt-outs.
          </p>
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-2">
          <Card className="border-primary/70">
            <CardHeader>
              <CardTitle>Shop Owner</CardTitle>
              <CardDescription>Mike Alvarez · Full access</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-muted-foreground">
              <p className="leading-relaxed">
                Manage the missed-call inbox, send quick replies, run the Call &amp; SMS Simulator,
                configure phone/messaging settings, invite staff, and export CSV records.
              </p>
              <LaunchDemoButton
                persona="owner"
                label="Enter Demo as Owner"
                size="default"
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Office Coordinator</CardTitle>
              <CardDescription>Sarah Chen · Staff Member role</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-muted-foreground">
              <p className="leading-relaxed">
                Answer customer texts, assign leads, add job notes, and confirm bookings—while
                business profile, phone routing, and team admin settings stay locked.
              </p>
              <LaunchDemoButton
                persona="member"
                label="Enter Demo as Staff Member"
                variant="outline"
                size="default"
              />
            </CardContent>
          </Card>
        </div>

        <div className="mt-8 rounded-lg border border-border bg-card p-5">
          <p className="font-display text-sm font-bold text-foreground">
            Quick scenarios to try once inside
          </p>
          <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            {[
              {
                title: "Missed call with consent",
                desc: "Use the 1-tap simulator preset to see an instant follow-up text and new lead appear.",
              },
              {
                title: "Missed call without consent",
                desc: "Confirm LeadRescue captures the lead for phone callback and blocks outbound SMS.",
              },
              {
                title: "Answered call filtering",
                desc: "Answered calls log to Call History without cluttering your missed-call inbox.",
              },
              {
                title: "STOP & manual Do-Not-Text",
                desc: "Test replying STOP or tapping Mark Opted Out to lock outbound messaging immediately.",
              },
            ].map((item) => (
              <div key={item.title} className="flex items-start gap-2.5 text-xs">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <div>
                  <p className="font-semibold text-foreground">{item.title}</p>
                  <p className="mt-0.5 leading-relaxed text-muted-foreground">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
