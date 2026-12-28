import type { PGlite } from "@electric-sql/pglite";
import { getRuntimeSafetyConfig } from "@/lib/env";
import { withUserRls } from "@/modules/db/pglite";
import type { ActivityEventRecord } from "@/types/domain";

export interface DashboardMetricsSummary {
  rangeDays: number;
  businessMode: "demo" | "live";
  incomingCalls: number;
  answeredCalls: number;
  missedCallsTotal: number;
  missedBreakdown: {
    noAnswer: number;
    busy: number;
    failed: number;
  };
  missedCallsWithValidConsent: number;
  eligibleTextBacksSent: number;
  customerRepliesReceived: number;
  recoveredConversations: number;
  leadsContacted: number;
  bookedJobs: number;
  confirmedBookedValueCents: number;
  medianResponseMinutes: number | null;
  smsDeliveryFailureRate: number;
  recentLeads: Array<{
    id: string;
    contactName: string | null;
    contactPhone: string;
    status: string;
    callOutcome: string | null;
    consentState: string;
    summary: string | null;
    createdAt: string;
  }>;
  leadsNeedingResponse: Array<{
    id: string;
    contactName: string | null;
    contactPhone: string;
    consentState: string;
    conversationStatus: string | null;
    createdAt: string;
  }>;
  dailyTrend: Array<{
    day: string;
    answered: number;
    missed: number;
  }>;
  recentActivity: ActivityEventRecord[];
  setupChecklist: Array<{
    id: string;
    label: string;
    completed: boolean;
    detail: string;
  }>;
}

export function calculateMedian(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return Math.round((sorted[mid]! + Number.EPSILON) * 10) / 10;
  }
  const avg = ((sorted[mid - 1]! + sorted[mid]!) / 2);
  return Math.round((avg + Number.EPSILON) * 10) / 10;
}

export async function getDashboardSummary(
  userId: string,
  businessId: string,
  rangeDays = 30,
  pgOverride?: PGlite
): Promise<DashboardMetricsSummary> {
  const clampedDays = Math.min(Math.max(rangeDays, 1), 365);
  const sinceIso = new Date(Date.now() - clampedDays * 86_400_000).toISOString();

  return withUserRls(
    userId,
    async (tx) => {
      const bizRes = await tx.query<{
        mode: "demo" | "live";
        name: string;
        owner_email: string | null;
      }>(`SELECT mode, name, owner_email FROM public.businesses WHERE id = $1 LIMIT 1;`, [
        businessId,
      ]);
      const businessMode = bizRes.rows[0]?.mode ?? "demo";

      const callsAgg = await tx.query<{
        total: string;
        answered: string;
        no_answer: string;
        busy: string;
        failed: string;
        missed_with_consent: string;
      }>(
        `SELECT
           COUNT(*)::text AS total,
           COUNT(*) FILTER (WHERE normalized_status = 'answered')::text AS answered,
           COUNT(*) FILTER (WHERE normalized_status = 'no_answer')::text AS no_answer,
           COUNT(*) FILTER (WHERE normalized_status = 'busy')::text AS busy,
           COUNT(*) FILTER (WHERE normalized_status = 'failed')::text AS failed,
           COUNT(*) FILTER (
             WHERE normalized_status IN ('no_answer', 'busy', 'failed')
               AND consent_state = 'granted_service_followup'
           )::text AS missed_with_consent
         FROM public.calls
         WHERE business_id = $1 AND created_at >= $2;`,
        [businessId, sinceIso]
      );
      const cRow = callsAgg.rows[0];
      const noAnswer = Number.parseInt(cRow?.no_answer ?? "0", 10);
      const busy = Number.parseInt(cRow?.busy ?? "0", 10);
      const failed = Number.parseInt(cRow?.failed ?? "0", 10);

      const msgAgg = await tx.query<{
        outbound_sent: string;
        outbound_failed: string;
        inbound_replies: string;
      }>(
        `SELECT
           COUNT(*) FILTER (
             WHERE direction = 'outbound'
               AND delivery_status IN ('queued', 'sent', 'delivered', 'simulated')
           )::text AS outbound_sent,
           COUNT(*) FILTER (
             WHERE direction = 'outbound'
               AND delivery_status = 'failed'
           )::text AS outbound_failed,
           COUNT(*) FILTER (
             WHERE direction = 'inbound'
               AND UPPER(TRIM(body)) NOT IN ('STOP', 'STOPALL', 'UNSUBSCRIBE', 'CANCEL', 'END', 'QUIT', 'HELP', 'INFO')
           )::text AS inbound_replies
         FROM public.messages
         WHERE business_id = $1 AND created_at >= $2;`,
        [businessId, sinceIso]
      );
      const mRow = msgAgg.rows[0];
      const outboundSent = Number.parseInt(mRow?.outbound_sent ?? "0", 10);
      const outboundFailed = Number.parseInt(mRow?.outbound_failed ?? "0", 10);
      const totalOutboundAttempts = outboundSent + outboundFailed;
      const smsDeliveryFailureRate =
        totalOutboundAttempts > 0
          ? Math.round((outboundFailed / totalOutboundAttempts) * 1000) / 10
          : 0;

      const leadsAgg = await tx.query<{
        contacted_count: string;
        booked_count: string;
        booked_cents: string;
        recovered_conversations: string;
      }>(
        `SELECT
           COUNT(*) FILTER (WHERE l.status IN ('contacted', 'quoted', 'booked'))::text AS contacted_count,
           COUNT(*) FILTER (WHERE l.status = 'booked')::text AS booked_count,
           COALESCE(SUM(l.booked_value_cents) FILTER (WHERE l.status = 'booked'), 0)::text AS booked_cents,
           COUNT(*) FILTER (
             WHERE l.status IN ('contacted', 'quoted', 'booked')
                OR EXISTS (
                  SELECT 1 FROM public.conversations cv
                  JOIN public.messages m ON m.conversation_id = cv.id
                  WHERE cv.business_id = l.business_id
                    AND cv.contact_id = l.contact_id
                    AND m.direction = 'inbound'
                    AND UPPER(TRIM(m.body)) NOT IN ('STOP', 'STOPALL', 'UNSUBSCRIBE', 'CANCEL', 'END', 'QUIT')
                )
           )::text AS recovered_conversations
         FROM public.leads l
         WHERE l.business_id = $1 AND l.created_at >= $2;`,
        [businessId, sinceIso]
      );
      const lRow = leadsAgg.rows[0];

      const responseTimesRes = await tx.query<{ diff_minutes: number }>(
        `SELECT EXTRACT(EPOCH FROM (first_response_at - created_at)) / 60.0 AS diff_minutes
         FROM public.leads
         WHERE business_id = $1
           AND created_at >= $2
           AND first_response_at IS NOT NULL
           AND first_response_at >= created_at;`,
        [businessId, sinceIso]
      );
      const responseMinutes = responseTimesRes.rows
        .map((r) => Number(r.diff_minutes))
        .filter((n) => Number.isFinite(n) && n >= 0);

      const recentLeadsRes = await tx.query<{
        id: string;
        contact_name: string | null;
        contact_phone: string;
        status: string;
        call_outcome: string | null;
        consent_state: string;
        summary: string | null;
        created_at: string;
      }>(
        `SELECT
           l.id,
           ct.display_name AS contact_name,
           ct.phone_number AS contact_phone,
           l.status,
           c.normalized_status AS call_outcome,
           COALESCE(c.consent_state, 'unknown') AS consent_state,
           l.summary,
           l.created_at
         FROM public.leads l
         JOIN public.contacts ct ON ct.id = l.contact_id
         LEFT JOIN public.calls c ON c.id = l.source_call_id
         WHERE l.business_id = $1
         ORDER BY l.created_at DESC
         LIMIT 6;`,
        [businessId]
      );

      const needingResponseRes = await tx.query<{
        id: string;
        contact_name: string | null;
        contact_phone: string;
        consent_state: string;
        conversation_status: string | null;
        created_at: string;
      }>(
        `SELECT
           l.id,
           ct.display_name AS contact_name,
           ct.phone_number AS contact_phone,
           COALESCE(c.consent_state, 'unknown') AS consent_state,
           cv.status AS conversation_status,
           l.created_at
         FROM public.leads l
         JOIN public.contacts ct ON ct.id = l.contact_id
         LEFT JOIN public.calls c ON c.id = l.source_call_id
         LEFT JOIN LATERAL (
           SELECT status FROM public.conversations
           WHERE business_id = l.business_id AND contact_id = l.contact_id
           ORDER BY created_at DESC LIMIT 1
         ) cv ON true
         WHERE l.business_id = $1
           AND (l.status = 'new' OR cv.status = 'waiting_on_business')
         ORDER BY l.updated_at DESC
         LIMIT 6;`,
        [businessId]
      );

      const trendRes = await tx.query<{ day: string; answered: string; missed: string }>(
        `SELECT
           to_char(date_trunc('day', created_at), 'Mon DD') AS day,
           COUNT(*) FILTER (WHERE normalized_status = 'answered')::text AS answered,
           COUNT(*) FILTER (WHERE normalized_status IN ('no_answer', 'busy', 'failed'))::text AS missed
         FROM public.calls
         WHERE business_id = $1 AND created_at >= $2
         GROUP BY date_trunc('day', created_at)
         ORDER BY date_trunc('day', created_at) ASC
         LIMIT 14;`,
        [businessId, sinceIso]
      );

      const activityRes = await tx.query<ActivityEventRecord>(
        `SELECT * FROM public.activity_events
         WHERE business_id = $1
         ORDER BY created_at DESC
         LIMIT 8;`,
        [businessId]
      );

      const phoneCheckRes = await tx.query<{
        provider: string;
        tracking_phone_number: string | null;
        destination_phone_encrypted: string | null;
        sms_enabled: boolean;
      }>(
        `SELECT provider, tracking_phone_number, destination_phone_encrypted, sms_enabled
         FROM public.business_phone_settings
         WHERE business_id = $1 LIMIT 1;`,
        [businessId]
      );
      const ps = phoneCheckRes.rows[0];
      const runtime = getRuntimeSafetyConfig();

      const setupChecklist = [
        {
          id: "profile",
          label: "Business profile & operating hours configured",
          completed: Boolean(bizRes.rows[0]?.name),
          detail: "Plumbing business identity and hours saved.",
        },
        {
          id: "destination",
          label: "Forwarding destination phone stored (encrypted)",
          completed: Boolean(ps?.destination_phone_encrypted),
          detail: ps?.destination_phone_encrypted
            ? "Destination phone encrypted at rest."
            : "Add your business phone in Settings -> Phone Setup.",
        },
        {
          id: "demo_verified",
          label: "Test missed-call & consent gate in Demo Simulator",
          completed: Number.parseInt(cRow?.total ?? "0", 10) > 0,
          detail: "Simulate answered, missed-without-consent, and missed-with-consent calls.",
        },
        {
          id: "legal_a2p",
          label: "Legal counsel review & US A2P 10DLC carrier registration",
          completed: false,
          detail:
            "Manual human/legal review required before enabling real consumer SMS.",
        },
        {
          id: "twilio_live",
          label: "Live Twilio credentials & kill-switch unlock",
          completed:
            businessMode === "live" &&
            runtime.hasTwilioEnv &&
            runtime.liveSmsEnabled &&
            !runtime.globalSmsKillSwitch,
          detail:
            "Dormant by default (COMMUNICATIONS_PROVIDER=mock, GLOBAL_SMS_KILL_SWITCH=true).",
        },
      ];

      return {
        rangeDays: clampedDays,
        businessMode,
        incomingCalls: Number.parseInt(cRow?.total ?? "0", 10),
        answeredCalls: Number.parseInt(cRow?.answered ?? "0", 10),
        missedCallsTotal: noAnswer + busy + failed,
        missedBreakdown: {
          noAnswer,
          busy,
          failed,
        },
        missedCallsWithValidConsent: Number.parseInt(cRow?.missed_with_consent ?? "0", 10),
        eligibleTextBacksSent: outboundSent,
        customerRepliesReceived: Number.parseInt(mRow?.inbound_replies ?? "0", 10),
        recoveredConversations: Number.parseInt(lRow?.recovered_conversations ?? "0", 10),
        leadsContacted: Number.parseInt(lRow?.contacted_count ?? "0", 10),
        bookedJobs: Number.parseInt(lRow?.booked_count ?? "0", 10),
        confirmedBookedValueCents: Number.parseInt(lRow?.booked_cents ?? "0", 10),
        medianResponseMinutes: calculateMedian(responseMinutes),
        smsDeliveryFailureRate,
        recentLeads: recentLeadsRes.rows.map((r) => ({
          id: r.id,
          contactName: r.contact_name,
          contactPhone: r.contact_phone,
          status: r.status,
          callOutcome: r.call_outcome,
          consentState: r.consent_state,
          summary: r.summary,
          createdAt: r.created_at,
        })),
        leadsNeedingResponse: needingResponseRes.rows.map((r) => ({
          id: r.id,
          contactName: r.contact_name,
          contactPhone: r.contact_phone,
          consentState: r.consent_state,
          conversationStatus: r.conversation_status,
          createdAt: r.created_at,
        })),
        dailyTrend: trendRes.rows.map((t) => ({
          day: t.day,
          answered: Number.parseInt(t.answered, 10),
          missed: Number.parseInt(t.missed, 10),
        })),
        recentActivity: activityRes.rows,
        setupChecklist,
      };
    },
    pgOverride
  );
}
