import Link from "next/link";
import {
  Wrench,
  Check,
  PhoneCall,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { LaunchDemoButton } from "@/components/domain/launch-demo-button";
import { getOptionalSession } from "@/modules/auth/session";

export default async function HomePage() {
  const session = await getOptionalSession();

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Wrench className="h-4 w-4" />
            </div>
            <span className="font-display text-[17px] font-bold tracking-tight">
              LeadRescue
            </span>
          </Link>

          <nav className="flex items-center gap-2 sm:gap-3" aria-label="Public Navigation">
            <Link
              href="/demo"
              className="hidden px-2.5 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground sm:inline-block"
            >
              Interactive Demo
            </Link>
            {session ? (
              <Button asChild size="sm">
                <Link href="/app">Open Workspace</Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm">
                  <Link href="/login">Sign in</Link>
                </Button>
                <Button asChild size="sm">
                  <Link href="/signup">Start Setup</Link>
                </Button>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* Asymmetric Editorial Hero + Realistic Product Preview */}
        <section className="border-b border-border/80 bg-card py-14 sm:py-20">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-7">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
                For Independent Plumbing Shops · 1–10 Staff
              </p>
              <h1 className="mt-3 font-display text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl sm:leading-[1.08]">
                Missed a call? Don&apos;t lose the job.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-[17px]">
                When you&apos;re under a sink or driving between jobs, LeadRescue catches every
                unanswered call, sends a consent-verified text follow-up when the caller opts in,
                and puts the conversation into one shared inbox for your shop.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <LaunchDemoButton label="Try the live demo" />
                <Button asChild variant="outline" size="lg">
                  <Link href="/demo">
                    Explore Demo Roles
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-primary" />
                  Practice sandbox ($0, no credit card)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-primary" />
                  No real phones contacted in demo
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-primary" />
                  No call recording
                </span>
              </div>
            </div>

            {/* Realistic Product Preview Card */}
            <div className="lg:col-span-5">
              <div className="overflow-hidden rounded-lg border border-border bg-background shadow-[0_12px_32px_rgba(22,29,38,0.08)]">
                {/* Preview Window Top Bar */}
                <div className="flex items-center justify-between border-b border-border bg-card px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-display text-sm font-bold text-foreground">
                      Rachel Simmons
                    </p>
                    <p className="text-xs tabular-nums text-muted-foreground">
                      (503) 555-0141 · Missed 4m ago
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-900">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                    Consent verified
                  </span>
                </div>

                {/* Preview Message Thread */}
                <div className="space-y-3 p-4 text-xs">
                  <div className="ml-auto max-w-[88%] rounded-lg rounded-br-sm bg-primary px-3.5 py-2.5 text-primary-foreground">
                    <p className="leading-relaxed">
                      Hi, this is Harbor Plumbing. We missed your call. Are you looking to schedule
                      plumbing service? Reply here and we&apos;ll get right back to you. Reply STOP
                      to opt out.
                    </p>
                    <p className="mt-1 text-[10px] text-primary-foreground/75">
                      Automated follow-up · Pressed 1 for SMS
                    </p>
                  </div>

                  <div className="max-w-[88%] rounded-lg rounded-bl-sm border border-border bg-card px-3.5 py-2.5 text-foreground">
                    <p className="leading-relaxed">
                      Yes! Our 50-gallon water heater in the garage is leaking from the bottom
                      valve. Anyone free today?
                    </p>
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      Customer reply · 2m ago
                    </p>
                  </div>
                </div>

                {/* Preview Quick Action Strip */}
                <div className="flex items-center justify-between gap-2 border-t border-border bg-card px-4 py-2.5 text-xs">
                  <span className="font-medium text-muted-foreground">
                    Assigned: <strong className="text-foreground">Mike Alvarez</strong>
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-primary">
                    <PhoneCall className="h-3.5 w-3.5" />
                    Call back or reply
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How it works — Editorial Numbered Strip */}
        <section className="py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
                How It Works
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight sm:text-3xl">
                One focused workflow built for plumbers on the road.
              </h2>
            </div>

            <div className="mt-10 grid gap-8 border-t border-border pt-8 md:grid-cols-3">
              <div>
                <span className="font-display text-xs font-bold tracking-widest text-muted-foreground">
                  01
                </span>
                <h3 className="mt-2 font-display text-base font-bold text-foreground">
                  Route &amp; capture missed calls
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Calls to your tracking number ring straight to your shop or cell. Answered calls
                  stay out of your missed queue; unanswered, busy, or failed calls become organized
                  leads automatically.
                </p>
              </div>

              <div>
                <span className="font-display text-xs font-bold tracking-widest text-muted-foreground">
                  02
                </span>
                <h3 className="mt-2 font-display text-base font-bold text-foreground">
                  Follow up only with consent
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  A missed call alone is never treated as permission to text. Callers who press 1
                  during the brief greeting receive one clear service follow-up text; everyone else
                  is flagged for a one-tap phone callback.
                </p>
              </div>

              <div>
                <span className="font-display text-xs font-bold tracking-widest text-muted-foreground">
                  03
                </span>
                <h3 className="mt-2 font-display text-base font-bold text-foreground">
                  Reply fast &amp; track real bookings
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Reply with one-tap plumbing templates, assign leads between the owner and office
                  staff, add internal gate-code notes, and record confirmed booked jobs—never
                  inflated guesses.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Compliance & Guardrails Section */}
        <section className="border-y border-border/80 bg-card py-14 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
              <div className="lg:col-span-5">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-primary">
                  <ShieldCheck className="h-4 w-4" />
                  Built-In Telecom Safeguards
                </div>
                <h2 className="mt-2 font-display text-2xl font-bold tracking-tight">
                  Designed around Federal &amp; California texting rules
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  Consent verification and opt-out suppression are enforced on the server before
                  every automated or manual message—never just hidden in the interface.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
                {[
                  {
                    title: "Recorded consent proof",
                    desc: "Stores prompt snapshot, version, keypress action, and timestamp for every opted-in caller.",
                  },
                  {
                    title: "Instant opt-out & manual block",
                    desc: "Honors STOP, REVOKE, OPT OUT, QUIT, END, CANCEL, UNSUBSCRIBE, plus manual Do-Not-Text.",
                  },
                  {
                    title: "Quiet hours & daily caps",
                    desc: "Blocks automated texts during 9 PM–8 AM local quiet hours and caps daily volume per shop.",
                  },
                  {
                    title: "No call recording",
                    desc: "Explicitly disables call audio recording on forwarded calls to respect two-party consent states.",
                  },
                ].map((item) => (
                  <div
                    key={item.title}
                    className="rounded-lg border border-border/90 bg-background/60 p-4"
                  >
                    <p className="font-display text-sm font-semibold text-foreground">
                      {item.title}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {item.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Transparent Pilot Pricing */}
        <section className="py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
                Pilot Pricing
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight sm:text-3xl">
                Straightforward plans—no payment collected in the demo.
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Target tiers currently under validation with local plumbing owners.
              </p>
            </div>

            <div className="mt-8 grid gap-5 md:grid-cols-3">
              <div className="flex flex-col justify-between rounded-lg border border-border bg-card p-6">
                <div>
                  <p className="font-display text-base font-bold">Limited Pilot</p>
                  <p className="mt-2 font-display text-3xl font-extrabold tabular-nums">$0</p>
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                    Validation pilot for local plumbing shops sharing weekly feedback.
                  </p>
                  <ul className="mt-5 space-y-2 border-t border-border pt-4 text-xs text-muted-foreground">
                    <li className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-primary" />
                      Full Practice Mode &amp; Lead Inbox
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-primary" />
                      Guided onboarding &amp; webhook setup
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-primary" />
                      Real call &amp; reply measurement
                    </li>
                  </ul>
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-lg border border-primary bg-card p-6 shadow-[0_4px_16px_rgba(15,92,77,0.08)]">
                <div>
                  <div className="flex items-center justify-between">
                    <p className="font-display text-base font-bold">Solo Shop</p>
                    <span className="rounded-md bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                      Target Plan
                    </span>
                  </div>
                  <p className="mt-2 font-display text-3xl font-extrabold tabular-nums">
                    $79<span className="text-sm font-normal text-muted-foreground">/mo</span>
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                    Owner-operated plumbing business with 1 local tracking number.
                  </p>
                  <ul className="mt-5 space-y-2 border-t border-border pt-4 text-xs text-muted-foreground">
                    <li className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-primary" />
                      1 local voice + SMS tracking number
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-primary" />
                      Consent-gated service follow-up texts
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-primary" />
                      Included fair-use monthly allowance
                    </li>
                  </ul>
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-lg border border-border bg-card p-6">
                <div>
                  <p className="font-display text-base font-bold">Small Team</p>
                  <p className="mt-2 font-display text-3xl font-extrabold tabular-nums">
                    $129<span className="text-sm font-normal text-muted-foreground">/mo</span>
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                    Growing plumbing crews (2–10 staff) with office dispatch coordination.
                  </p>
                  <ul className="mt-5 space-y-2 border-t border-border pt-4 text-xs text-muted-foreground">
                    <li className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-primary" />
                      Shared team inbox &amp; lead assignment
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-primary" />
                      Owner vs. Staff role permissions
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-primary" />
                      CSV / Excel exports &amp; higher volume
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-card py-8 text-xs text-muted-foreground">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 sm:flex-row sm:items-center sm:px-6">
          <p>
            LeadRescue · Built for independent plumbing businesses. Starter policy drafts should be
            reviewed before live consumer messaging.
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/demo" className="hover:text-foreground">
              Live Demo
            </Link>
            <Link href="/privacy" className="hover:text-foreground">
              Privacy Notice
            </Link>
            <Link href="/terms" className="hover:text-foreground">
              Terms
            </Link>
            <Link href="/messaging-policy" className="hover:text-foreground">
              Messaging Policy
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
