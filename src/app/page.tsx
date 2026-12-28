import Link from "next/link";
import {
  Wrench,
  PhoneMissed,
  ShieldCheck,
  Inbox,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { LaunchDemoButton } from "@/components/domain/launch-demo-button";
import { getOptionalSession } from "@/modules/auth/session";

export default async function HomePage() {
  const session = await getOptionalSession();

  return (
    <div className="flex min-h-screen flex-col">
      {/* Header */}
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Wrench className="h-4 w-4" />
            </div>
            <span className="text-lg font-bold tracking-tight">LeadRescue</span>
          </Link>

          <nav className="flex items-center gap-3" aria-label="Public Navigation">
            <Link
              href="/demo"
              className="text-sm font-medium text-muted-foreground hover:text-foreground"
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
        {/* Hero */}
        <section className="border-b border-border bg-gradient-to-b from-card to-background py-16 sm:py-24">
          <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
            <Badge variant="info" className="mb-4">
              Built for Independent Plumbing Businesses (1–10 Staff)
            </Badge>
            <h1 className="text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl">
              Missed a call? Don&apos;t lose the job.
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-lg text-muted-foreground">
              LeadRescue helps plumbing businesses respond to missed calls, keep new leads
              organized, and follow up by text when callers give consent—without chasing call
              logs, sticky notes, or bloated field-service software.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <LaunchDemoButton label="Try the live demo" />
              <Button asChild variant="outline" size="lg">
                <Link href="/demo">Explore Demo Scenarios</Link>
              </Button>
            </div>
            <p className="mt-4 text-xs text-muted-foreground">
              Demo runs locally with simulated calls and texts — $0 cost, no credit card, and
              no real phone numbers contacted.
            </p>
          </div>
        </section>

        {/* How it works */}
        <section className="py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Turn missed calls into conversations, and conversations into booked jobs.
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                One narrow workflow built for owners under a sink or driving between service
                calls.
              </p>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-3">
              <Card>
                <CardHeader>
                  <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <PhoneMissed className="h-5 w-5" />
                  </div>
                  <CardTitle>1. Route &amp; Capture Every Call</CardTitle>
                </CardHeader>
                <CardContent className="text-sm leading-relaxed text-muted-foreground">
                  Inbound calls to your LeadRescue tracking number play a brief optional prompt
                  and ring your existing business phone. Answered calls stay out of your missed
                  queue; unanswered, busy, or failed calls create an organized lead.
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-700">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <CardTitle>2. Consent-First Text Follow-Up</CardTitle>
                </CardHeader>
                <CardContent className="text-sm leading-relaxed text-muted-foreground">
                  A missed call alone is never treated as SMS consent. When a caller
                  affirmatively opts in during the prompt, LeadRescue sends one concise service
                  follow-up text. Without consent, it flags the lead for manual phone callback.
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/10 text-amber-700">
                    <Inbox className="h-5 w-5" />
                  </div>
                  <CardTitle>3. Shared Lead Inbox &amp; Confirmed Outcomes</CardTitle>
                </CardHeader>
                <CardContent className="text-sm leading-relaxed text-muted-foreground">
                  See who called, reply in a two-way thread, assign leads between the owner and
                  office coordinator, add gate codes or notes, and confirm real booked jobs
                  without fabricated revenue guesses.
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* Trust & Compliance Guardrails */}
        <section className="border-y border-border bg-card py-14">
          <div className="mx-auto max-w-5xl px-4 sm:px-6">
            <div className="grid gap-8 md:grid-cols-2 md:items-center">
              <div>
                <Badge variant="outline" className="mb-3">
                  Safety &amp; Transparency
                </Badge>
                <h2 className="text-2xl font-bold tracking-tight">
                  Designed with practical telecom &amp; privacy safeguards
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  Messaging regulations require affirmative consent, clear business identity,
                  and immediate opt-out handling. LeadRescue enforces consent and{" "}
                  <code className="rounded bg-muted px-1">STOP</code> suppression on the server
                  before every message—not just in the browser UI.
                </p>
              </div>
              <div className="space-y-3 text-sm">
                {[
                  "Server-enforced consent evidence with prompt snapshot & timestamp",
                  "Automatic STOP, UNSUBSCRIBE, CANCEL, END, and QUIT suppression",
                  "Quiet hours, daily send caps, and instant global SMS kill switch",
                  "Transparent tracking-number routing (never claims to read carrier voicemail automatically)",
                ].map((item) => (
                  <div
                    key={item}
                    className="flex items-start gap-2.5 rounded-lg border border-border bg-background p-3"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Early Pilot Pricing Hypothesis */}
        <section className="py-16">
          <div className="mx-auto max-w-5xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <Badge variant="secondary" className="mb-2">
                Early Pilot Pricing Hypothesis
              </Badge>
              <h2 className="text-2xl font-bold tracking-tight">
                Simple, transparent plans under validation
              </h2>
              <p className="mt-2 text-xs text-muted-foreground">
                Pricing shown below reflects initial pilot tiers subject to validation and fair-use
                telephony allowances. No payment is collected in the MVP demo.
              </p>
            </div>

            <div className="mt-8 grid gap-6 md:grid-cols-3">
              <Card>
                <CardHeader>
                  <CardTitle>Limited Pilot</CardTitle>
                  <p className="pt-2 text-2xl font-bold">$0</p>
                  <p className="text-xs text-muted-foreground">
                    Short validation pilot for local plumbing owners providing weekly feedback
                  </p>
                </CardHeader>
                <CardContent className="space-y-2 text-xs text-muted-foreground">
                  <p>• Full Demo Simulator &amp; Lead Inbox</p>
                  <p>• Controlled pilot onboarding review</p>
                  <p>• Transparent call &amp; reply measurement</p>
                </CardContent>
              </Card>

              <Card className="border-primary">
                <CardHeader>
                  <CardTitle>Starter (Hypothesis)</CardTitle>
                  <p className="pt-2 text-2xl font-bold">
                    $79<span className="text-sm font-normal text-muted-foreground">/mo</span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Owner-operated plumbing shop with 1 tracking number
                  </p>
                </CardHeader>
                <CardContent className="space-y-2 text-xs text-muted-foreground">
                  <p>• 1 LeadRescue tracking number</p>
                  <p>• Consent-aware service follow-up texts</p>
                  <p>• Modest included usage allowance + fair-use policy</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Growth (Hypothesis)</CardTitle>
                  <p className="pt-2 text-2xl font-bold">
                    $129<span className="text-sm font-normal text-muted-foreground">/mo</span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Small teams (2–10 staff) with office coordinator assignment
                  </p>
                </CardHeader>
                <CardContent className="space-y-2 text-xs text-muted-foreground">
                  <p>• Shared team inbox &amp; lead ownership</p>
                  <p>• Role-based settings protection</p>
                  <p>• Higher monthly call/SMS allowance</p>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-card py-8 text-xs text-muted-foreground">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            <span>
              Starter policy templates require qualified legal counsel review before live
              customer messaging.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/demo" className="hover:text-foreground">
              Live Demo
            </Link>
            <Link href="/privacy" className="hover:text-foreground">
              Privacy Notice (Draft)
            </Link>
            <Link href="/terms" className="hover:text-foreground">
              Terms (Draft)
            </Link>
            <Link href="/messaging-policy" className="hover:text-foreground">
              Messaging Policy (Draft)
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
