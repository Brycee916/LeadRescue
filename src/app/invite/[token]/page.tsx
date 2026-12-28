import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AcceptInviteForm } from "@/components/domain/accept-invite-form";
import { lookupInvitationByToken } from "@/modules/team/service";

export const dynamic = "force-dynamic";

export default async function AcceptInvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const invite = await lookupInvitationByToken(token);

  if (!invite || !invite.valid) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md border-2 border-amber-300">
          <CardHeader>
            <div className="flex items-center gap-2 text-amber-800">
              <AlertTriangle className="h-6 w-6" />
              <CardTitle>Invitation Link Not Valid</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 text-[15px] text-muted-foreground">
            <p>
              This invite link has expired, was already used, or was canceled by your business
              owner. Please ask them to send you a fresh invite link from{" "}
              <strong>Settings &rarr; Team &amp; Account</strong>.
            </p>
            <Button asChild variant="outline" className="w-full">
              <Link href="/">Back to Home</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <AcceptInviteForm
      token={token}
      defaultName={invite.invited_name || ""}
      email={invite.email}
      businessName={invite.business_name}
      role={invite.role}
    />
  );
}
