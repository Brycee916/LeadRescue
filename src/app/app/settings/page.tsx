import { SettingsWorkspace } from "@/components/domain/settings-workspace";
import { requireSession } from "@/modules/auth/session";
import { getBusinessSettingsBundle } from "@/modules/businesses/service";

export default async function SettingsPage() {
  const session = await requireSession();
  const bundle = await getBusinessSettingsBundle(session.userId, session.businessId);

  return (
    <SettingsWorkspace
      business={bundle.business}
      phoneSettings={bundle.phoneSettings}
      hours={bundle.hours}
      members={bundle.members}
      suppressedContactsCount={bundle.suppressedContactsCount}
      runtimeSafety={bundle.runtimeSafety}
      healthState={bundle.healthState}
      viewerRole={session.role}
    />
  );
}
