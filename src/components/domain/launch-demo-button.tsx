"use client";

import * as React from "react";
import { FlaskConical, ArrowRight, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

export function LaunchDemoButton({
  persona = "owner",
  label = "Try the live demo",
  variant = "default",
  size = "lg",
  className,
}: {
  persona?: "owner" | "member";
  label?: string;
  variant?: "default" | "outline" | "secondary";
  size?: "default" | "sm" | "lg";
  className?: string;
}) {
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleClick() {
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/demo-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ persona }),
      });
      if (!res.ok) {
        let message = "Unable to open the demo right now. Please try again.";
        try {
          const json = (await res.json()) as { error?: { message?: string } };
          if (json.error?.message) {
            message = json.error.message;
          }
        } catch {
          // Non-JSON response (e.g. temporary proxy/rate limit)
          if (res.status === 429) {
            message = "Demo server is warming up. Please wait a few seconds and tap again.";
          }
        }
        setError(message);
        setLoading(false);
        return;
      }
      window.location.assign("/app");
    } catch {
      setError("Network error while opening demo. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className={className ? "w-full space-y-2" : "space-y-2"}>
      <Button
        type="button"
        variant={variant}
        size={size}
        disabled={loading}
        onClick={handleClick}
        className={className}
      >
        <FlaskConical className="h-4 w-4" />
        {loading ? "Loading demo workspace..." : label}
        <ArrowRight className="h-4 w-4" />
      </Button>
      {error && (
        <p
          role="alert"
          className="flex items-start gap-1.5 text-xs font-medium text-destructive"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
