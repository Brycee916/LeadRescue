import { cookies } from "next/headers";
import crypto from "crypto";
import { AppError } from "@/lib/errors";
import { withServiceRole, withUserRls } from "@/modules/db/pglite";
import { DEMO_IDS, hashPasswordLocal, verifyPasswordLocal } from "@/modules/db/seed";
import { isSupabaseConfigured, createSupabaseServerClient } from "@/modules/db/supabase";
import type { BusinessRecord, MembershipRole } from "@/types/domain";

export const SESSION_COOKIE_NAME = "lr_session";

export interface SessionContext {
  userId: string;
  email: string;
  fullName: string;
  businessId: string;
  role: MembershipRole;
  business: BusinessRecord;
}

interface SignedTokenPayload {
  uid: string;
  bid?: string;
  exp: number;
}

declare global {
  var __leadRescueDevSessionSecret: string | undefined;
}

function requiresConfiguredSessionSecret(): boolean {
  return (
    process.env.REQUIRE_PROD_SECRETS === "true" ||
    process.env.LIVE_CALLS_ENABLED === "true" ||
    process.env.LIVE_SMS_ENABLED === "true" ||
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim())
  );
}

function getSigningSecret(): string {
  const dedicated = process.env.SESSION_SECRET?.trim();
  if (dedicated) {
    if (requiresConfiguredSessionSecret() && dedicated.length < 32) {
      throw new Error(
        "SESSION_SECRET must be at least 32 characters in live/hosted deployments."
      );
    }
    return dedicated;
  }

  const encSecret = process.env.PHONE_ENCRYPTION_SECRET?.trim();
  if (encSecret) {
    if (requiresConfiguredSessionSecret() && encSecret.length < 32) {
      throw new Error(
        "PHONE_ENCRYPTION_SECRET must be at least 32 characters in live/hosted deployments."
      );
    }
    // Domain-separate session HMAC key from encryption key
    return crypto
      .createHash("sha256")
      .update(`lr-session-hmac-v1:${encSecret}`)
      .digest("hex");
  }

  if (requiresConfiguredSessionSecret()) {
    throw new Error(
      "SESSION_SECRET or PHONE_ENCRYPTION_SECRET (32+ chars) is required in live/hosted deployments."
    );
  }

  if (!globalThis.__leadRescueDevSessionSecret) {
    globalThis.__leadRescueDevSessionSecret = crypto.randomBytes(32).toString("hex");
  }
  return globalThis.__leadRescueDevSessionSecret;
}

export function signSessionToken(payload: SignedTokenPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SignedTokenPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  const expectedSig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(parts[0])
    .digest("base64url");

  const sigBuf = Buffer.from(parts[1]);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(parts[0], "base64url").toString("utf8")
    ) as SignedTokenPayload;
    if (!parsed.uid || typeof parsed.exp !== "number" || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function setLocalSessionCookie(userId: string, businessId?: string) {
  const cookieStore = await cookies();
  const token = signSessionToken({
    uid: userId,
    bid: businessId,
    exp: Date.now() + 7 * 24 * 3600 * 1000,
  });
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 7 * 24 * 3600,
  });
}

export async function clearLocalSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

/**
 * Resolves the active authenticated user and tenant membership (or null if signed out).
 * Enforces RLS when querying the user's profile, membership, and business.
 */
export async function getOptionalSession(): Promise<SessionContext | null> {
  let userId: string | null = null;
  let preferredBusinessId: string | undefined;

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      const { data } = await supabase.auth.getUser();
      if (data.user) {
        userId = data.user.id;
      }
    } catch {
      // Fall through to local cookie check
    }
  }

  if (!userId) {
    const cookieStore = await cookies();
    const rawCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    const verified = verifySessionToken(rawCookie);
    if (!verified) return null;
    userId = verified.uid;
    preferredBusinessId = verified.bid;
  }

  return resolveUserMembershipSession(userId, preferredBusinessId);
}

export async function resolveUserMembershipSession(
  userId: string,
  preferredBusinessId?: string
): Promise<SessionContext | null> {
  return withUserRls(userId, async (tx) => {
    const profileRes = await tx.query<{ id: string; full_name: string | null; email: string | null }>(
      `SELECT id, full_name, email FROM public.profiles WHERE id = $1 LIMIT 1;`,
      [userId]
    );
    const profile = profileRes.rows[0];
    if (!profile) return null;

    const membershipRes = await tx.query<{
      business_id: string;
      role: MembershipRole;
    }>(
      preferredBusinessId
        ? `SELECT business_id, role FROM public.business_memberships WHERE user_id = $1 AND business_id = $2 LIMIT 1;`
        : `SELECT business_id, role FROM public.business_memberships WHERE user_id = $1 ORDER BY created_at ASC LIMIT 1;`,
      preferredBusinessId ? [userId, preferredBusinessId] : [userId]
    );

    const membership = membershipRes.rows[0];
    if (!membership) return null;

    const bizRes = await tx.query<BusinessRecord>(
      `SELECT * FROM public.businesses WHERE id = $1 LIMIT 1;`,
      [membership.business_id]
    );
    const business = bizRes.rows[0];
    if (!business) return null;

    return {
      userId: profile.id,
      email: profile.email ?? "",
      fullName: profile.full_name ?? profile.email ?? "Team Member",
      businessId: business.id,
      role: membership.role,
      business,
    };
  });
}

export async function requireSession(): Promise<SessionContext> {
  const session = await getOptionalSession();
  if (!session) {
    throw new AppError("Authentication required. Please sign in.", 401, "UNAUTHORIZED");
  }
  return session;
}

export async function requireAdminSession(): Promise<SessionContext> {
  const session = await requireSession();
  if (session.role !== "owner" && session.role !== "admin") {
    throw new AppError(
      "Only business owners or administrators can modify business and integration settings.",
      403,
      "FORBIDDEN_ROLE"
    );
  }
  return session;
}

export async function authenticateLocalUser(emailInput: string, passwordInput: string) {
  const email = emailInput.trim().toLowerCase();

  return withServiceRole(async (tx) => {
    const res = await tx.query<{ id: string; email: string; encrypted_password: string }>(
      `SELECT id, email, encrypted_password FROM auth.users WHERE LOWER(email) = $1 LIMIT 1;`,
      [email]
    );
    const user = res.rows[0];
    if (!user || !verifyPasswordLocal(passwordInput, user.encrypted_password)) {
      throw new AppError("Invalid email or password.", 401, "INVALID_CREDENTIALS");
    }

    const mem = await tx.query<{ business_id: string }>(
      `SELECT business_id FROM public.business_memberships WHERE user_id = $1 ORDER BY created_at ASC LIMIT 1;`,
      [user.id]
    );

    return {
      userId: user.id,
      businessId: mem.rows[0]?.business_id,
    };
  });
}

export async function registerLocalOwnerAndBusiness(input: {
  fullName: string;
  email: string;
  password: string;
  businessName: string;
  timezone: string;
  serviceArea?: string;
}) {
  const email = input.email.trim().toLowerCase();
  const passHash = hashPasswordLocal(input.password);

  return withServiceRole(async (tx) => {
    const existing = await tx.query<{ id: string }>(
      `SELECT id FROM auth.users WHERE LOWER(email) = $1 LIMIT 1;`,
      [email]
    );
    if (existing.rows[0]) {
      throw new AppError("An account with this email already exists.", 409, "EMAIL_TAKEN");
    }

    const userRes = await tx.query<{ id: string }>(
      `INSERT INTO auth.users (email, encrypted_password) VALUES ($1, $2) RETURNING id;`,
      [email, passHash]
    );
    const userId = userRes.rows[0]!.id;

    await tx.query(
      `INSERT INTO public.profiles (id, full_name, email) VALUES ($1, $2, $3);`,
      [userId, input.fullName.trim(), email]
    );

    const bizRes = await tx.query<{ id: string }>(
      `INSERT INTO public.businesses (
        name, category, timezone, service_area, owner_email, mode, display_name
      ) VALUES ($1, 'plumbing', $2, $3, $4, 'demo', $1)
      RETURNING id;`,
      [
        input.businessName.trim(),
        input.timezone || "America/Los_Angeles",
        input.serviceArea?.trim() || null,
        email,
      ]
    );
    const businessId = bizRes.rows[0]!.id;

    await tx.query(
      `INSERT INTO public.business_memberships (business_id, user_id, role)
       VALUES ($1, $2, 'owner');`,
      [businessId, userId]
    );

    // Assign a collision-safe unique mock tracking number for demo testing
    let mockTrackingNumber: string | null = null;
    for (let attempt = 0; attempt < 15; attempt++) {
      const candidate = `+1503555${String(crypto.randomInt(1000, 9999))}`;
      const taken = await tx.query<{ id: string }>(
        `SELECT id FROM public.business_phone_settings WHERE tracking_phone_number = $1 LIMIT 1;`,
        [candidate]
      );
      if (taken.rows.length === 0) {
        mockTrackingNumber = candidate;
        break;
      }
    }
    await tx.query(
      `INSERT INTO public.business_phone_settings (
        business_id, provider, tracking_phone_number, ring_timeout_seconds, sms_mode, sms_enabled
      ) VALUES ($1, 'mock', $2, 20, 'test', false);`,
      [businessId, mockTrackingNumber]
    );

    for (let day = 0; day <= 6; day++) {
      const isSunday = day === 0;
      await tx.query(
        `INSERT INTO public.business_hours (business_id, weekday, opens_at, closes_at, is_closed)
         VALUES ($1, $2, $3, $4, $5);`,
        [businessId, day, isSunday ? null : "08:00", isSunday ? null : "17:00", isSunday]
      );
    }

    return { userId, businessId };
  });
}

export async function changeLocalUserPassword(input: {
  userId: string;
  businessId: string;
  currentPassword: string;
  newPassword: string;
}) {
  return withServiceRole(async (tx) => {
    const res = await tx.query<{ id: string; email: string; encrypted_password: string }>(
      `SELECT id, email, encrypted_password FROM auth.users WHERE id = $1 LIMIT 1;`,
      [input.userId]
    );
    const user = res.rows[0];
    if (!user) {
      throw new AppError("Account not found.", 404, "ACCOUNT_NOT_FOUND");
    }

    if (
      user.id === DEMO_IDS.ownerUserId ||
      user.id === DEMO_IDS.coordinatorUserId
    ) {
      throw new AppError(
        "Built-in Practice Mode demo accounts use fixed sandbox credentials. Create your own workspace to manage a custom password.",
        403,
        "DEMO_PASSWORD_LOCKED"
      );
    }

    if (!verifyPasswordLocal(input.currentPassword, user.encrypted_password)) {
      throw new AppError("Current password is incorrect.", 401, "INVALID_CURRENT_PASSWORD");
    }

    if (input.currentPassword === input.newPassword) {
      throw new AppError(
        "New password must be different from your current password.",
        400,
        "PASSWORD_UNCHANGED"
      );
    }

    const newHash = hashPasswordLocal(input.newPassword);
    await tx.query(`UPDATE auth.users SET encrypted_password = $1 WHERE id = $2;`, [
      newHash,
      user.id,
    ]);

    await tx.query(
      `INSERT INTO public.activity_events (business_id, actor_user_id, entity_type, entity_id, event_type, summary)
       VALUES ($1, $2, 'user', $2, 'auth.password_changed', 'User updated their account password.');`,
      [input.businessId, user.id]
    );

    return { updated: true };
  });
}

export function getDemoAccountIds() {
  return DEMO_IDS;
}
