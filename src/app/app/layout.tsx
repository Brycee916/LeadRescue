import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { getOptionalSession } from "@/modules/auth/session";
import { withUserRls } from "@/modules/db/pglite";

export const dynamic = "force-dynamic";

export default async function AuthenticatedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getOptionalSession();
  if (!session) {
    redirect("/login");
  }

  const needsResponseCount = await withUserRls(session.userId, async (tx) => {
    const res = await tx.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count
       FROM public.leads l
       WHERE l.business_id = $1 AND l.status = 'new';`,
      [session.businessId]
    );
    return Number.parseInt(res.rows[0]?.count ?? "0", 10);
  });

  return (
    <AppShell
      businessName={session.business.name}
      businessMode={session.business.mode}
      userFullName={session.fullName}
      userEmail={session.email}
      userRole={session.role}
      needsResponseCount={needsResponseCount}
    >
      {children}
    </AppShell>
  );
}
