import Link from "next/link";
import { FlaskConical, Wrench, CheckCircle2, ShieldAlert } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { LaunchDemoButton } from "@/components/domain/launch-demo-button";

export default function DemoEntryPage() {
  return (
    <div className="min-h-screen bg-background">
      <div className="border-b border-amber-300 bg-amber-50 px-4 py-2.5 text-center text-xs font-medium text-amber-950 sm:text-sm">
        <FlaskConical className="mr-1.5 inline h-4 w-4 text-amber-700" />
        Demo mode — no real calls or texts are sent. All telephony events use{" "}
        <code className="rounded bg-amber-100 px-1">MockCommunicationsProvider</code>.
      </div>

      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <Wrench className="h-4 w-4 text-primary" />
          &larr; Back to LeadRescue Home
        </Link>

        <div className="mt-6">
          <Badge variant="warning" className="mb-2">
            Interactive Plumbing Sandbox
          </Badge>
          <h1 className="text-3xl font-bold tracking-tight">
            Try Harbor Plumbing &amp; Drain (Demo Workspace)
          </h1>
          <p className="mt-2 text-muted-foreground">
            Test the full end-to-end missed-call lead capture, server-side SMS consent gate,
            STOP suppression, and inbox workflow backed by real PostgreSQL + Row Level Security.
          </p>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <Card className="border-primary">
            <CardHeader>
              <CardTitle>Launch as Plumbing Owner</CardTitle>
              <CardDescription>Mike Alvarez (Role: Owner)</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-muted-foreground">
              <p>
                Full access to Overview metrics, Leads inbox, two-way Conversations, Call
                Activity debug timeline, Business/Phone/Messaging settings, and the Call
                Simulator.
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
              <CardTitle>Launch as Office Coordinator</CardTitle>
              <CardDescription>Sarah Chen (Role: Team Member)</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-muted-foreground">
              <p>
                Work leads, reply to consented threads, add notes, and assign tasks—while
                PostgreSQL RLS and server authorization prevent editing phone or integration
                settings.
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

        <Card className="mt-8">
          <CardHeader>
            <CardTitle>What to test inside the demo</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
            <div className="flex items-start gap-2.5 rounded-md border border-border p-3">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <div>
                <p className="font-medium">Missed Call WITH Consent</p>
                <p className="text-xs text-muted-foreground">
                  Simulate a missed call with &ldquo;Pressed 1&rdquo; consent and watch the
                  follow-up text and lead appear.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 rounded-md border border-border p-3">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <p className="font-medium">Missed Call WITHOUT Consent</p>
                <p className="text-xs text-muted-foreground">
                  Simulate a missed call with no keypress—lead is captured for manual callback
                  and zero text is sent.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 rounded-md border border-border p-3">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <div>
                <p className="font-medium">Answered Call Filtering</p>
                <p className="text-xs text-muted-foreground">
                  Simulate an answered call—logged in Call Activity, never clutters your
                  missed-call leads inbox.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 rounded-md border border-border p-3">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <div>
                <p className="font-medium">STOP Opt-Out Suppression</p>
                <p className="text-xs text-muted-foreground">
                  Simulate an inbound &ldquo;STOP&rdquo; reply—contact is immediately suppressed
                  and future sends are blocked server-side.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
