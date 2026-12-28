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
import { NotificationsBell } from "@/components/layout/notifications-bell";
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
  { href: "/app/conversations", label: "Messages", icon: MessageSquare, exact: false },
  { href: "/app/calls", label: "Call History", icon: PhoneCall, exact: false },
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
    window.location.assign("/");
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
      {/* Clear, high-contrast Demo Safety Banner */}
      {businessMode === "demo" && (
        <div
          role="region"
          aria-label="Demo environment notice"
          className="border-b-2 border-amber-300 bg-amber-50 px-3 py-2 text-amber-950 sm:px-4 sm:py-2.5"
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
            <div className="flex min-w-0 items-center gap-2 font-medium">
              <FlaskConical className="h-4 w-4 shrink-0 text-amber-700 sm:h-5 sm:w-5" />
              <span className="leading-snug">
                <strong>Demo mode — no real calls or texts are sent.</strong>{" "}
                <span className="hidden sm:inline">
                  Practice sandbox ($0 cost).
                </span>
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              {isDemoAccount && (
                <button
                  type="button"
                  disabled={switchingRole}
                  onClick={() =>
                    handleSwitchDemoPersona(userRole === "owner" ? "member" : "owner")
                  }
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-amber-400 bg-white px-2.5 py-1 text-xs font-semibold text-amber-950 hover:bg-amber-100 sm:min-h-[36px] sm:border-2 sm:px-3 sm:text-sm"
                  title="Switch between Owner and Office Helper view"
                >
                  <UserCheck className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  <span>
                    Viewing as: {userRole === "owner" ? "Owner" : "Staff Member"} (Switch)
                  </span>
                </button>
              )}
              <Button
                type="button"
                size="sm"
                onClick={() => setSimulatorOpen(true)}
                className="min-h-[34px] bg-amber-900 px-2.5 text-xs text-white hover:bg-amber-800 sm:min-h-[36px] sm:px-3 sm:text-sm"
              >
                Simulate Call / SMS
              </Button>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-1">
        {/* Roomy, high-contrast desktop sidebar */}
        <aside
          aria-label="Primary Sidebar"
          className="hidden w-72 shrink-0 flex-col bg-sidebar text-sidebar-foreground lg:flex"
        >
          <div className="flex h-[72px] items-center gap-3 border-b border-white/15 px-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow">
              <Wrench className="h-5 w-5" />
            </div>
            <div>
              <span className="text-xl font-bold tracking-tight text-white">
                LeadRescue
              </span>
              <span className="block text-xs font-medium text-sidebar-muted">
                Missed-Call Inbox
              </span>
            </div>
          </div>

          <nav className="flex-1 space-y-1.5 px-4 py-5" aria-label="Workspace Navigation">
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
                  className={`flex min-h-[48px] items-center justify-between rounded-lg px-4 py-3 text-[15px] font-semibold transition-colors ${
                    active
                      ? "bg-sidebar-accent text-white shadow-sm"
                      : "text-sidebar-muted hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-3.5">
                    <Icon className="h-5 w-5 shrink-0" />
                    {item.label}
                  </span>
                  {item.showBadge && needsResponseCount > 0 && (
                    <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-sm font-bold text-slate-950">
                      {needsResponseCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="border-t border-white/15 p-5">
            <div className="rounded-xl bg-white/10 p-4 text-sm text-sidebar-muted">
              <div className="flex items-center gap-2 font-bold text-white">
                <ShieldCheck className="h-5 w-5 text-emerald-400" />
                Text Safety Active
              </div>
              <p className="mt-1.5 leading-relaxed">
                Customers only get a text if they agreed to it and haven&apos;t replied STOP.
              </p>
            </div>
          </div>
        </aside>

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Bar */}
          <header className="sticky top-0 z-30 flex min-h-[72px] items-center justify-between gap-2 border-b border-border bg-card px-4 py-2 shadow-sm sm:gap-4 sm:px-6">
            <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                aria-label="Open navigation menu"
                onClick={() => setMobileMenuOpen(true)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border text-foreground hover:bg-accent lg:hidden"
              >
                <Menu className="h-6 w-6" />
              </button>
              <div className="min-w-0 flex-1">
                <div className="flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:gap-2">
                  <span className="block max-w-full truncate text-base font-bold leading-tight text-foreground sm:text-lg">
                    {businessName}
                  </span>
                  {businessMode === "demo" ? (
                    <Badge variant="warning" className="shrink-0">
                      Practice Mode
                    </Badge>
                  ) : (
                    <Badge variant="success" className="shrink-0">
                      Live
                    </Badge>
                  )}
                </div>
                <p className="hidden truncate text-sm text-muted-foreground sm:block">
                  Signed in as <strong>{userFullName}</strong> ({userRole})
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
              {businessMode === "demo" && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setSimulatorOpen(true)}
                  className="hidden sm:inline-flex"
                >
                  <FlaskConical className="h-4 w-4 text-amber-700" />
                  Try Test Call
                </Button>
              )}
              <NotificationsBell />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleSignOut}
                aria-label="Sign out"
                className="h-10 w-10 shrink-0 px-0 sm:w-auto sm:px-3"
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
              <div className="relative flex w-80 max-w-[90vw] flex-col bg-sidebar text-sidebar-foreground shadow-2xl">
                <div className="flex h-[72px] items-center justify-between border-b border-white/15 px-5">
                  <span className="text-xl font-bold text-white">LeadRescue</span>
                  <button
                    type="button"
                    aria-label="Close navigation menu"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex h-10 w-10 items-center justify-center rounded-lg text-sidebar-muted hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-6 w-6" />
                  </button>
                </div>
                <nav className="flex-1 space-y-1.5 p-4">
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
                        className={`flex min-h-[48px] items-center justify-between rounded-lg px-4 py-3 text-base font-semibold ${
                          active
                            ? "bg-sidebar-accent text-white"
                            : "text-sidebar-muted hover:bg-white/10 hover:text-white"
                        }`}
                      >
                        <span className="flex items-center gap-3.5">
                          <Icon className="h-5 w-5" />
                          {item.label}
                        </span>
                        {item.showBadge && needsResponseCount > 0 && (
                          <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-sm font-bold text-slate-950">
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
          <main className="mx-auto w-full max-w-7xl flex-1 p-4 pb-24 sm:p-6 sm:pb-24 lg:p-8 lg:pb-8">
            {children}
          </main>
        </div>
      </div>

      {/* Thumb-friendly Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-card/95 px-1 py-1.5 shadow-[0_-2px_10px_rgba(15,23,42,0.06)] backdrop-blur lg:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = item.exact
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
          const shortLabel =
            item.label === "Call History" ? "Calls" : item.label;

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1 text-[11px] font-semibold transition-colors ${
                active
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <span className="relative">
                <Icon className="h-5 w-5" />
                {item.showBadge && needsResponseCount > 0 && (
                  <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-400 px-1 text-[10px] font-bold text-slate-950">
                    {needsResponseCount > 9 ? "9+" : needsResponseCount}
                  </span>
                )}
              </span>
              <span className="truncate">{shortLabel}</span>
            </Link>
          );
        })}
      </nav>

      <DemoSimulatorModal
        open={simulatorOpen}
        onClose={() => setSimulatorOpen(false)}
      />
    </div>
  );
}
