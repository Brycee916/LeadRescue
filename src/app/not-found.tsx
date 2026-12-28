import Link from "next/link";
import { Wrench, ArrowLeft, Inbox } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <Wrench className="h-7 w-7" />
      </div>
      <p className="mt-5 text-sm font-semibold uppercase tracking-wide text-primary">
        404 · Page Not Found
      </p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
        We couldn&apos;t find that page or lead
      </h1>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">
        The link may have expired, the lead may belong to another business workspace, or the
        address was mistyped.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Button asChild>
          <Link href="/app/leads">
            <Inbox className="h-4 w-4" />
            Go to Leads Inbox
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/">
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Link>
        </Button>
      </div>
    </div>
  );
}
