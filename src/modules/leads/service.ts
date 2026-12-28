import type { PGlite } from "@electric-sql/pglite";
import { AppError } from "@/lib/errors";
import { normalizePhoneNumber } from "@/lib/phone";
import { withUserRls } from "@/modules/db/pglite";
import type {
  ActivityEventRecord,
  CallOutcome,
  CallRecord,
  ConsentRecord,
  ConsentState,
  ConversationRecord,
  LeadNoteRecord,
  LeadRecord,
  LeadStatus,
  MessageRecord,
} from "@/types/domain";

export interface LeadListFilters {
  status?: string;
  callOutcome?: string;
  consentState?: string;
  assignedUserId?: string;
  search?: string;
  rangeDays?: number;
}

export interface LeadListItem extends LeadRecord {
  contact_phone: string;
  contact_name: string | null;
  is_suppressed: boolean;
  call_outcome: CallOutcome | null;
  call_started_at: string | null;
  consent_state: ConsentState;
  assigned_user_name: string | null;
  conversation_id: string | null;
  conversation_status: string | null;
  last_message_status: string | null;
  last_message_direction: string | null;
  message_count: number;
}

export async function listLeadsForBusiness(
  userId: string,
  businessId: string,
  filters?: LeadListFilters,
  pgOverride?: PGlite
): Promise<LeadListItem[]> {
  return withUserRls(
    userId,
    async (tx) => {
      const params: unknown[] = [businessId];
      const clauses: string[] = ["l.business_id = $1"];

      if (filters?.status && filters.status !== "all") {
        params.push(filters.status);
        clauses.push(`l.status = $${params.length}`);
      }

      if (filters?.callOutcome && filters.callOutcome !== "all") {
        params.push(filters.callOutcome);
        clauses.push(`c.normalized_status = $${params.length}`);
      }

      if (filters?.assignedUserId && filters.assignedUserId !== "all") {
        if (filters.assignedUserId === "unassigned") {
          clauses.push(`l.assigned_user_id IS NULL`);
        } else {
          params.push(filters.assignedUserId);
          clauses.push(`l.assigned_user_id = $${params.length}`);
        }
      }

      if (filters?.rangeDays && filters.rangeDays > 0) {
        const sinceIso = new Date(Date.now() - filters.rangeDays * 86_400_000).toISOString();
        params.push(sinceIso);
        clauses.push(`l.created_at >= $${params.length}`);
      }

      if (filters?.search?.trim()) {
        params.push(`%${filters.search.trim().toLowerCase()}%`);
        const idx = params.length;
        clauses.push(
          `(LOWER(COALESCE(ct.display_name, '')) LIKE $${idx} OR LOWER(ct.phone_number) LIKE $${idx} OR LOWER(COALESCE(l.summary, '')) LIKE $${idx})`
        );
      }

      const res = await tx.query<LeadListItem>(
        `SELECT
           l.*,
           ct.phone_number AS contact_phone,
           ct.display_name AS contact_name,
           ct.is_suppressed,
           c.normalized_status AS call_outcome,
           c.created_at AS call_started_at,
           COALESCE(
             (SELECT cr.consent_state FROM public.consent_records cr
              WHERE cr.business_id = l.business_id AND cr.contact_id = l.contact_id
              ORDER BY cr.created_at DESC LIMIT 1),
             c.consent_state,
             'unknown'
           ) AS consent_state,
           p.full_name AS assigned_user_name,
           cv.id AS conversation_id,
           cv.status AS conversation_status,
           (SELECT m.delivery_status FROM public.messages m
            WHERE m.conversation_id = cv.id
            ORDER BY m.created_at DESC LIMIT 1) AS last_message_status,
           (SELECT m.direction FROM public.messages m
            WHERE m.conversation_id = cv.id
            ORDER BY m.created_at DESC LIMIT 1) AS last_message_direction,
           COALESCE(
             (SELECT COUNT(*)::int FROM public.messages m WHERE m.conversation_id = cv.id),
             0
           ) AS message_count
         FROM public.leads l
         JOIN public.contacts ct ON ct.id = l.contact_id
         LEFT JOIN public.calls c ON c.id = l.source_call_id
         LEFT JOIN public.profiles p ON p.id = l.assigned_user_id
         LEFT JOIN LATERAL (
           SELECT id, status FROM public.conversations
           WHERE business_id = l.business_id AND contact_id = l.contact_id
           ORDER BY created_at DESC LIMIT 1
         ) cv ON true
         WHERE ${clauses.join(" AND ")}
         ORDER BY l.updated_at DESC, l.created_at DESC
         LIMIT 200;`,
        params
      );

      let rows = res.rows;
      if (filters?.consentState && filters.consentState !== "all") {
        rows = rows.filter((r) => r.consent_state === filters.consentState);
      }
      return rows;
    },
    pgOverride
  );
}

export async function getLeadDetail(
  userId: string,
  businessId: string,
  leadId: string,
  pgOverride?: PGlite
) {
  return withUserRls(
    userId,
    async (tx) => {
      const leadRes = await tx.query<
        LeadRecord & {
          contact_phone: string;
          contact_name: string | null;
          is_suppressed: boolean;
          suppression_reason: string | null;
          suppressed_at: string | null;
          assigned_user_name: string | null;
        }
      >(
        `SELECT
           l.*,
           ct.phone_number AS contact_phone,
           ct.display_name AS contact_name,
           ct.is_suppressed,
           ct.suppression_reason,
           ct.suppressed_at,
           p.full_name AS assigned_user_name
         FROM public.leads l
         JOIN public.contacts ct ON ct.id = l.contact_id
         LEFT JOIN public.profiles p ON p.id = l.assigned_user_id
         WHERE l.id = $1 AND l.business_id = $2
         LIMIT 1;`,
        [leadId, businessId]
      );
      const lead = leadRes.rows[0];
      if (!lead) {
        throw new AppError("Lead not found.", 404, "LEAD_NOT_FOUND");
      }

      const callsRes = await tx.query<CallRecord>(
        `SELECT * FROM public.calls
         WHERE business_id = $1 AND from_number = $2
         ORDER BY created_at DESC;`,
        [businessId, lead.contact_phone]
      );

      const consentsRes = await tx.query<ConsentRecord>(
        `SELECT * FROM public.consent_records
         WHERE business_id = $1 AND contact_id = $2
         ORDER BY created_at DESC;`,
        [businessId, lead.contact_id]
      );

      const convRes = await tx.query<ConversationRecord>(
        `SELECT * FROM public.conversations
         WHERE business_id = $1 AND contact_id = $2
         ORDER BY created_at DESC LIMIT 1;`,
        [businessId, lead.contact_id]
      );
      const conversation = convRes.rows[0] ?? null;

      const messagesRes = conversation
        ? await tx.query<MessageRecord & { sender_name: string | null }>(
            `SELECT m.*, p.full_name AS sender_name
             FROM public.messages m
             LEFT JOIN public.profiles p ON p.id = m.sent_by_user_id
             WHERE m.conversation_id = $1 AND m.business_id = $2
             ORDER BY m.created_at ASC;`,
            [conversation.id, businessId]
          )
        : { rows: [] };

      const notesRes = await tx.query<LeadNoteRecord & { author_name: string | null }>(
        `SELECT n.*, p.full_name AS author_name
         FROM public.lead_notes n
         LEFT JOIN public.profiles p ON p.id = n.user_id
         WHERE n.lead_id = $1 AND n.business_id = $2
         ORDER BY n.created_at DESC;`,
        [lead.id, businessId]
      );

      const activityRes = await tx.query<ActivityEventRecord & { actor_name: string | null }>(
        `SELECT a.*, p.full_name AS actor_name
         FROM public.activity_events a
         LEFT JOIN public.profiles p ON p.id = a.actor_user_id
         WHERE a.business_id = $1
           AND (
             (a.entity_type = 'lead' AND a.entity_id = $2)
             OR ($3::uuid IS NOT NULL AND a.entity_type = 'conversation' AND a.entity_id = $3)
           )
         ORDER BY a.created_at DESC
         LIMIT 50;`,
        [businessId, lead.id, conversation?.id ?? null]
      );

      const membersRes = await tx.query<{ user_id: string; full_name: string | null; email: string | null; role: string }>(
        `SELECT bm.user_id, p.full_name, p.email, bm.role
         FROM public.business_memberships bm
         JOIN public.profiles p ON p.id = bm.user_id
         WHERE bm.business_id = $1
         ORDER BY bm.created_at ASC;`,
        [businessId]
      );

      return {
        lead,
        calls: callsRes.rows,
        consentRecords: consentsRes.rows,
        conversation,
        messages: messagesRes.rows,
        notes: notesRes.rows,
        activity: activityRes.rows,
        teamMembers: membersRes.rows,
      };
    },
    pgOverride
  );
}

export async function updateLeadFields(
  params: {
    userId: string;
    businessId: string;
    leadId: string;
    status?: LeadStatus;
    summary?: string;
    serviceCategory?: string;
    contactDisplayName?: string;
    bookedValueCents?: number | null;
  },
  pgOverride?: PGlite
): Promise<LeadRecord> {
  return withUserRls(
    params.userId,
    async (tx) => {
      const existingRes = await tx.query<LeadRecord>(
        `SELECT * FROM public.leads WHERE id = $1 AND business_id = $2 LIMIT 1;`,
        [params.leadId, params.businessId]
      );
      const existing = existingRes.rows[0];
      if (!existing) {
        throw new AppError("Lead not found.", 404, "LEAD_NOT_FOUND");
      }

      const nowIso = new Date().toISOString();
      const nextStatus = params.status ?? existing.status;

      let firstResponseAt = existing.first_response_at;
      if (
        !firstResponseAt &&
        (nextStatus === "contacted" || nextStatus === "quoted" || nextStatus === "booked")
      ) {
        firstResponseAt = nowIso;
      }

      const bookedAt =
        nextStatus === "booked" ? existing.booked_at ?? nowIso : existing.booked_at;
      const closedAt =
        nextStatus === "closed_lost" || nextStatus === "spam"
          ? existing.closed_at ?? nowIso
          : nextStatus === "new" || nextStatus === "contacted" || nextStatus === "quoted"
            ? null
            : existing.closed_at;

      const nextBookedCents =
        params.bookedValueCents !== undefined
          ? params.bookedValueCents
          : existing.booked_value_cents;

      const updatedRes = await tx.query<LeadRecord>(
        `UPDATE public.leads
         SET status = $1,
             summary = $2,
             service_category = $3,
             booked_value_cents = $4,
             first_response_at = $5,
             booked_at = $6,
             closed_at = $7,
             updated_at = $8
         WHERE id = $9 AND business_id = $10
         RETURNING *;`,
        [
          nextStatus,
          params.summary !== undefined ? params.summary.trim() || null : existing.summary,
          params.serviceCategory !== undefined
            ? params.serviceCategory.trim() || null
            : existing.service_category,
          nextBookedCents,
          firstResponseAt,
          bookedAt,
          closedAt,
          nowIso,
          params.leadId,
          params.businessId,
        ]
      );

      if (params.contactDisplayName !== undefined) {
        await tx.query(
          `UPDATE public.contacts SET display_name = $1, updated_at = $2 WHERE id = $3 AND business_id = $4;`,
          [params.contactDisplayName.trim() || null, nowIso, existing.contact_id, params.businessId]
        );
      }

      if (params.status && params.status !== existing.status) {
        await tx.query(
          `INSERT INTO public.activity_events (business_id, actor_user_id, entity_type, entity_id, event_type, summary, created_at)
           VALUES ($1, $2, 'lead', $3, 'lead.status_changed', $4, $5);`,
          [
            params.businessId,
            params.userId,
            params.leadId,
            `Lead status updated from '${existing.status}' to '${params.status}'.`,
            nowIso,
          ]
        );
      }

      return updatedRes.rows[0]!;
    },
    pgOverride
  );
}

export async function assignLeadToMember(
  params: {
    actorUserId: string;
    businessId: string;
    leadId: string;
    assignedUserId: string | null;
  },
  pgOverride?: PGlite
): Promise<LeadRecord> {
  return withUserRls(
    params.actorUserId,
    async (tx) => {
      if (params.assignedUserId) {
        const memCheck = await tx.query<{ user_id: string }>(
          `SELECT user_id FROM public.business_memberships WHERE business_id = $1 AND user_id = $2 LIMIT 1;`,
          [params.businessId, params.assignedUserId]
        );
        if (!memCheck.rows[0]) {
          throw new AppError("Assigned user is not a member of this business.", 400, "INVALID_ASSIGNEE");
        }
      }

      const nowIso = new Date().toISOString();
      const res = await tx.query<LeadRecord>(
        `UPDATE public.leads
         SET assigned_user_id = $1, updated_at = $2
         WHERE id = $3 AND business_id = $4
         RETURNING *;`,
        [params.assignedUserId, nowIso, params.leadId, params.businessId]
      );
      if (!res.rows[0]) {
        throw new AppError("Lead not found.", 404, "LEAD_NOT_FOUND");
      }

      await tx.query(
        `INSERT INTO public.activity_events (business_id, actor_user_id, entity_type, entity_id, event_type, summary, created_at)
         VALUES ($1, $2, 'lead', $3, 'lead.assigned', $4, $5);`,
        [
          params.businessId,
          params.actorUserId,
          params.leadId,
          params.assignedUserId ? "Lead assigned to team member." : "Lead marked unassigned.",
          nowIso,
        ]
      );

      return res.rows[0];
    },
    pgOverride
  );
}

export async function addInternalLeadNote(
  params: {
    userId: string;
    businessId: string;
    leadId: string;
    body: string;
  },
  pgOverride?: PGlite
): Promise<LeadNoteRecord> {
  const trimmed = params.body.trim();
  if (!trimmed) {
    throw new AppError("Note body cannot be empty.", 400, "EMPTY_NOTE");
  }

  return withUserRls(
    params.userId,
    async (tx) => {
      const leadCheck = await tx.query<{ id: string }>(
        `SELECT id FROM public.leads WHERE id = $1 AND business_id = $2 LIMIT 1;`,
        [params.leadId, params.businessId]
      );
      if (!leadCheck.rows[0]) {
        throw new AppError("Lead not found.", 404, "LEAD_NOT_FOUND");
      }

      const nowIso = new Date().toISOString();
      const res = await tx.query<LeadNoteRecord>(
        `INSERT INTO public.lead_notes (business_id, lead_id, user_id, body, created_at)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *;`,
        [params.businessId, params.leadId, params.userId, trimmed, nowIso]
      );

      await tx.query(`UPDATE public.leads SET updated_at = $1 WHERE id = $2;`, [
        nowIso,
        params.leadId,
      ]);

      await tx.query(
        `INSERT INTO public.activity_events (business_id, actor_user_id, entity_type, entity_id, event_type, summary, created_at)
         VALUES ($1, $2, 'lead', $3, 'lead.note_added', 'Added internal note.', $4);`,
        [params.businessId, params.userId, params.leadId, nowIso]
      );

      return res.rows[0]!;
    },
    pgOverride
  );
}

/**
 * Permanently suppresses a lead's contact from all automated and manual outbound SMS
 * and revokes active consent records. Supports FCC 47 CFR § 64.1200 "any reasonable means"
 * revocation (verbal or free-form customer requests) and California consumer opt-out rights.
 */
export async function suppressLeadContact(
  params: {
    userId: string;
    businessId: string;
    leadId: string;
    reason?: string;
  },
  pgOverride?: PGlite
): Promise<{ suppressed: true; contactId: string; suppressedAt: string }> {
  const cleanReason =
    params.reason?.trim().slice(0, 240) ||
    "Manual opt-out recorded by staff (verbal or free-form request)";

  return withUserRls(
    params.userId,
    async (tx) => {
      const leadRes = await tx.query<{ id: string; contact_id: string }>(
        `SELECT id, contact_id FROM public.leads WHERE id = $1 AND business_id = $2 LIMIT 1;`,
        [params.leadId, params.businessId]
      );
      const lead = leadRes.rows[0];
      if (!lead) {
        throw new AppError("Lead not found.", 404, "LEAD_NOT_FOUND");
      }

      const nowIso = new Date().toISOString();

      await tx.query(
        `UPDATE public.contacts
         SET is_suppressed = true,
             suppression_reason = $1,
             suppressed_at = COALESCE(suppressed_at, $2),
             updated_at = $2
         WHERE id = $3 AND business_id = $4;`,
        [cleanReason, nowIso, lead.contact_id, params.businessId]
      );

      await tx.query(
        `UPDATE public.consent_records
         SET consent_state = 'revoked',
             revoked_at = COALESCE(revoked_at, $1)
         WHERE business_id = $2
           AND contact_id = $3
           AND consent_state = 'granted_service_followup';`,
        [nowIso, params.businessId, lead.contact_id]
      );

      await tx.query(
        `UPDATE public.conversations
         SET status = 'closed', updated_at = $1
         WHERE business_id = $2 AND contact_id = $3 AND status <> 'closed';`,
        [nowIso, params.businessId, lead.contact_id]
      );

      await tx.query(`UPDATE public.leads SET updated_at = $1 WHERE id = $2;`, [
        nowIso,
        lead.id,
      ]);

      await tx.query(
        `INSERT INTO public.activity_events (business_id, actor_user_id, entity_type, entity_id, event_type, summary, created_at)
         VALUES ($1, $2, 'lead', $3, 'sms.opt_out_manual', $4, $5);`,
        [
          params.businessId,
          params.userId,
          lead.id,
          `Contact manually marked Opted Out (Do Not Text): ${cleanReason}`,
          nowIso,
        ]
      );

      return { suppressed: true, contactId: lead.contact_id, suppressedAt: nowIso };
    },
    pgOverride
  );
}

/**
 * Logs a manual direct-call or referral lead under Postgres RLS.
 * Strictly NEVER grants SMS consent — outbound texting stays blocked unless affirmative consent exists.
 */
export async function createManualLead(
  params: {
    userId: string;
    businessId: string;
    phoneNumber: string;
    callerName?: string;
    summary?: string;
  },
  pgOverride?: PGlite
): Promise<{ leadId: string; contactId: string; phoneE164: string }> {
  const normalized = normalizePhoneNumber(params.phoneNumber);
  if (!normalized.valid || !normalized.e164) {
    throw new AppError(
      normalized.error ?? "Enter a valid US phone number.",
      400,
      "INVALID_PHONE"
    );
  }
  const phoneE164 = normalized.e164;
  const cleanName = params.callerName?.trim().slice(0, 120) || null;
  const cleanSummary =
    params.summary?.trim().slice(0, 500) ||
    "Manual lead added by staff — call back directly (no SMS consent)";

  return withUserRls(
    params.userId,
    async (tx) => {
      const nowIso = new Date().toISOString();

      const contactRes = await tx.query<{ id: string }>(
        `INSERT INTO public.contacts (business_id, phone_number, display_name, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $4)
         ON CONFLICT (business_id, phone_number)
         DO UPDATE SET
           display_name = COALESCE(EXCLUDED.display_name, public.contacts.display_name),
           updated_at = EXCLUDED.updated_at
         RETURNING id;`,
        [params.businessId, phoneE164, cleanName, nowIso]
      );
      const contactId = contactRes.rows[0]!.id;

      const leadRes = await tx.query<{ id: string }>(
        `INSERT INTO public.leads (
          business_id, contact_id, source_call_id, status, service_category, summary, created_at, updated_at
        ) VALUES ($1, $2, NULL, 'new', 'Plumbing Inquiry', $3, $4, $4)
        RETURNING id;`,
        [params.businessId, contactId, cleanSummary, nowIso]
      );
      const leadId = leadRes.rows[0]!.id;

      await tx.query(
        `INSERT INTO public.activity_events (business_id, actor_user_id, entity_type, entity_id, event_type, summary, created_at)
         VALUES ($1, $2, 'lead', $3, 'lead.manual_created', $4, $5);`,
        [
          params.businessId,
          params.userId,
          leadId,
          `Manual lead logged for ${cleanName || phoneE164} (callback only — no SMS consent).`,
          nowIso,
        ]
      );

      return { leadId, contactId, phoneE164 };
    },
    pgOverride
  );
}


