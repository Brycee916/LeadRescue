import Link from "next/link";
import { Wrench, ArrowLeft, Check, ShieldCheck, PhoneMissed, MessageSquare, Ban } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LaunchDemoButton } from "@/components/domain/launch-demo-button";

export default function DemoEntryPage() {
  return (
    <div className="hero-atmosphere min-h-screen bg-background">
      <div className="border-b border-copper-border/80 bg-copper-soft/90 px-4 py-2 text-center text-xs font-medium text-stone-800 backdrop-blur">
        <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-copper" aria-hidden="true" />
        <strong className="font-semibold text-stone-950">
          Demo mode — no real calls or texts are sent.
        </strong>{" "}
        Safe practice workspace ($0 cost).
      </div>

      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-16">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-medium text-muted-foreground transition-colors hover:bg-surface-subtle hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to LeadRescue
        </Link>

        <div className="mt-6 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-copper">
            <Wrench className="h-3.5 w-3.5" />
            Interactive Plumbing Sandbox
          </div>
          <h1 className="mt-2.5 font-display text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
            Harbor Plumbing &amp; Drain (Demo)
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
            Pick a role below to step inside a pre-loaded plumbing shop. Simulate missed calls, see
            how text consent is verified, and test quick replies or opt-out blocks.
          </p>
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-2">
          <Card className="border-2 border-primary/80 transition-all hover:-translate-y-0.5">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary font-display text-xs font-bold text-primary-foreground">
                    MA
                  </div>
                  <div>
                    <CardTitle>Shop Owner</CardTitle>
                    <CardDescription>Mike Alvarez · Full access</CardDescription>
                  </div>
                </div>
                <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold text-primary">
                  Recommended
                </span>
              </div>
            </CardHeader>
            <CardContent className="space-y-5 text-sm text-muted-foreground">
              <p className="leading-relaxed">
                Manage the missed-call inbox, send quick replies, run the Call &amp; SMS Simulator,
                configure phone/messaging settings, invite staff, and export CSV records.
              </p>
              <LaunchDemoButton
                persona="owner"
                label="Enter Demo as Owner"
                size="lg"
                className="w-full"
              />
            </CardContent>
          </Card>

          <Card className="transition-all hover:-translate-y-0.5">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-subtle font-display text-xs font-bold text-foreground ring-1 ring-border">
                  SC
                </div>
                <div>
                  <CardTitle>Office Coordinator</CardTitle>
                  <CardDescription>Sarah Chen · Staff Member role</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-5 text-sm text-muted-foreground">
              <p className="leading-relaxed">
                Answer customer texts, assign leads, add job notes, and confirm bookings—while
                business profile, phone routing, and team admin settings stay locked.
              </p>
              <LaunchDemoButton
                persona="member"
                label="Enter Demo as Staff Member"
                variant="outline"
                size="lg"
                className="w-full"
              />
            </CardContent>
          </Card>
        </div>

        <div className="surface-elevated mt-8 rounded-2xl border border-border/80 bg-card p-6">
          <p className="font-display text-base font-bold text-foreground">
            Quick scenarios to try once inside
          </p>
          <div className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
            {[
              {
                icon: MessageSquare,
                tint: "bg-teal-50 text-primary",
                title: "Missed call with consent",
                desc: "Use the 1-tap simulator preset to see an instant follow-up text and new lead appear.",
              },
              {
                icon: PhoneMissed,
                tint: "bg-copper-soft text-copper",
                title: "Missed call without consent",
                desc: "Confirm LeadRescue captures the lead for phone callback and blocks outbound SMS.",
              },
              {
                icon: ShieldCheck,
                tint: "bg-emerald-50 text-success",
                title: "Answered call filtering",
                desc: "Answered calls log to Call History without cluttering your missed-call inbox.",
              },
              {
                icon: Ban,
                tint: "bg-rose-50 text-destructive",
                title: "STOP & manual Do-Not-Text",
                desc: "Test replying STOP or tapping Mark Opted Out to lock outbound messaging immediately.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3 rounded-xl border border-border/70 bg-background/60 p-3.5 text-xs"
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${item.tint}`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="flex items-center gap-1.5 font-semibold text-foreground">
                      <Check className="h-3.5 w-3.5 text-primary" />
                      {item.title}
                    </p>
                    <p className="mt-1 leading-relaxed text-muted-foreground">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
