import type { PGlite } from "@electric-sql/pglite";
import { decryptSensitiveValue, encryptSensitiveValue } from "@/lib/crypto";
import { getRuntimeSafetyConfig } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { normalizePhoneNumber } from "@/lib/phone";
import { withUserRls } from "@/modules/db/pglite";
import type {
  BusinessHourRecord,
  BusinessPhoneSettingsRecord,
  BusinessRecord,
  IntegrationHealthState,
} from "@/types/domain";

export function computeIntegrationHealthState(
  business: BusinessRecord,
  phoneSettings: BusinessPhoneSettingsRecord | null
): IntegrationHealthState {
  const runtime = getRuntimeSafetyConfig();

  if (business.mode === "demo" || phoneSettings?.provider === "mock") {
    return "Test mode";
  }

  if (!phoneSettings?.tracking_phone_number || !phoneSettings?.destination_phone_encrypted) {
    return "Not configured";
  }

  if (!runtime.hasTwilioEnv) {
    return "Attention required";
  }

  if (
    runtime.liveCallsEnabled &&
    runtime.liveSmsEnabled &&
    !runtime.globalSmsKillSwitch &&
    phoneSettings.sms_enabled
  ) {
    return "Live";
  }

  return "Ready for live";
}

export async function getBusinessSettingsBundle(
  userId: string,
  businessId: string,
  pgOverride?: PGlite
) {
  return withUserRls(
    userId,
    async (tx) => {
      const bizRes = await tx.query<BusinessRecord>(
        `SELECT * FROM public.businesses WHERE id = $1 LIMIT 1;`,
        [businessId]
      );
      const business = bizRes.rows[0];
      if (!business) {
        throw new AppError("Business not found.", 404, "BUSINESS_NOT_FOUND");
      }

      const phoneRes = await tx.query<BusinessPhoneSettingsRecord>(
        `SELECT * FROM public.business_phone_settings WHERE business_id = $1 LIMIT 1;`,
        [businessId]
      );
      const phoneSettings = phoneRes.rows[0] ?? null;

      const hoursRes = await tx.query<BusinessHourRecord>(
        `SELECT * FROM public.business_hours WHERE business_id = $1 ORDER BY weekday ASC;`,
        [businessId]
      );

      const membersRes = await tx.query<{
        id: string;
        user_id: string;
        role: string;
        full_name: string | null;
        email: string | null;
        created_at: string;
      }>(
        `SELECT bm.id, bm.user_id, bm.role, p.full_name, p.email, bm.created_at
         FROM public.business_memberships bm
         JOIN public.profiles p ON p.id = bm.user_id
         WHERE bm.business_id = $1
         ORDER BY bm.created_at ASC;`,
        [businessId]
      );

      const suppressedCountRes = await tx.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM public.contacts WHERE business_id = $1 AND is_suppressed = true;`,
        [businessId]
      );

      const invitationsRes = await tx.query<{
        id: string;
        business_id: string;
        email: string;
        invited_name: string | null;
        role: "admin" | "member";
        accepted_at: string | null;
        revoked_at: string | null;
        expires_at: string;
        created_at: string;
      }>(
        `SELECT id, business_id, email, invited_name, role, accepted_at, revoked_at, expires_at, created_at
         FROM public.team_invitations
         WHERE business_id = $1
         ORDER BY created_at DESC
         LIMIT 50;`,
        [businessId]
      );

      const runtimeSafety = getRuntimeSafetyConfig();
      const healthState = computeIntegrationHealthState(business, phoneSettings);

      const readinessChecks = [
        {
          id: "database",
          label: "Database & Privacy Protection",
          status: runtimeSafety.hasSupabaseEnv ? "ready" : "demo",
          detail: runtimeSafety.hasSupabaseEnv
            ? "Connected to hosted Supabase PostgreSQL with Row Level Security."
            : "Running on built-in local PostgreSQL (perfect for testing). Add Supabase details when ready.",
        },
        {
          id: "secrets",
          label: "Security & Encryption Keys",
          status:
            Boolean(process.env.PHONE_ENCRYPTION_SECRET?.trim()) &&
            (process.env.PHONE_ENCRYPTION_SECRET?.trim().length ?? 0) >= 32
              ? "ready"
              : "needs_setup",
          detail:
            (process.env.PHONE_ENCRYPTION_SECRET?.trim().length ?? 0) >= 32
              ? "Custom 32+ character encryption key configured."
              : "Using temporary local key. Set a permanent 32+ character secret before going live.",
        },
        {
          id: "forwarding",
          label: "Your Phone Number to Ring",
          status: phoneSettings?.destination_phone_encrypted ? "ready" : "needs_setup",
          detail: phoneSettings?.destination_phone_encrypted
            ? `Saved safely (ending in ${phoneSettings.destination_phone_last4}).`
            : "Enter the cell or office phone you want incoming calls forwarded to.",
        },
        {
          id: "twilio",
          label: "Phone & Text Service (Twilio)",
          status: runtimeSafety.hasTwilioEnv ? "ready" : "needs_setup",
          detail: runtimeSafety.hasTwilioEnv
            ? "Twilio credentials detected on the server."
            : "Not connected yet. Follow the step-by-step guide after creating your Twilio account.",
        },
        {
          id: "live_switch",
          label: "Safety Switch (Real Texts Off)",
          status:
            !runtimeSafety.globalSmsKillSwitch && runtimeSafety.liveSmsEnabled
              ? "ready"
              : "demo",
          detail:
            !runtimeSafety.globalSmsKillSwitch && runtimeSafety.liveSmsEnabled
              ? "Live texting is turned ON for approved contacts."
              : "Real texts are safely OFF right now so nobody gets texted by accident.",
        },
      ] as const;

      return {
        business,
        phoneSettings: phoneSettings
          ? {
              ...phoneSettings,
              // Never return raw ciphertext to browser clients
              destination_phone_encrypted: phoneSettings.destination_phone_encrypted
                ? "[encrypted]"
                : null,
            }
          : null,
        hours: hoursRes.rows,
        members: membersRes.rows,
        invitations: invitationsRes.rows,
        suppressedContactsCount: Number.parseInt(suppressedCountRes.rows[0]?.count ?? "0", 10),
        runtimeSafety,
        healthState,
        readinessChecks,
      };
    },
    pgOverride
  );
}

export async function updateBusinessProfileAndMessaging(
  params: {
    userId: string;
    businessId: string;
    name?: string;
    category?: string;
    website?: string | null;
    timezone?: string;
    serviceArea?: string | null;
    ownerEmail?: string | null;
    displayName?: string | null;
    messageTemplate?: string;
    quietHoursStart?: string | null;
    quietHoursEnd?: string | null;
    dailySmsCap?: number;
    hours?: Array<{
      weekday: number;
      opensAt: string | null;
      closesAt: string | null;
      isClosed: boolean;
    }>;
  },
  pgOverride?: PGlite
): Promise<BusinessRecord> {
  return withUserRls(
    params.userId,
    async (tx) => {
      const existingRes = await tx.query<BusinessRecord>(
        `SELECT * FROM public.businesses WHERE id = $1 LIMIT 1;`,
        [params.businessId]
      );
      const existing = existingRes.rows[0];
      if (!existing) {
        throw new AppError("Business not found.", 404, "BUSINESS_NOT_FOUND");
      }

      const nowIso = new Date().toISOString();
      const updatedRes = await tx.query<BusinessRecord>(
        `UPDATE public.businesses
         SET name = $1,
             category = $2,
             website = $3,
             timezone = $4,
             service_area = $5,
             owner_email = $6,
             display_name = $7,
             message_template = $8,
             quiet_hours_start = $9,
             quiet_hours_end = $10,
             daily_sms_cap = $11,
             updated_at = $12
         WHERE id = $13
         RETURNING *;`,
        [
          params.name?.trim() || existing.name,
          params.category?.trim() || existing.category,
          params.website !== undefined ? params.website?.trim() || null : existing.website,
          params.timezone?.trim() || existing.timezone,
          params.serviceArea !== undefined
            ? params.serviceArea?.trim() || null
            : existing.service_area,
          params.ownerEmail !== undefined
            ? params.ownerEmail?.trim() || null
            : existing.owner_email,
          params.displayName !== undefined
            ? params.displayName?.trim() || null
            : existing.display_name,
          params.messageTemplate?.trim() || existing.message_template,
          params.quietHoursStart !== undefined
            ? params.quietHoursStart
            : existing.quiet_hours_start,
          params.quietHoursEnd !== undefined ? params.quietHoursEnd : existing.quiet_hours_end,
          params.dailySmsCap !== undefined ? params.dailySmsCap : existing.daily_sms_cap,
          nowIso,
          params.businessId,
        ]
      );

      if (!updatedRes.rows[0]) {
        throw new AppError(
          "Insufficient permissions to update business settings.",
          403,
          "RLS_FORBIDDEN"
        );
      }

      if (params.hours && params.hours.length > 0) {
        for (const h of params.hours) {
          await tx.query(
            `INSERT INTO public.business_hours (business_id, weekday, opens_at, closes_at, is_closed)
             VALUES ($1, $2, $3, $4, $5)
             ON CONFLICT (business_id, weekday)
             DO UPDATE SET
               opens_at = EXCLUDED.opens_at,
               closes_at = EXCLUDED.closes_at,
               is_closed = EXCLUDED.is_closed;`,
            [
              params.businessId,
              h.weekday,
              h.isClosed ? null : h.opensAt || "08:00",
              h.isClosed ? null : h.closesAt || "17:00",
              h.isClosed,
            ]
          );
        }
      }

      return updatedRes.rows[0];
    },
    pgOverride
  );
}

export async function updateBusinessPhoneSettings(
  params: {
    userId: string;
    businessId: string;
    destinationPhone?: string;
    trackingPhoneNumber?: string;
    ringTimeoutSeconds?: number;
    consentPromptText?: string;
    consentPromptVersion?: string;
  },
  pgOverride?: PGlite
) {
  return withUserRls(
    params.userId,
    async (tx) => {
      const existingRes = await tx.query<BusinessPhoneSettingsRecord>(
        `SELECT * FROM public.business_phone_settings WHERE business_id = $1 LIMIT 1;`,
        [params.businessId]
      );
      const existing = existingRes.rows[0];
      if (!existing) {
        throw new AppError("Phone settings record not found.", 404, "NOT_FOUND");
      }

      let destE164Plain: string | null = null;
      let encryptedDest = existing.destination_phone_encrypted;
      let destLast4 = existing.destination_phone_last4;
      if (params.destinationPhone !== undefined && params.destinationPhone.trim() !== "") {
        const norm = normalizePhoneNumber(params.destinationPhone);
        if (!norm.valid || !norm.e164) {
          throw new AppError(norm.error ?? "Invalid destination phone number.", 400, "INVALID_PHONE");
        }
        destE164Plain = norm.e164;
        encryptedDest = encryptSensitiveValue(norm.e164);
        destLast4 = norm.last4;
      }

      let trackingE164 = existing.tracking_phone_number;
      if (params.trackingPhoneNumber !== undefined && params.trackingPhoneNumber.trim() !== "") {
        const normTrack = normalizePhoneNumber(params.trackingPhoneNumber);
        if (!normTrack.valid || !normTrack.e164) {
          throw new AppError(
            normTrack.error ?? "Invalid tracking phone number.",
            400,
            "INVALID_PHONE"
          );
        }
        trackingE164 = normTrack.e164;
      }

      // Guard against infinite call-forwarding loops (tracking number dialing itself)
      const effectiveDestE164 =
        destE164Plain ?? decryptSensitiveValue(existing.destination_phone_encrypted);
      if (effectiveDestE164 && trackingE164 && effectiveDestE164 === trackingE164) {
        throw new AppError(
          "Forwarding destination number cannot be the same as your LeadRescue tracking number (this would create a call loop).",
          400,
          "FORWARDING_LOOP_DETECTED"
        );
      }

      const nowIso = new Date().toISOString();
      let updated;
      try {
        updated = await tx.query<BusinessPhoneSettingsRecord>(
          `UPDATE public.business_phone_settings
           SET tracking_phone_number = $1,
               destination_phone_encrypted = $2,
               destination_phone_last4 = $3,
               ring_timeout_seconds = $4,
               consent_prompt_text = $5,
               consent_prompt_version = $6,
               updated_at = $7
           WHERE business_id = $8
           RETURNING *;`,
          [
            trackingE164,
            encryptedDest,
            destLast4,
            params.ringTimeoutSeconds ?? existing.ring_timeout_seconds,
            params.consentPromptText?.trim() || existing.consent_prompt_text,
            params.consentPromptVersion?.trim() || existing.consent_prompt_version,
            nowIso,
            params.businessId,
          ]
        );
      } catch (err: unknown) {
        const pgCode =
          typeof err === "object" && err !== null && "code" in err
            ? String((err as { code?: unknown }).code)
            : "";
        if (pgCode === "23505") {
          throw new AppError(
            "That tracking phone number is already assigned to another workspace.",
            409,
            "TRACKING_NUMBER_IN_USE"
          );
        }
        throw err;
      }

      if (!updated.rows[0]) {
        throw new AppError(
          "Insufficient permissions to update phone integration settings.",
          403,
          "RLS_FORBIDDEN"
        );
      }

      return {
        ...updated.rows[0],
        destination_phone_encrypted: updated.rows[0].destination_phone_encrypted
          ? "[encrypted]"
          : null,
      };
    },
    pgOverride
  );
}

export async function exportBusinessTenantData(
  userId: string,
  businessId: string,
  pgOverride?: PGlite
) {
  return withUserRls(
    userId,
    async (tx) => {
      const biz = await tx.query(`SELECT * FROM public.businesses WHERE id = $1;`, [businessId]);
      const contacts = await tx.query(`SELECT * FROM public.contacts WHERE business_id = $1 ORDER BY created_at DESC;`, [businessId]);
      const calls = await tx.query(`SELECT id, from_number, to_number, normalized_status, consent_state, duration_seconds, created_at FROM public.calls WHERE business_id = $1 ORDER BY created_at DESC;`, [businessId]);
      const leads = await tx.query(`SELECT * FROM public.leads WHERE business_id = $1 ORDER BY created_at DESC;`, [businessId]);
      const consents = await tx.query(`SELECT * FROM public.consent_records WHERE business_id = $1 ORDER BY created_at DESC;`, [businessId]);
      const messages = await tx.query(`SELECT id, conversation_id, direction, body, delivery_status, created_at FROM public.messages WHERE business_id = $1 ORDER BY created_at DESC;`, [businessId]);

      return {
        exportedAt: new Date().toISOString(),
        business: biz.rows[0] ?? null,
        counts: {
          contacts: contacts.rows.length,
          calls: calls.rows.length,
          leads: leads.rows.length,
          consentRecords: consents.rows.length,
          messages: messages.rows.length,
        },
        contacts: contacts.rows,
        calls: calls.rows,
        leads: leads.rows,
        consentRecords: consents.rows,
        messages: messages.rows,
      };
    },
    pgOverride
  );
}

export async function requestBusinessDeletion(
  userId: string,
  businessId: string,
  pgOverride?: PGlite
) {
  return withUserRls(
    userId,
    async (tx) => {
      const nowIso = new Date().toISOString();
      const res = await tx.query<BusinessRecord>(
        `UPDATE public.businesses
         SET deletion_requested_at = $1, updated_at = $1
         WHERE id = $2
         RETURNING *;`,
        [nowIso, businessId]
      );
      if (!res.rows[0]) {
        throw new AppError("Only owners or admins can request account deletion.", 403, "RLS_FORBIDDEN");
      }
      await tx.query(
        `INSERT INTO public.activity_events (business_id, actor_user_id, entity_type, entity_id, event_type, summary, created_at)
         VALUES ($1, $2, 'business', $1, 'business.deletion_requested', 'Account deletion and data purge requested by administrator.', $3);`,
        [businessId, userId, nowIso]
      );
      return res.rows[0];
    },
    pgOverride
  );
}

export async function cancelBusinessDeletionRequest(
  userId: string,
  businessId: string,
  pgOverride?: PGlite
) {
  return withUserRls(
    userId,
    async (tx) => {
      const nowIso = new Date().toISOString();
      const res = await tx.query<BusinessRecord>(
        `UPDATE public.businesses
         SET deletion_requested_at = NULL, updated_at = $1
         WHERE id = $2
         RETURNING *;`,
        [nowIso, businessId]
      );
      if (!res.rows[0]) {
        throw new AppError("Only owners or admins can cancel account deletion.", 403, "RLS_FORBIDDEN");
      }
      await tx.query(
        `INSERT INTO public.activity_events (business_id, actor_user_id, entity_type, entity_id, event_type, summary, created_at)
         VALUES ($1, $2, 'business', $1, 'business.deletion_canceled', 'Account deletion request was canceled.', $3);`,
        [businessId, userId, nowIso]
      );
      return res.rows[0];
    },
    pgOverride
  );
}

export async function permanentlyDeleteBusinessWorkspace(
  actorUserId: string,
  businessId: string,
  pgOverride?: PGlite
) {
  const { withServiceRole } = await import("@/modules/db/pglite");
  return withServiceRole(async (tx) => {
    const ownerCheck = await tx.query<{ role: string }>(
      `SELECT role FROM public.business_memberships WHERE business_id = $1 AND user_id = $2 LIMIT 1;`,
      [businessId, actorUserId]
    );
    if (ownerCheck.rows[0]?.role !== "owner") {
      throw new AppError(
        "Only a business owner can permanently delete a workspace.",
        403,
        "OWNER_REQUIRED"
      );
    }

    // Delete business (ON DELETE CASCADE cleans up all tenant records cleanly)
    const deleted = await tx.query<{ id: string }>(
      `DELETE FROM public.businesses WHERE id = $1 RETURNING id;`,
      [businessId]
    );
    if (!deleted.rows[0]) {
      throw new AppError("Business not found.", 404, "NOT_FOUND");
    }
    return { deleted: true };
  }, pgOverride);
}
