"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { FlaskConical, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export function LaunchDemoButton({
  persona = "owner",
  label = "Try the live demo",
  variant = "default",
  size = "lg",
}: {
  persona?: "owner" | "member";
  label?: string;
  variant?: "default" | "outline" | "secondary";
  size?: "default" | "sm" | "lg";
}) {
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);

  async function handleClick() {
    setLoading(true);
    try {
      const res = await fetch("/api/auth/demo-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ persona }),
      });
      if (res.ok) {
        router.push("/app");
        router.refresh();
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      disabled={loading}
      onClick={handleClick}
    >
      <FlaskConical className="h-4 w-4" />
      {loading ? "Loading demo workspace..." : label}
      <ArrowRight className="h-4 w-4" />
    </Button>
  );
}
