import type { PGlite } from "@electric-sql/pglite";
import crypto from "crypto";
import { AppError } from "@/lib/errors";
import { withServiceRole, withUserRls } from "@/modules/db/pglite";
import { hashPasswordLocal } from "@/modules/db/seed";
import type { MembershipRole } from "@/types/domain";

function hashInviteToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export interface TeamInvitationSummary {
  id: string;
  business_id: string;
  email: string;
  invited_name: string | null;
  role: "admin" | "member";
  accepted_at: string | null;
  revoked_at: string | null;
  expires_at: string;
  created_at: string;
}

export async function listTeamInvitations(
  userId: string,
  businessId: string,
  pgOverride?: PGlite
): Promise<TeamInvitationSummary[]> {
  return withUserRls(
    userId,
    async (tx) => {
      const res = await tx.query<TeamInvitationSummary>(
        `SELECT id, business_id, email, invited_name, role, accepted_at, revoked_at, expires_at, created_at
         FROM public.team_invitations
         WHERE business_id = $1
         ORDER BY created_at DESC
         LIMIT 50;`,
        [businessId]
      );
      return res.rows;
    },
    pgOverride
  );
}

export async function createTeamInvitation(
  params: {
    actorUserId: string;
    businessId: string;
    email: string;
    invitedName?: string;
    role: "admin" | "member";
  },
  pgOverride?: PGlite
) {
  const email = params.email.trim().toLowerCase();
  const rawToken = crypto.randomBytes(24).toString("base64url");
  const tokenHash = hashInviteToken(rawToken);
  const expiresAt = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString();

  const invitation = await withUserRls(
    params.actorUserId,
    async (tx) => {
      const existingMember = await tx.query<{ id: string }>(
        `SELECT bm.id
         FROM public.business_memberships bm
         JOIN public.profiles p ON p.id = bm.user_id
         WHERE bm.business_id = $1 AND LOWER(p.email) = $2
         LIMIT 1;`,
        [params.businessId, email]
      );
      if (existingMember.rows[0]) {
        throw new AppError(
          "This person is already a member of your workspace.",
          409,
          "ALREADY_MEMBER"
        );
      }

      // Revoke any previous pending invite for the same email in this business
      await tx.query(
        `UPDATE public.team_invitations
         SET revoked_at = now()
         WHERE business_id = $1 AND LOWER(email) = $2 AND accepted_at IS NULL AND revoked_at IS NULL;`,
        [params.businessId, email]
      );

      const ins = await tx.query<TeamInvitationSummary>(
        `INSERT INTO public.team_invitations (
           business_id, email, invited_name, role, token_hash, invited_by_user_id, expires_at
         ) VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id, business_id, email, invited_name, role, accepted_at, revoked_at, expires_at, created_at;`,
        [
          params.businessId,
          email,
          params.invitedName?.trim() || null,
          params.role,
          tokenHash,
          params.actorUserId,
          expiresAt,
        ]
      );

      await tx.query(
        `INSERT INTO public.activity_events (business_id, actor_user_id, entity_type, entity_id, event_type, summary)
         VALUES ($1, $2, 'team', $3, 'team.invite_created', $4);`,
        [
          params.businessId,
          params.actorUserId,
          ins.rows[0]!.id,
          `Created ${params.role} invitation for ${params.invitedName?.trim() || email}.`,
        ]
      );

      return ins.rows[0]!;
    },
    pgOverride
  );

  return {
    invitation,
    rawToken,
  };
}

export async function revokeTeamInvitation(
  params: {
    actorUserId: string;
    businessId: string;
    invitationId: string;
  },
  pgOverride?: PGlite
) {
  return withUserRls(
    params.actorUserId,
    async (tx) => {
      const res = await tx.query<{ id: string }>(
        `UPDATE public.team_invitations
         SET revoked_at = now()
         WHERE id = $1 AND business_id = $2 AND accepted_at IS NULL
         RETURNING id;`,
        [params.invitationId, params.businessId]
      );
      if (!res.rows[0]) {
        throw new AppError("Invitation not found or already accepted.", 404, "NOT_FOUND");
      }
      return { revoked: true };
    },
    pgOverride
  );
}

export async function lookupInvitationByToken(rawToken: string, pgOverride?: PGlite) {
  const tokenHash = hashInviteToken(rawToken.trim());
  return withServiceRole(async (tx) => {
    const res = await tx.query<{
      id: string;
      business_id: string;
      business_name: string;
      email: string;
      invited_name: string | null;
      role: "admin" | "member";
      accepted_at: string | null;
      revoked_at: string | null;
      expires_at: string;
    }>(
      `SELECT
         ti.id, ti.business_id, b.name AS business_name, ti.email, ti.invited_name,
         ti.role, ti.accepted_at, ti.revoked_at, ti.expires_at
       FROM public.team_invitations ti
       JOIN public.businesses b ON b.id = ti.business_id
       WHERE ti.token_hash = $1
       LIMIT 1;`,
      [tokenHash]
    );
    const inv = res.rows[0];
    if (!inv) return null;
    if (inv.accepted_at || inv.revoked_at || new Date(inv.expires_at).getTime() < Date.now()) {
      return { ...inv, valid: false as const };
    }
    return { ...inv, valid: true as const };
  }, pgOverride);
}

export async function acceptTeamInvitation(
  params: {
    rawToken: string;
    fullName: string;
    password: string;
  },
  pgOverride?: PGlite
) {
  const tokenHash = hashInviteToken(params.rawToken.trim());
  const passHash = hashPasswordLocal(params.password);

  return withServiceRole(async (tx) => {
    const res = await tx.query<{
      id: string;
      business_id: string;
      email: string;
      role: "admin" | "member";
      accepted_at: string | null;
      revoked_at: string | null;
      expires_at: string;
    }>(
      `SELECT id, business_id, email, role, accepted_at, revoked_at, expires_at
       FROM public.team_invitations
       WHERE token_hash = $1
       LIMIT 1;`,
      [tokenHash]
    );
    const inv = res.rows[0];
    if (!inv || inv.accepted_at || inv.revoked_at || new Date(inv.expires_at).getTime() < Date.now()) {
      throw new AppError(
        "This invitation link is invalid, expired, or has already been used.",
        400,
        "INVALID_INVITATION"
      );
    }

    const email = inv.email.toLowerCase();
    const existingUser = await tx.query<{ id: string }>(
      `SELECT id FROM auth.users WHERE LOWER(email) = $1 LIMIT 1;`,
      [email]
    );

    let userId: string;
    if (existingUser.rows[0]) {
      userId = existingUser.rows[0].id;
    } else {
      const created = await tx.query<{ id: string }>(
        `INSERT INTO auth.users (email, encrypted_password) VALUES ($1, $2) RETURNING id;`,
        [email, passHash]
      );
      userId = created.rows[0]!.id;
      await tx.query(
        `INSERT INTO public.profiles (id, full_name, email) VALUES ($1, $2, $3);`,
        [userId, params.fullName.trim(), email]
      );
    }

    await tx.query(
      `INSERT INTO public.business_memberships (business_id, user_id, role)
       VALUES ($1, $2, $3)
       ON CONFLICT (business_id, user_id) DO NOTHING;`,
      [inv.business_id, userId, inv.role]
    );

    await tx.query(
      `UPDATE public.team_invitations SET accepted_at = now() WHERE id = $1;`,
      [inv.id]
    );

    await tx.query(
      `INSERT INTO public.activity_events (business_id, actor_user_id, entity_type, entity_id, event_type, summary)
       VALUES ($1, $2, 'team', $3, 'team.invite_accepted', $4);`,
      [
        inv.business_id,
        userId,
        inv.id,
        `${params.fullName.trim()} joined the team as ${inv.role}.`,
      ]
    );

    return { userId, businessId: inv.business_id, role: inv.role };
  }, pgOverride);
}

export async function updateTeamMemberRole(
  params: {
    actorUserId: string;
    businessId: string;
    membershipId: string;
    nextRole: MembershipRole;
  },
  pgOverride?: PGlite
) {
  return withUserRls(
    params.actorUserId,
    async (tx) => {
      const targetRes = await tx.query<{ id: string; user_id: string; role: MembershipRole }>(
        `SELECT id, user_id, role FROM public.business_memberships
         WHERE id = $1 AND business_id = $2 LIMIT 1;`,
        [params.membershipId, params.businessId]
      );
      const target = targetRes.rows[0];
      if (!target) {
        throw new AppError("Team member not found.", 404, "NOT_FOUND");
      }

      if (target.role === "owner" && params.nextRole !== "owner") {
        const ownersCount = await tx.query<{ count: string }>(
          `SELECT COUNT(*)::text AS count FROM public.business_memberships
           WHERE business_id = $1 AND role = 'owner';`,
          [params.businessId]
        );
        if (Number(ownersCount.rows[0]?.count ?? "0") <= 1) {
          throw new AppError(
            "Cannot demote the last owner of a business workspace.",
            400,
            "LAST_OWNER"
          );
        }
      }

      const updated = await tx.query<{ id: string; role: MembershipRole }>(
        `UPDATE public.business_memberships SET role = $1
         WHERE id = $2 AND business_id = $3
         RETURNING id, role;`,
        [params.nextRole, params.membershipId, params.businessId]
      );
      return updated.rows[0]!;
    },
    pgOverride
  );
}

export async function removeTeamMember(
  params: {
    actorUserId: string;
    businessId: string;
    membershipId: string;
  },
  pgOverride?: PGlite
) {
  return withUserRls(
    params.actorUserId,
    async (tx) => {
      const targetRes = await tx.query<{ id: string; user_id: string; role: MembershipRole }>(
        `SELECT id, user_id, role FROM public.business_memberships
         WHERE id = $1 AND business_id = $2 LIMIT 1;`,
        [params.membershipId, params.businessId]
      );
      const target = targetRes.rows[0];
      if (!target) {
        throw new AppError("Team member not found.", 404, "NOT_FOUND");
      }

      if (target.role === "owner") {
        const ownersCount = await tx.query<{ count: string }>(
          `SELECT COUNT(*)::text AS count FROM public.business_memberships
           WHERE business_id = $1 AND role = 'owner';`,
          [params.businessId]
        );
        if (Number(ownersCount.rows[0]?.count ?? "0") <= 1) {
          throw new AppError(
            "Cannot remove the last owner of a business workspace.",
            400,
            "LAST_OWNER"
          );
        }
      }

      await tx.query(
        `DELETE FROM public.business_memberships WHERE id = $1 AND business_id = $2;`,
        [params.membershipId, params.businessId]
      );
      return { removed: true };
    },
    pgOverride
  );
}
