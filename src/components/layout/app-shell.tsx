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
  LogOut,
  Menu,
  X,
  ShieldCheck,
  UserCheck,
  Play,
  HelpCircle,
  Type,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DemoSimulatorModal } from "@/components/domain/demo-simulator-modal";
import { NotificationsBell } from "@/components/layout/notifications-bell";
import { QuickHelpModal } from "@/components/layout/quick-help-modal";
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
  const [helpOpen, setHelpOpen] = React.useState(false);
  const [switchingRole, setSwitchingRole] = React.useState(false);
  const [largeText, setLargeText] = React.useState(false);

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem("leadrescue_text_size");
      if (saved === "large") {
        setLargeText(true);
        document.documentElement.setAttribute("data-text-size", "large");
      }
    } catch {
      // ignore storage access issues
    }
  }, []);

  function toggleLargeText() {
    setLargeText((prev) => {
      const next = !prev;
      try {
        if (next) {
          document.documentElement.setAttribute("data-text-size", "large");
          window.localStorage.setItem("leadrescue_text_size", "large");
        } else {
          document.documentElement.removeAttribute("data-text-size");
          window.localStorage.setItem("leadrescue_text_size", "normal");
        }
      } catch {
        // ignore storage access issues
      }
      return next;
    });
  }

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
      {/* Sleek Copper-Tinted Practice Mode Bar */}
      {businessMode === "demo" && (
        <div
          role="region"
          aria-label="Demo environment notice"
          className="border-b border-copper-border/80 bg-copper-soft/95 px-3 py-1.5 text-amber-950 sm:px-5"
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex min-w-0 items-center gap-2">
              <span className="h-2 w-2 shrink-0 rounded-full bg-copper" aria-hidden="true" />
              <span className="leading-snug text-stone-800">
                <strong className="font-semibold text-stone-950">
                  Demo mode — no real calls or texts are sent.
                </strong>{" "}
                <span className="hidden text-stone-600 sm:inline">
                  Practice sandbox ($0).
                </span>
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {isDemoAccount && (
                <button
                  type="button"
                  disabled={switchingRole}
                  onClick={() =>
                    handleSwitchDemoPersona(userRole === "owner" ? "member" : "owner")
                  }
                  className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-stone-300/90 bg-white px-2.5 text-xs font-medium text-stone-800 shadow-[0_1px_2px_rgba(17,22,29,0.04)] transition-colors hover:bg-stone-50"
                  title="Switch between Owner and Office Helper view"
                >
                  <UserCheck className="h-3.5 w-3.5 text-stone-500" />
                  <span>
                    Viewing as: {userRole === "owner" ? "Owner" : "Staff Member"} (Switch)
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setSimulatorOpen(true)}
                className="inline-flex h-7 items-center gap-1.5 rounded-lg bg-sidebar px-3 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-sidebar/90"
              >
                <Play className="h-3 w-3 fill-current" />
                Simulate Call / SMS
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-1">
        {/* Refined Obsidian Desktop Sidebar */}
        <aside
          aria-label="Primary Sidebar"
          className="dark-panel-sheen hidden w-64 shrink-0 flex-col border-r border-white/10 bg-sidebar text-sidebar-foreground lg:flex"
        >
          <div className="flex h-16 items-center gap-2.5 border-b border-white/[0.08] px-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-[0_2px_8px_rgba(13,92,78,0.4)]">
              <Wrench className="h-4 w-4" />
            </div>
            <div className="leading-tight">
              <span className="font-display text-[15px] font-extrabold tracking-tight text-white">
                LeadRescue
              </span>
              <span className="block text-[11px] font-medium text-sidebar-muted">
                Plumbing Inbox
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
                  className={`group flex h-10 items-center justify-between rounded-xl px-3 text-sm font-medium transition-all ${
                    active
                      ? "bg-white/[0.12] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                      : "text-sidebar-muted hover:bg-white/[0.06] hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? "text-emerald-400" : "text-sidebar-muted group-hover:text-white/90"
                      }`}
                    />
                    {item.label}
                  </span>
                  {item.showBadge && needsResponseCount > 0 && (
                    <span className="rounded-full bg-copper px-2 py-0.5 text-[11px] font-bold tabular-nums text-white">
                      {needsResponseCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="border-t border-white/[0.08] p-4">
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.04] p-3.5 text-xs text-sidebar-muted">
              <div className="flex items-center gap-1.5 font-semibold text-white/95">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                Consent Gate Active
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-sidebar-muted">
                Texts send only with recorded permission and stop immediately on opt-out.
              </p>
            </div>
          </div>
        </aside>

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Frosted Top Bar */}
          <header className="sticky top-0 z-30 flex min-h-[64px] items-center justify-between gap-2 border-b border-border/80 bg-card/85 px-4 py-2 backdrop-blur-xl sm:gap-4 sm:px-6">
            <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                aria-label="Open navigation menu"
                onClick={() => setMobileMenuOpen(true)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-foreground shadow-[0_1px_2px_rgba(17,22,29,0.04)] hover:bg-accent lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0 flex-1">
                <div className="flex flex-col items-start gap-0.5 sm:flex-row sm:items-center sm:gap-2">
                  <span className="block max-w-full truncate font-display text-[15px] font-bold leading-tight text-foreground sm:text-base">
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
                <p className="hidden truncate text-xs text-muted-foreground sm:block">
                  Signed in as <strong className="font-medium text-foreground">{userFullName}</strong> ({userRole})
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <Button
                type="button"
                variant={largeText ? "secondary" : "ghost"}
                size="sm"
                onClick={toggleLargeText}
                aria-pressed={largeText}
                title="Switch between Standard and Larger Text size"
                className="hidden h-9 px-2.5 text-xs sm:inline-flex"
              >
                <Type className="h-4 w-4" />
                <span>{largeText ? "Larger Text: On" : "Larger Text"}</span>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setHelpOpen(true)}
                aria-label="Open quick help guide"
                className="hidden h-9 px-2.5 text-xs sm:inline-flex"
              >
                <HelpCircle className="h-4 w-4" />
                <span>Help</span>
              </Button>
              <NotificationsBell />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleSignOut}
                aria-label="Sign out"
                className="h-9 w-9 shrink-0 px-0 sm:w-auto sm:px-3"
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
                className="fixed inset-0 bg-stone-950/60 backdrop-blur-[1px]"
                onClick={() => setMobileMenuOpen(false)}
              />
              <div className="relative flex w-72 max-w-[85vw] flex-col bg-sidebar text-sidebar-foreground shadow-2xl">
                <div className="flex h-16 items-center justify-between border-b border-white/[0.08] px-4">
                  <span className="font-display text-base font-bold text-white">LeadRescue</span>
                  <button
                    type="button"
                    aria-label="Close navigation menu"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex h-9 w-9 items-center justify-center rounded-md text-sidebar-muted hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <nav className="flex-1 space-y-0.5 p-3">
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
                        className={`flex h-11 items-center justify-between rounded-md px-3 text-sm font-medium ${
                          active
                            ? "bg-white/[0.12] text-white"
                            : "text-sidebar-muted hover:bg-white/[0.06] hover:text-white"
                        }`}
                      >
                        <span className="flex items-center gap-3">
                          <Icon className="h-4 w-4" />
                          {item.label}
                        </span>
                        {item.showBadge && needsResponseCount > 0 && (
                          <span className="rounded-md bg-amber-400 px-1.5 py-0.5 text-xs font-semibold tabular-nums text-stone-950">
                            {needsResponseCount}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </nav>
                <div className="space-y-1.5 border-t border-white/[0.08] p-3">
                  <button
                    type="button"
                    onClick={toggleLargeText}
                    aria-pressed={largeText}
                    className="flex h-11 w-full items-center justify-between rounded-md bg-white/[0.06] px-3 text-sm font-medium text-white hover:bg-white/[0.1]"
                  >
                    <span className="flex items-center gap-2.5">
                      <Type className="h-4 w-4 text-emerald-400" />
                      Larger Text
                    </span>
                    <span className="text-xs text-sidebar-muted">
                      {largeText ? "ON" : "OFF"}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setHelpOpen(true);
                    }}
                    className="flex h-11 w-full items-center gap-2.5 rounded-md bg-white/[0.06] px-3 text-sm font-medium text-white hover:bg-white/[0.1]"
                  >
                    <HelpCircle className="h-4 w-4 text-emerald-400" />
                    Quick Help Guide
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Page Content */}
          <main className="mx-auto w-full max-w-6xl flex-1 p-4 pb-24 sm:p-6 sm:pb-24 lg:p-7 lg:pb-10">
            {children}
          </main>
        </div>
      </div>

      {/* Frosted Native-Style Mobile Bottom Navigation Dock */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border/80 bg-card/90 px-1.5 py-1.5 shadow-[0_-4px_20px_rgba(17,22,29,0.08)] backdrop-blur-xl lg:hidden"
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
              className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[11px] font-semibold transition-all ${
                active
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <span className="relative">
                <Icon className="h-5 w-5" />
                {item.showBadge && needsResponseCount > 0 && (
                  <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-copper px-1 text-[10px] font-bold tabular-nums text-white shadow-sm">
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
      <QuickHelpModal
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        businessMode={businessMode}
      />
    </div>
  );
}
