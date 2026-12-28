import { describe, expect, it } from "vitest";
import { createIsolatedTestPg, withServiceRole, withUserRls } from "@/modules/db/pglite";
import { DEMO_IDS } from "@/modules/db/seed";
import {
  acceptTeamInvitation,
  createTeamInvitation,
  lookupInvitationByToken,
  removeTeamMember,
  revokeTeamInvitation,
  updateTeamMemberRole,
} from "@/modules/team/service";
import {
  getNotificationsForUser,
  markNotificationsRead,
} from "@/modules/notifications/service";
import {
  cancelBusinessDeletionRequest,
  permanentlyDeleteBusinessWorkspace,
  requestBusinessDeletion,
} from "@/modules/businesses/service";

describe("Team invitations, notifications & full workspace deletion lifecycle", () => {
  it("handles invite -> lookup -> accept -> role change -> remove -> revoke and blocks last-owner removal", async () => {
    const pg = await createIsolatedTestPg({ seedDemo: true });

    // 1. Owner creates invitation for a new office helper
    const { invitation, rawToken } = await createTeamInvitation(
      {
        actorUserId: DEMO_IDS.ownerUserId,
        businessId: DEMO_IDS.businessId,
        email: "linda@harborplumbing.example",
        invitedName: "Linda Moore",
        role: "member",
      },
      pg
    );
    expect(invitation.email).toBe("linda@harborplumbing.example");

    // 2. Public lookup validates token hash safely
    const lookup = await lookupInvitationByToken(rawToken, pg);
    expect(lookup?.valid).toBe(true);
    expect(lookup?.business_name).toContain("Harbor Plumbing");

    // 3. Invited user accepts and joins the business
    const accepted = await acceptTeamInvitation(
      {
        rawToken,
        fullName: "Linda Moore",
        password: "HelperPassword2026!",
      },
      pg
    );
    expect(accepted.businessId).toBe(DEMO_IDS.businessId);
    expect(accepted.role).toBe("member");

    // Reusing the same token must fail
    await expect(
      acceptTeamInvitation(
        {
          rawToken,
          fullName: "Attacker Replay",
          password: "BadPassword2026!",
        },
        pg
      )
    ).rejects.toThrow(/invalid, expired, or has already been used/i);

    // 4. Owner upgrades Linda to admin and then removes her
    const lindaMembership = await withUserRls(
      DEMO_IDS.ownerUserId,
      async (tx) => {
        const r = await tx.query<{ id: string }>(
          `SELECT id FROM public.business_memberships WHERE business_id = $1 AND user_id = $2;`,
          [DEMO_IDS.businessId, accepted.userId]
        );
        return r.rows[0]!.id;
      },
      pg
    );
    const updatedRole = await updateTeamMemberRole(
      {
        actorUserId: DEMO_IDS.ownerUserId,
        businessId: DEMO_IDS.businessId,
        membershipId: lindaMembership,
        nextRole: "admin",
      },
      pg
    );
    expect(updatedRole.role).toBe("admin");

    await removeTeamMember(
      {
        actorUserId: DEMO_IDS.ownerUserId,
        businessId: DEMO_IDS.businessId,
        membershipId: lindaMembership,
      },
      pg
    );

    // 5. Last owner cannot be removed or demoted
    const ownerMembership = await withUserRls(
      DEMO_IDS.ownerUserId,
      async (tx) => {
        const r = await tx.query<{ id: string }>(
          `SELECT id FROM public.business_memberships WHERE business_id = $1 AND user_id = $2;`,
          [DEMO_IDS.businessId, DEMO_IDS.ownerUserId]
        );
        return r.rows[0]!.id;
      },
      pg
    );
    await expect(
      removeTeamMember(
        {
          actorUserId: DEMO_IDS.ownerUserId,
          businessId: DEMO_IDS.businessId,
          membershipId: ownerMembership,
        },
        pg
      )
    ).rejects.toThrow(/last owner/i);

    // 6. Revoke a pending invite
    const pending = await createTeamInvitation(
      {
        actorUserId: DEMO_IDS.ownerUserId,
        businessId: DEMO_IDS.businessId,
        email: "temp@harborplumbing.example",
        role: "member",
      },
      pg
    );
    await revokeTeamInvitation(
      {
        actorUserId: DEMO_IDS.ownerUserId,
        businessId: DEMO_IDS.businessId,
        invitationId: pending.invitation.id,
      },
      pg
    );
    const revokedLookup = await lookupInvitationByToken(pending.rawToken, pg);
    expect(revokedLookup?.valid).toBe(false);

    // 7. Member role cannot create invitations (RLS + role check)
    await expect(
      createTeamInvitation(
        {
          actorUserId: DEMO_IDS.coordinatorUserId,
          businessId: DEMO_IDS.businessId,
          email: "sneaky@attacker.example",
          role: "admin",
        },
        pg
      )
    ).rejects.toThrow(/row-level security/i);

    await pg.close();
  });

  it("tracks unread notifications and executes deletion request, cancel, and owner permanent purge", async () => {
    const pg = await createIsolatedTestPg({ seedDemo: true });

    const before = await getNotificationsForUser(
      DEMO_IDS.ownerUserId,
      DEMO_IDS.businessId,
      pg
    );
    expect(before.unreadCount).toBeGreaterThan(0);

    await markNotificationsRead(DEMO_IDS.ownerUserId, DEMO_IDS.businessId, pg);
    const after = await getNotificationsForUser(
      DEMO_IDS.ownerUserId,
      DEMO_IDS.businessId,
      pg
    );
    expect(after.unreadCount).toBe(0);

    // Request and cancel deletion
    const reqBiz = await requestBusinessDeletion(
      DEMO_IDS.ownerUserId,
      DEMO_IDS.businessId,
      pg
    );
    expect(reqBiz.deletion_requested_at).toBeTruthy();

    const canceled = await cancelBusinessDeletionRequest(
      DEMO_IDS.ownerUserId,
      DEMO_IDS.businessId,
      pg
    );
    expect(canceled.deletion_requested_at).toBeNull();

    // Non-owner cannot permanently purge workspace
    await expect(
      permanentlyDeleteBusinessWorkspace(
        DEMO_IDS.coordinatorUserId,
        DEMO_IDS.businessId,
        pg
      )
    ).rejects.toThrow(/Only a business owner/i);

    // Owner permanently purges workspace and cascades tenant records
    const purged = await permanentlyDeleteBusinessWorkspace(
      DEMO_IDS.ownerUserId,
      DEMO_IDS.businessId,
      pg
    );
    expect(purged.deleted).toBe(true);

    const remainingLeads = await withServiceRole(async (tx) => {
      const r = await tx.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM public.leads WHERE business_id = $1;`,
        [DEMO_IDS.businessId]
      );
      return Number(r.rows[0]?.count ?? "0");
    }, pg);
    expect(remainingLeads).toBe(0);

    await pg.close();
  });
});
