"use client";

import * as React from "react";
import Link from "next/link";
import { Bell, CheckCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatRelativeTime } from "@/lib/utils";
import type { NotificationItem } from "@/modules/notifications/service";

export function NotificationsBell() {
  const [open, setOpen] = React.useState(false);
  const [items, setItems] = React.useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = React.useState(0);
  const [loading, setLoading] = React.useState(false);
  const [browserAlerts, setBrowserAlerts] = React.useState(false);
  const panelRef = React.useRef<HTMLDivElement>(null);

  const loadNotifications = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      if (json.ok && json.data) {
        setItems(json.data.items || []);
        setUnreadCount(json.data.unreadCount || 0);
      }
    } catch {
      // ignore transient network errors
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadNotifications();
    if (typeof window !== "undefined" && "Notification" in window) {
      setBrowserAlerts(Notification.permission === "granted");
    }
  }, [loadNotifications]);

  React.useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function handleMarkAllRead() {
    const res = await fetch("/api/notifications", { method: "POST" });
    if (res.ok) {
      setUnreadCount(0);
      setItems((prev) => prev.map((item) => ({ ...item, unread: false })));
    }
  }

  async function handleEnableBrowserAlerts() {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    const perm = await Notification.requestPermission();
    setBrowserAlerts(perm === "granted");
  }

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ""}`}
        aria-expanded={open}
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) void loadNotifications();
        }}
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-card text-foreground hover:bg-accent"
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-amber-500 px-1 text-xs font-bold text-slate-950 shadow-sm">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Recent alerts and notifications"
          className="absolute -right-12 top-12 z-50 w-[min(340px,calc(100vw-24px))] rounded-xl border-2 border-border bg-card shadow-xl sm:right-0 sm:w-[390px]"
        >
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <div>
              <h2 className="text-base font-bold text-foreground">Alerts &amp; Updates</h2>
              <p className="text-xs text-muted-foreground">
                {unreadCount > 0 ? `${unreadCount} new updates` : "You are all caught up"}
              </p>
            </div>
            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={handleMarkAllRead}
                  className="h-8 px-2.5 text-xs"
                >
                  <CheckCheck className="h-4 w-4" />
                  Mark read
                </Button>
              )}
              <button
                type="button"
                aria-label="Close alerts"
                onClick={() => setOpen(false)}
                className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="max-h-[340px] divide-y divide-border overflow-y-auto">
            {loading && items.length === 0 ? (
              <div className="p-5 text-center text-sm text-muted-foreground">
                Loading recent alerts...
              </div>
            ) : items.length === 0 ? (
              <div className="p-6 text-center text-sm text-muted-foreground">
                No alerts yet. Missed calls and customer replies will show up right here.
              </div>
            ) : (
              items.map((item) => (
                <Link
                  key={item.id}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={`block px-4 py-3 text-sm transition-colors hover:bg-accent ${
                    item.unread ? "bg-amber-50/70" : "bg-card"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p
                      className={`leading-snug ${
                        item.unread ? "font-semibold text-foreground" : "text-foreground/90"
                      }`}
                    >
                      {item.summary}
                    </p>
                    {item.unread && (
                      <span
                        className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-amber-500"
                        aria-label="Unread"
                      />
                    )}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {formatRelativeTime(item.createdAt)}
                  </p>
                </Link>
              ))
            )}
          </div>

          {typeof window !== "undefined" && "Notification" in window && (
            <div className="flex items-center justify-between border-t border-border bg-muted/40 px-4 py-2.5 text-xs">
              <span className="text-muted-foreground">
                {browserAlerts ? "Desktop alerts are ON" : "Want pop-up alerts on this computer?"}
              </span>
              {!browserAlerts && (
                <button
                  type="button"
                  onClick={handleEnableBrowserAlerts}
                  className="font-semibold text-primary hover:underline"
                >
                  Turn on
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
