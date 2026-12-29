"use client";

import * as React from "react";
import Link from "next/link";
import { Wrench, AlertCircle, Eye, EyeOff, Check, PhoneMissed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { LaunchDemoButton } from "@/components/domain/launch-demo-button";

export default function LoginPage() {
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error?.message || "Sign-in failed.");
        setLoading(false);
      } else {
        window.location.assign("/app");
      }
    } catch {
      setError("Network error while signing in.");
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-12">
      {/* Left Brand Dispatch Panel (Desktop) */}
      <aside className="hidden flex-col justify-between bg-sidebar p-10 text-sidebar-foreground lg:col-span-5 lg:flex xl:p-12">
        <div>
          <Link href="/" className="inline-flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Wrench className="h-4 w-4" />
            </div>
            <span className="font-display text-lg font-bold tracking-tight">LeadRescue</span>
          </Link>

          <p className="mt-10 text-xs font-semibold uppercase tracking-[0.14em] text-amber-300/90">
            Independent Plumbing Dispatch
          </p>
          <h1 className="mt-2 font-display text-3xl font-extrabold leading-tight tracking-tight text-white">
            Every missed call captured. Every text verified.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-sidebar-muted">
            Built for 1–10 person plumbing shops so you can focus on the job in front of you
            without losing the next caller to voicemail.
          </p>

          <ul className="mt-8 space-y-3 text-sm text-sidebar-foreground/90">
            {[
              "Instant missed-call queue for your phone or office desk",
              "Server-verified SMS consent & automatic STOP suppression",
              "Zero call recording — respects California & Federal rules",
            ].map((point) => (
              <li key={point} className="flex items-start gap-2.5">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Realistic Job-Ticket Callout */}
        <div className="rounded-lg border border-white/10 bg-white/[0.04] p-4">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-amber-300">
              <PhoneMissed className="h-3.5 w-3.5" />
              Missed Call · 2m ago
            </span>
            <span className="tabular-nums text-sidebar-muted">(503) 555-0141</span>
          </div>
          <p className="mt-2 text-sm font-medium text-white">
            &ldquo;Water heater leaking in garage — can anyone come today?&rdquo;
          </p>
          <p className="mt-1.5 text-xs text-sidebar-muted">
            Opt-in verified (Pressed 1) · Ready for one-tap reply
          </p>
        </div>
      </aside>

      {/* Right Sign-In Surface */}
      <main className="flex flex-col items-center justify-center px-4 py-10 sm:px-8 lg:col-span-7">
        <div className="w-full max-w-md">
          <Link href="/" className="mb-6 inline-flex items-center gap-2 lg:hidden">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Wrench className="h-4 w-4" />
            </div>
            <span className="font-display text-lg font-bold">LeadRescue</span>
          </Link>

          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-xl">Sign in to your workspace</CardTitle>
              <CardDescription>
                Access your plumbing missed-call inbox and customer text queue.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="login-email">Work Email</Label>
                  <Input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="owner@yourplumbing.example"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="login-password">Password</Label>
                  <div className="relative">
                    <Input
                      id="login-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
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
                  {loading ? "Signing in..." : "Sign in"}
                </Button>
              </form>

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-border" />
                <span className="mx-3 shrink-0 text-xs text-muted-foreground">
                  or try with zero setup
                </span>
                <div className="flex-grow border-t border-border" />
              </div>

              <LaunchDemoButton
                label="Open Harbor Plumbing Demo"
                variant="secondary"
                size="default"
                className="w-full"
              />

              <p className="text-center text-xs text-muted-foreground">
                New plumbing business?{" "}
                <Link href="/signup" className="font-semibold text-primary hover:underline">
                  Create an account
                </Link>
              </p>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
