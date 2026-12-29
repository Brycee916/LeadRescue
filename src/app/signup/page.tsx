"use client";

import * as React from "react";
import Link from "next/link";
import { Wrench, AlertCircle, Eye, EyeOff, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, NativeSelect } from "@/components/ui/input";

export default function SignupOnboardingPage() {
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [businessName, setBusinessName] = React.useState("");
  const [timezone, setTimezone] = React.useState("America/Los_Angeles");
  const [serviceArea, setServiceArea] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          password,
          businessName,
          timezone,
          serviceArea: serviceArea || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error?.message || "Unable to create workspace.");
        setLoading(false);
      } else {
        window.location.assign("/app");
      }
    } catch {
      setError("Network error while creating account.");
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-12">
      {/* Left Setup Overview Panel (Desktop) */}
      <aside className="hidden flex-col justify-between bg-sidebar p-10 text-sidebar-foreground lg:col-span-5 lg:flex xl:p-12">
        <div>
          <Link href="/" className="inline-flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Wrench className="h-4 w-4" />
            </div>
            <span className="font-display text-lg font-bold tracking-tight">LeadRescue</span>
          </Link>

          <p className="mt-10 text-xs font-semibold uppercase tracking-[0.14em] text-amber-300/90">
            Zero-Risk Setup · Starts in Practice Mode
          </p>
          <h1 className="mt-2 font-display text-3xl font-extrabold leading-tight tracking-tight text-white">
            Ready for your shop in under two minutes.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-sidebar-muted">
            Every new workspace begins in safe $0 Practice Mode so you and your office team can
            test missed-call routing and texting rules before connecting a live number.
          </p>

          <ol className="mt-8 space-y-4 text-sm">
            {[
              {
                step: "1",
                title: "Create your shop profile",
                detail: "Set your shop name, hours, and local time zone for quiet hours.",
              },
              {
                step: "2",
                title: "Test safely in Practice Mode",
                detail: "Simulate missed calls, opt-ins, and STOP replies with zero real texts.",
              },
              {
                step: "3",
                title: "Go live when you approve",
                detail: "Real texting stays locked off until you connect and approve live setup.",
              },
            ].map((item) => (
              <li key={item.step} className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/5 text-xs font-bold tabular-nums text-amber-300">
                  {item.step}
                </span>
                <div>
                  <p className="font-semibold text-white">{item.title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-sidebar-muted">
                    {item.detail}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div className="flex items-start gap-2.5 rounded-lg border border-white/10 bg-white/[0.04] p-4 text-xs text-sidebar-muted">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <p className="leading-relaxed">
            Built with tenant-isolated data security, encrypted forwarding numbers, and strict
            consent enforcement on every outbound text.
          </p>
        </div>
      </aside>

      {/* Right Onboarding Form */}
      <main className="flex flex-col items-center justify-center px-4 py-10 sm:px-8 lg:col-span-7">
        <div className="w-full max-w-lg">
          <Link href="/" className="mb-6 inline-flex items-center gap-2 lg:hidden">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Wrench className="h-4 w-4" />
            </div>
            <span className="font-display text-lg font-bold">LeadRescue</span>
          </Link>

          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-xl">Set up your plumbing business</CardTitle>
              <CardDescription>
                Starts in safe Demo Mode ($0 spend, live SMS disabled by default) so you can test
                call routing and consent rules first.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="signup-name">Your Full Name</Label>
                    <Input
                      id="signup-name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Alex Rivera"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="signup-email">Owner Email</Label>
                    <Input
                      id="signup-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="alex@riveraplumbing.example"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="signup-password">Password (8+ characters)</Label>
                  <div className="relative">
                    <Input
                      id="signup-password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      minLength={8}
                      placeholder="Create a strong password"
                      className="pr-16"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-2 top-1/2 inline-flex -translate-y-1/2 items-center gap-1 rounded px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
                    >
                      {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      <span>{showPassword ? "Hide" : "Show"}</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="signup-business">Plumbing Business Name</Label>
                  <Input
                    id="signup-business"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="Rivera Plumbing & Rooter"
                    required
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="signup-tz">Time Zone</Label>
                    <NativeSelect
                      id="signup-tz"
                      value={timezone}
                      onChange={(e) => setTimezone(e.target.value)}
                    >
                      <option value="America/Los_Angeles">Pacific Time (US)</option>
                      <option value="America/Denver">Mountain Time (US)</option>
                      <option value="America/Chicago">Central Time (US)</option>
                      <option value="America/New_York">Eastern Time (US)</option>
                    </NativeSelect>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="signup-area">Service Area (Optional)</Label>
                    <Input
                      id="signup-area"
                      value={serviceArea}
                      onChange={(e) => setServiceArea(e.target.value)}
                      placeholder="Tacoma & Pierce County"
                    />
                  </div>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="flex items-center gap-2 rounded-md border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 text-rose-700" />
                    <span>{error}</span>
                  </div>
                )}

                <Button type="submit" size="lg" className="w-full" disabled={loading}>
                  {loading ? "Creating workspace..." : "Create Plumbing Workspace"}
                </Button>

                <p className="text-center text-xs text-muted-foreground">
                  Already have an account?{" "}
                  <Link href="/login" className="font-semibold text-primary hover:underline">
                    Sign in
                  </Link>
                </p>
              </form>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
