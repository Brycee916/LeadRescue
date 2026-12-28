"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Inbox,
  MessageSquare,
  PhoneCall,
  Settings,
  Wrench,
  FlaskConical,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DemoSimulatorModal } from "@/components/domain/demo-simulator-modal";
import type { BusinessMode, MembershipRole } from "@/types/domain";

interface AppShellProps {
  businessName: string;
  businessMode: BusinessMode;
  userFullName: string;
  userEmail: string;
  userRole: MembershipRole;
  needsResponseCount: number;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: "/app", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/app/leads", label: "Leads", icon: Inbox, exact: false, showBadge: true },
  { href: "/app/conversations", label: "Conversations", icon: MessageSquare, exact: false },
  { href: "/app/calls", label: "Call Activity", icon: PhoneCall, exact: false },
  { href: "/app/settings", label: "Settings", icon: Settings, exact: false },
];

export function AppShell({
  businessName,
  businessMode,
  userFullName,
  userEmail,
  userRole,
  needsResponseCount,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [simulatorOpen, setSimulatorOpen] = React.useState(false);
  const [switchingRole, setSwitchingRole] = React.useState(false);

  const isDemoAccount =
    userEmail.endsWith("@harborplumbing.example") && businessMode === "demo";

  async function handleSignOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  async function handleSwitchDemoPersona(persona: "owner" | "member") {
    setSwitchingRole(true);
    try {
      await fetch("/api/auth/demo-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ persona }),
      });
      router.refresh();
    } finally {
      setSwitchingRole(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Persistent Demo Safety Banner (Spec Section 6 & 9) */}
      {businessMode === "demo" && (
        <div
          role="region"
          aria-label="Demo environment notice"
          className="border-b border-amber-300/80 bg-amber-50 px-4 py-2 text-amber-950"
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
            <div className="flex items-center gap-2 font-medium">
              <FlaskConical className="h-4 w-4 shrink-0 text-amber-700" />
              <span>
                <strong>Demo mode — no real calls or texts are sent.</strong> Using deterministic{" "}
                <code className="rounded bg-amber-100 px-1 py-0.5 text-xs">
                  MockCommunicationsProvider
                </code>{" "}
                ($0 spend).
              </span>
            </div>
            <div className="flex items-center gap-2">
              {isDemoAccount && (
                <button
                  type="button"
                  disabled={switchingRole}
                  onClick={() =>
                    handleSwitchDemoPersona(userRole === "owner" ? "member" : "owner")
                  }
                  className="inline-flex items-center gap-1 rounded border border-amber-300 bg-white px-2.5 py-1 text-xs font-medium text-amber-950 hover:bg-amber-100"
                  title="Switch between Demo Owner and Demo Office Coordinator to test role permissions"
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  Viewing as: {userRole === "owner" ? "Owner" : "Staff Member"} (Switch)
                </button>
              )}
              <Button
                type="button"
                size="sm"
                onClick={() => setSimulatorOpen(true)}
                className="h-7 bg-amber-900 text-xs text-white hover:bg-amber-800"
              >
                Simulate Call / SMS
              </Button>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-1">
        {/* Desktop Sidebar */}
        <aside
          aria-label="Primary Sidebar"
          className="hidden w-64 shrink-0 flex-col bg-sidebar text-sidebar-foreground lg:flex"
        >
          <div className="flex h-16 items-center gap-2.5 border-b border-white/10 px-5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Wrench className="h-4 w-4" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight text-white">
                LeadRescue
              </span>
              <span className="block text-[11px] text-sidebar-muted">
                Missed-Call Inbox
              </span>
            </div>
          </div>

          <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Workspace Navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = item.exact
                ? pathname === item.href
                : pathname === item.href || pathname.startsWith(`${item.href}/`);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center justify-between rounded-md px-3 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-sidebar-accent text-white"
                      : "text-sidebar-muted hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-4 w-4 shrink-0" />
                    {item.label}
                  </span>
                  {item.showBadge && needsResponseCount > 0 && (
                    <span className="rounded-full bg-amber-500 px-2 py-0.5 text-xs font-semibold text-slate-950">
                      {needsResponseCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="border-t border-white/10 p-4">
            <div className="rounded-lg bg-white/5 p-3 text-xs text-sidebar-muted">
              <div className="flex items-center gap-1.5 font-medium text-white">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                Consent Gate Active
              </div>
              <p className="mt-1 leading-relaxed">
                Texts send only with affirmative service-follow-up consent &amp; active STOP
                suppression checks.
              </p>
            </div>
          </div>
        </aside>

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Bar */}
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-card px-4 sm:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label="Open navigation menu"
                onClick={() => setMobileMenuOpen(true)}
                className="rounded-md p-2 text-foreground hover:bg-accent lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-foreground">{businessName}</span>
                  {businessMode === "demo" ? (
                    <Badge variant="warning">Demo Workspace</Badge>
                  ) : (
                    <Badge variant="success">Live Mode</Badge>
                  )}
                </div>
                <p className="hidden text-xs text-muted-foreground sm:block">
                  Signed in as {userFullName} ({userRole})
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {businessMode === "demo" && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setSimulatorOpen(true)}
                  className="hidden sm:inline-flex"
                >
                  <FlaskConical className="h-4 w-4 text-amber-600" />
                  Call Simulator
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleSignOut}
                aria-label="Sign out"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Sign out</span>
              </Button>
            </div>
          </header>

          {/* Mobile Drawer Navigation */}
          {mobileMenuOpen && (
            <div
              className="fixed inset-0 z-50 flex lg:hidden"
              role="dialog"
              aria-modal="true"
              aria-label="Mobile navigation"
            >
              <div
                className="fixed inset-0 bg-slate-950/60"
                onClick={() => setMobileMenuOpen(false)}
              />
              <div className="relative flex w-72 max-w-full flex-col bg-sidebar text-sidebar-foreground shadow-xl">
                <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
                  <span className="font-bold text-white">LeadRescue</span>
                  <button
                    type="button"
                    aria-label="Close navigation menu"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded p-1.5 text-sidebar-muted hover:text-white"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <nav className="flex-1 space-y-1 p-3">
                  {NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const active = item.exact
                      ? pathname === item.href
                      : pathname === item.href || pathname.startsWith(`${item.href}/`);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileMenuOpen(false)}
                        className={`flex items-center justify-between rounded-md px-3 py-2.5 text-sm font-medium ${
                          active
                            ? "bg-sidebar-accent text-white"
                            : "text-sidebar-muted hover:bg-white/5 hover:text-white"
                        }`}
                      >
                        <span className="flex items-center gap-3">
                          <Icon className="h-4 w-4" />
                          {item.label}
                        </span>
                        {item.showBadge && needsResponseCount > 0 && (
                          <span className="rounded-full bg-amber-500 px-2 py-0.5 text-xs font-semibold text-slate-950">
                            {needsResponseCount}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </nav>
              </div>
            </div>
          )}

          {/* Page Content */}
          <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
            {children}
          </main>
        </div>
      </div>

      <DemoSimulatorModal
        open={simulatorOpen}
        onClose={() => setSimulatorOpen(false)}
      />
    </div>
  );
}
