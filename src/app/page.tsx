import Link from "next/link";
import {
  Wrench,
  Check,
  PhoneCall,
  PhoneIncoming,
  MessageSquare,
  ArrowRight,
  ShieldCheck,
  Lock,
  Clock,
  MicOff,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { LaunchDemoButton } from "@/components/domain/launch-demo-button";
import { getOptionalSession } from "@/modules/auth/session";

export default async function HomePage() {
  const session = await getOptionalSession();

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* Frosted Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-[0_2px_8px_rgba(13,92,78,0.28)]">
              <Wrench className="h-4 w-4" />
            </div>
            <span className="font-display text-[17px] font-extrabold tracking-tight">
              LeadRescue
            </span>
          </Link>

          <nav className="flex items-center gap-1.5 sm:gap-2.5" aria-label="Public Navigation">
            <a
              href="#how-it-works"
              className="hidden rounded-lg px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-surface-subtle hover:text-foreground md:inline-block"
            >
              How it works
            </a>
            <a
              href="#safeguards"
              className="hidden rounded-lg px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-surface-subtle hover:text-foreground md:inline-block"
            >
              Safeguards
            </a>
            <Link
              href="/demo"
              className="hidden rounded-lg px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-surface-subtle hover:text-foreground sm:inline-block"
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
        {/* Atmospheric Editorial Hero + Layered Dispatch Showcase */}
        <section className="hero-atmosphere border-b border-border/70 py-14 sm:py-20 lg:py-24">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-6 xl:col-span-6">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-copper">
                For Independent Plumbing Shops · 1–10 Staff
              </p>
              <h1 className="mt-3.5 font-display text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl sm:leading-[1.06]">
                Missed a call?{" "}
                <span className="text-primary">Don&apos;t lose the job.</span>
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-[17px]">
                When you&apos;re under a sink or driving between jobs, LeadRescue catches every
                unanswered call, sends a consent-verified follow-up text when the caller opts in,
                and organizes every reply into one calm inbox for your phone and office desk.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <LaunchDemoButton label="Try the live demo" />
                <Button asChild variant="outline" size="lg">
                  <Link href="/demo">
                    Explore Demo Roles
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>

              <div className="mt-7 grid grid-cols-1 gap-2.5 border-t border-border/80 pt-5 text-xs font-medium text-muted-foreground sm:grid-cols-3">
                <span className="inline-flex items-center gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <Check className="h-3 w-3" />
                  </span>
                  Free $0 practice sandbox
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <Check className="h-3 w-3" />
                  </span>
                  No real texts in demo
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <Check className="h-3 w-3" />
                  </span>
                  Zero call recording
                </span>
              </div>
            </div>

            {/* Layered Live-Product Showcase Card */}
            <div className="lg:col-span-6 xl:col-span-6">
              <div className="surface-showcase overflow-hidden rounded-2xl border border-border/90 bg-card">
                {/* Dark Obsidian App Chrome Header */}
                <div className="flex items-center justify-between bg-sidebar px-4 py-3 text-xs text-sidebar-foreground">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                      <Wrench className="h-3.5 w-3.5" />
                    </span>
                    <span className="font-display font-bold tracking-tight text-white">
                      Harbor Plumbing &amp; Drain
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                    2 waiting for reply
                  </span>
                </div>

                {/* Active Lead Row Header */}
                <div className="flex items-center justify-between gap-3 border-b border-border/80 bg-card px-4 py-3.5 sm:px-5">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-50 font-display text-xs font-bold text-primary ring-1 ring-teal-200">
                      RS
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-bold text-foreground">
                        Rachel Simmons
                      </p>
                      <p className="text-xs tabular-nums text-muted-foreground">
                        (503) 555-0141 · Missed call 4m ago
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-900">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                    Opt-in verified
                  </span>
                </div>

                {/* Realistic Two-Way SMS Thread */}
                <div className="space-y-3 bg-background/70 p-4 text-xs sm:p-5">
                  <div className="ml-auto max-w-[88%] rounded-2xl rounded-br-sm bg-primary px-4 py-3 text-primary-foreground shadow-sm">
                    <p className="leading-relaxed">
                      Hi, this is Harbor Plumbing. We missed your call. Are you looking to schedule
                      plumbing service? Reply here and we&apos;ll get right back to you. Reply STOP
                      to opt out.
                    </p>
                    <p className="mt-1.5 text-[10px] text-primary-foreground/75">
                      Automated follow-up · Pressed 1 for SMS · 2:14 PM
                    </p>
                  </div>

                  <div className="max-w-[88%] rounded-2xl rounded-bl-sm border border-border/90 bg-card px-4 py-3 text-foreground shadow-[0_1px_2px_rgba(17,22,29,0.04)]">
                    <p className="leading-relaxed">
                      Yes! Our 50-gallon water heater in the garage is leaking from the bottom
                      valve. Anyone free today?
                    </p>
                    <p className="mt-1.5 text-[10px] text-muted-foreground">
                      Customer reply · 2:16 PM
                    </p>
                  </div>
                </div>

                {/* Recovery Outcome Footer */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/80 bg-card px-4 py-3 text-xs sm:px-5">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 font-semibold tabular-nums text-emerald-900 ring-1 ring-emerald-200/80">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      Booked · $485
                    </span>
                    <span className="hidden text-muted-foreground sm:inline">
                      Assigned: <strong className="text-foreground">Mike Alvarez</strong>
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
                    <PhoneCall className="h-3.5 w-3.5" />
                    Call back or reply
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works — Elevated Visual Step Cards */}
        <section id="how-it-works" className="py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-copper">
                How It Works
              </p>
              <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
                One focused workflow built for plumbers on the road.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
                No bloated CRM menus or complicated setup. Every missed call follows three clear,
                reliable steps.
              </p>
            </div>

            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {[
                {
                  num: "01",
                  icon: PhoneIncoming,
                  iconWrap: "bg-copper-soft text-copper ring-1 ring-copper-border",
                  title: "Route & capture missed calls",
                  desc: "Calls ring straight to your real shop or cell phone first. Answered calls stay out of your inbox; unanswered, busy, or after-hours calls become organized leads automatically.",
                },
                {
                  num: "02",
                  icon: ShieldCheck,
                  iconWrap: "bg-teal-50 text-primary ring-1 ring-teal-200",
                  title: "Text only with verified consent",
                  desc: "A missed call alone is never treated as permission to text. Callers who press 1 during the brief greeting receive one clear follow-up text; everyone else gets a one-tap Call Back card.",
                },
                {
                  num: "03",
                  icon: MessageSquare,
                  iconWrap: "bg-emerald-50 text-success ring-1 ring-emerald-200",
                  title: "Reply fast & log real bookings",
                  desc: "Answer with one-tap plumbing templates, assign leads between owner and office staff, add gate-code notes, and record confirmed booked jobs with real dollar values.",
                },
              ].map((step) => {
                const Icon = step.icon;
                return (
                  <div
                    key={step.num}
                    className="surface-elevated group rounded-2xl border border-border/80 bg-card p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-foreground/15"
                  >
                    <div className="flex items-center justify-between">
                      <div
                        className={`flex h-11 w-11 items-center justify-center rounded-xl ${step.iconWrap}`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="font-display text-xs font-bold tracking-widest text-muted-foreground/70">
                        STEP {step.num}
                      </span>
                    </div>
                    <h3 className="mt-5 font-display text-lg font-bold text-foreground">
                      {step.title}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                      {step.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* High-Contrast Dark Obsidian Safeguards Band */}
        <section
          id="safeguards"
          className="dark-panel-sheen bg-sidebar py-16 text-sidebar-foreground sm:py-24"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-5">
                <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-amber-300">
                  <ShieldCheck className="h-4 w-4" />
                  Built-In Telecom Safeguards
                </div>
                <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                  Designed around Federal &amp; California texting rules
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-sidebar-muted sm:text-base">
                  Consent verification, quiet hours, and opt-out suppression are enforced on the
                  server before every automated or manual message—never just hidden in the browser.
                </p>
                <div className="mt-6">
                  <Button
                    asChild
                    variant="outline"
                    size="default"
                    className="border-white/15 bg-white/[0.06] text-white hover:border-white/30 hover:bg-white/10"
                  >
                    <Link href="/messaging-policy">
                      Read Messaging &amp; Consent Policy
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
                {[
                  {
                    icon: ShieldCheck,
                    color: "text-emerald-400 bg-emerald-400/10",
                    title: "Recorded consent proof",
                    desc: "Stores prompt snapshot, version, keypress action, and timestamp for every opted-in caller.",
                  },
                  {
                    icon: Lock,
                    color: "text-rose-400 bg-rose-400/10",
                    title: "Instant STOP & manual block",
                    desc: "Honors STOP, REVOKE, OPT OUT, QUIT, END, CANCEL, UNSUBSCRIBE, plus one-tap Do-Not-Text.",
                  },
                  {
                    icon: Clock,
                    color: "text-amber-300 bg-amber-400/10",
                    title: "Quiet hours & daily caps",
                    desc: "Blocks automated texts during 9 PM–8 AM local quiet hours and caps daily volume per shop.",
                  },
                  {
                    icon: MicOff,
                    color: "text-teal-300 bg-teal-400/10",
                    title: "Zero call recording",
                    desc: "Explicitly disables call audio recording on forwarded calls to respect California two-party rules.",
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-sm transition-colors hover:border-white/20 hover:bg-white/[0.06]"
                    >
                      <div
                        className={`flex h-9 w-9 items-center justify-center rounded-xl ${item.color}`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <p className="mt-4 font-display text-base font-bold text-white">
                        {item.title}
                      </p>
                      <p className="mt-1.5 text-xs leading-relaxed text-sidebar-muted">
                        {item.desc}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Transparent Pilot Pricing */}
        <section className="py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-copper">
                Simple Plans
              </p>
              <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
                Straightforward pricing—zero payment in the demo.
              </h2>
              <p className="mt-2.5 text-sm text-muted-foreground sm:text-base">
                Every workspace starts in free $0 Practice Mode. Target tiers currently under pilot
                validation with local plumbing owners.
              </p>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-3">
              <div className="surface-elevated flex flex-col justify-between rounded-2xl border border-border/80 bg-card p-6 sm:p-7">
                <div>
                  <p className="font-display text-base font-bold">Limited Pilot</p>
                  <p className="mt-3 font-display text-4xl font-extrabold tabular-nums">$0</p>
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                    Validation pilot for local plumbing shops sharing weekly feedback.
                  </p>
                  <ul className="mt-6 space-y-2.5 border-t border-border/80 pt-5 text-xs text-muted-foreground">
                    <li className="flex items-center gap-2.5">
                      <Check className="h-4 w-4 shrink-0 text-primary" />
                      Full Practice Mode &amp; Lead Inbox
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Check className="h-4 w-4 shrink-0 text-primary" />
                      Guided onboarding &amp; routing setup
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Check className="h-4 w-4 shrink-0 text-primary" />
                      Real call &amp; reply measurement
                    </li>
                  </ul>
                </div>
                <Button asChild variant="outline" className="mt-7 w-full">
                  <Link href="/demo">Explore Practice Mode</Link>
                </Button>
              </div>

              <div className="surface-showcase relative flex flex-col justify-between rounded-2xl border-2 border-primary bg-card p-6 sm:p-7">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display text-base font-bold text-foreground">Solo Shop</p>
                    <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold text-primary">
                      Most Popular Target
                    </span>
                  </div>
                  <p className="mt-3 font-display text-4xl font-extrabold tabular-nums text-foreground">
                    $79<span className="text-sm font-medium text-muted-foreground">/mo</span>
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                    Owner-operated plumbing business with 1 dedicated local tracking number.
                  </p>
                  <ul className="mt-6 space-y-2.5 border-t border-border/80 pt-5 text-xs text-muted-foreground">
                    <li className="flex items-center gap-2.5">
                      <Check className="h-4 w-4 shrink-0 text-primary" />
                      1 local voice + SMS tracking number
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Check className="h-4 w-4 shrink-0 text-primary" />
                      Consent-gated service follow-up texts
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Check className="h-4 w-4 shrink-0 text-primary" />
                      Included fair-use monthly allowance
                    </li>
                  </ul>
                </div>
                <Button asChild className="mt-7 w-full">
                  <Link href="/signup">Start Free Setup</Link>
                </Button>
              </div>

              <div className="surface-elevated flex flex-col justify-between rounded-2xl border border-border/80 bg-card p-6 sm:p-7">
                <div>
                  <p className="font-display text-base font-bold">Small Team</p>
                  <p className="mt-3 font-display text-4xl font-extrabold tabular-nums">
                    $129<span className="text-sm font-medium text-muted-foreground">/mo</span>
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                    Growing plumbing crews (2–10 staff) with office dispatch coordination.
                  </p>
                  <ul className="mt-6 space-y-2.5 border-t border-border/80 pt-5 text-xs text-muted-foreground">
                    <li className="flex items-center gap-2.5">
                      <Check className="h-4 w-4 shrink-0 text-primary" />
                      Shared team inbox &amp; lead assignment
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Check className="h-4 w-4 shrink-0 text-primary" />
                      Owner vs. Staff role permissions
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Check className="h-4 w-4 shrink-0 text-primary" />
                      CSV / Excel exports &amp; higher volume
                    </li>
                  </ul>
                </div>
                <Button asChild variant="outline" className="mt-7 w-full">
                  <Link href="/signup">Start Free Setup</Link>
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border/80 bg-card py-8 text-xs text-muted-foreground">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Wrench className="h-3.5 w-3.5" />
            </span>
            <p>
              LeadRescue · Built for independent plumbing businesses. Starter policy drafts should
              be reviewed before live consumer messaging.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 font-medium">
            <Link href="/demo" className="transition-colors hover:text-foreground">
              Live Demo
            </Link>
            <Link href="/privacy" className="transition-colors hover:text-foreground">
              Privacy Notice
            </Link>
            <Link href="/terms" className="transition-colors hover:text-foreground">
              Terms
            </Link>
            <Link href="/messaging-policy" className="transition-colors hover:text-foreground">
              Messaging Policy
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
