import type { PGlite } from "@electric-sql/pglite";
import crypto from "crypto";
import { encryptSensitiveValue } from "@/lib/crypto";

export const DEMO_IDS = {
  ownerUserId: "00000000-0000-4000-8000-000000000101",
  coordinatorUserId: "00000000-0000-4000-8000-000000000102",
  businessId: "00000000-0000-4000-8000-000000000201",
  contactRachelId: "00000000-0000-4000-8000-000000000301",
  contactDavidId: "00000000-0000-4000-8000-000000000302",
  contactElenaId: "00000000-0000-4000-8000-000000000303",
  contactMarcusId: "00000000-0000-4000-8000-000000000304",
  contactTomId: "00000000-0000-4000-8000-000000000305",
  leadRachelId: "00000000-0000-4000-8000-000000000501",
  leadDavidId: "00000000-0000-4000-8000-000000000502",
  leadElenaId: "00000000-0000-4000-8000-000000000503",
  leadMarcusId: "00000000-0000-4000-8000-000000000504",
  convRachelId: "00000000-0000-4000-8000-000000000601",
  convElenaId: "00000000-0000-4000-8000-000000000603",
  convMarcusId: "00000000-0000-4000-8000-000000000604",
} as const;

export function hashPasswordLocal(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 32).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifyPasswordLocal(password: string, storedHash: string | null | undefined): boolean {
  if (!storedHash) return false;
  if (storedHash.startsWith("scrypt$")) {
    const parts = storedHash.split("$");
    if (parts.length !== 3 || !parts[1] || !parts[2]) return false;
    try {
      const derived = crypto.scryptSync(password, parts[1], 32);
      const expected = Buffer.from(parts[2], "hex");
      if (derived.length !== expected.length) return false;
      return crypto.timingSafeEqual(derived, expected);
    } catch {
      return false;
    }
  }
  return false;
}

export async function seedDemoWorkspaceIfEmpty(pg: PGlite): Promise<void> {
  const existing = await pg.query<{ count: string }>(
    "SELECT COUNT(*)::text AS count FROM public.businesses WHERE id = $1;",
    [DEMO_IDS.businessId]
  );
  if (Number(existing.rows[0]?.count ?? "0") > 0) {
    return;
  }

  const demoPassHash = hashPasswordLocal("DemoPlumber2026!");
  const now = Date.now();
  const minsAgo = (m: number) => new Date(now - m * 60_000).toISOString();
  const hoursAgo = (h: number) => new Date(now - h * 3_600_000).toISOString();

  await pg.transaction(async (tx) => {
    await tx.exec("SET LOCAL ROLE service_role;");

    // 1. Auth users & profiles
    await tx.query(
      `INSERT INTO auth.users (id, email, encrypted_password)
       VALUES ($1, $2, $3), ($4, $5, $3)
       ON CONFLICT (id) DO NOTHING;`,
      [
        DEMO_IDS.ownerUserId,
        "demo@harborplumbing.example",
        demoPassHash,
        DEMO_IDS.coordinatorUserId,
        "office@harborplumbing.example",
      ]
    );

    await tx.query(
      `INSERT INTO public.profiles (id, full_name, email)
       VALUES ($1, $2, $3), ($4, $5, $6)
       ON CONFLICT (id) DO NOTHING;`,
      [
        DEMO_IDS.ownerUserId,
        "Mike Alvarez (Demo Owner)",
        "demo@harborplumbing.example",
        DEMO_IDS.coordinatorUserId,
        "Sarah Chen (Demo Coordinator)",
        "office@harborplumbing.example",
      ]
    );

    // 2. Demo plumbing business
    await tx.query(
      `INSERT INTO public.businesses (
        id, name, category, website, timezone, service_area, owner_email, mode, display_name,
        quiet_hours_start, quiet_hours_end, daily_sms_cap
      ) VALUES (
        $1, $2, 'plumbing', 'https://harborplumbing-demo.example', 'America/Los_Angeles',
        'Portland Metro & Beaverton (Demo)', 'demo@harborplumbing.example', 'demo',
        'Harbor Plumbing & Drain', '21:00', '08:00', 25
      );`,
      [DEMO_IDS.businessId, "Harbor Plumbing & Drain (Demo)"]
    );

    // 3. Memberships
    await tx.query(
      `INSERT INTO public.business_memberships (business_id, user_id, role)
       VALUES ($1, $2, 'owner'), ($1, $3, 'member');`,
      [DEMO_IDS.businessId, DEMO_IDS.ownerUserId, DEMO_IDS.coordinatorUserId]
    );

    // 4. Phone settings (mock provider, live disabled)
    await tx.query(
      `INSERT INTO public.business_phone_settings (
        business_id, provider, tracking_phone_number, destination_phone_encrypted,
        destination_phone_last4, ring_timeout_seconds, sms_mode, sms_enabled
      ) VALUES ($1, 'mock', '+15035550199', $2, '0100', 20, 'test', false);`,
      [DEMO_IDS.businessId, encryptSensitiveValue("+15035550100")]
    );

    // 5. Business hours (0 = Sun ... 6 = Sat)
    for (let day = 0; day <= 6; day++) {
      const isSunday = day === 0;
      const isSaturday = day === 6;
      await tx.query(
        `INSERT INTO public.business_hours (business_id, weekday, opens_at, closes_at, is_closed)
         VALUES ($1, $2, $3, $4, $5);`,
        [
          DEMO_IDS.businessId,
          day,
          isSunday ? null : isSaturday ? "08:30" : "07:30",
          isSunday ? null : isSaturday ? "14:00" : "18:00",
          isSunday,
        ]
      );
    }

    // 6. Demo Contacts
    await tx.query(
      `INSERT INTO public.contacts (id, business_id, phone_number, display_name, is_suppressed, suppression_reason, suppressed_at, created_at)
       VALUES
         ($1, $6, '+15035550141', 'Rachel Simmons (Demo)', false, NULL, NULL, $7),
         ($2, $6, '+15035550142', 'David Kowalski (Demo)', false, NULL, NULL, $8),
         ($3, $6, '+15035550143', 'Elena Rostova (Demo)', false, NULL, NULL, $9),
         ($4, $6, '+15035550144', 'Marcus Vance (Demo)', true, 'Inbound STOP keyword received', $10, $11),
         ($5, $6, '+15035550145', 'Tom Nguyen (Demo)', false, NULL, NULL, $12);`,
      [
        DEMO_IDS.contactRachelId,
        DEMO_IDS.contactDavidId,
        DEMO_IDS.contactElenaId,
        DEMO_IDS.contactMarcusId,
        DEMO_IDS.contactTomId,
        DEMO_IDS.businessId,
        minsAgo(42),
        hoursAgo(3),
        hoursAgo(26),
        hoursAgo(47),
        hoursAgo(48),
        hoursAgo(5),
      ]
    );

    const promptSnapshot =
      "To receive a one-time text from Harbor Plumbing & Drain if we miss your call, press 1. Otherwise, stay on the line and your call will continue. Message and data rates may apply. Reply STOP to opt out.";

    // Scenario 1: Rachel Simmons — Missed call (no_answer) WITH affirmative consent + customer reply awaiting response
    const callRachelId = "00000000-0000-4000-8000-000000000401";
    const consentRachelId = "00000000-0000-4000-8000-000000000701";
    await tx.query(
      `INSERT INTO public.calls (
        id, business_id, provider, provider_call_sid, from_number, to_number,
        normalized_status, provider_status, duration_seconds, consent_state, started_at, ended_at, created_at
      ) VALUES ($1, $2, 'mock', 'CA_demo_rachel_01', '+15035550141', '+15035550199', 'no_answer', 'no-answer', 20, 'granted_service_followup', $3, $3, $3);`,
      [callRachelId, DEMO_IDS.businessId, minsAgo(42)]
    );
    await tx.query(
      `INSERT INTO public.consent_records (
        id, business_id, contact_id, call_id, consent_scope, consent_state, source,
        prompt_version, prompt_text_snapshot, affirmative_action, consented_at, created_at
      ) VALUES ($1, $2, $3, $4, 'service_followup', 'granted_service_followup', 'ivr_press_1', 'v1.0-draft', $5, 'DTMF_1', $6, $6);`,
      [consentRachelId, DEMO_IDS.businessId, DEMO_IDS.contactRachelId, callRachelId, promptSnapshot, minsAgo(42)]
    );
    await tx.query(`UPDATE public.calls SET consent_record_id = $1 WHERE id = $2;`, [
      consentRachelId,
      callRachelId,
    ]);
    await tx.query(
      `INSERT INTO public.leads (
        id, business_id, contact_id, source_call_id, status, service_category, summary, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, 'new', 'Water Heater', '50-gallon garage water heater leaking — needs same-day visit', $5, $6);`,
      [DEMO_IDS.leadRachelId, DEMO_IDS.businessId, DEMO_IDS.contactRachelId, callRachelId, minsAgo(42), minsAgo(38)]
    );
    await tx.query(
      `INSERT INTO public.conversations (id, business_id, contact_id, lead_id, status, last_message_at, created_at, updated_at)
       VALUES ($1, $2, $3, $4, 'waiting_on_business', $5, $6, $5);`,
      [DEMO_IDS.convRachelId, DEMO_IDS.businessId, DEMO_IDS.contactRachelId, DEMO_IDS.leadRachelId, minsAgo(38), minsAgo(42)]
    );
    await tx.query(
      `INSERT INTO public.messages (business_id, conversation_id, provider_message_sid, direction, body, delivery_status, segment_count, consent_record_id, created_at)
       VALUES
         ($1, $2, 'SM_demo_rachel_out_1', 'outbound', 'Hi, this is Harbor Plumbing & Drain. We missed your call. Are you looking to schedule plumbing service? Reply here and we''ll get back to you. Reply STOP to opt out.', 'simulated', 1, $3, $4),
         ($1, $2, 'SM_demo_rachel_in_1', 'inbound', 'Yes! Our 50-gallon water heater is leaking in the garage. Can someone come out this afternoon?', 'received', 1, NULL, $5);`,
      [DEMO_IDS.businessId, DEMO_IDS.convRachelId, consentRachelId, minsAgo(41), minsAgo(38)]
    );

    // Scenario 2: David Kowalski — Missed call (busy) WITHOUT consent (no text sent!)
    const callDavidId = "00000000-0000-4000-8000-000000000402";
    const consentDavidId = "00000000-0000-4000-8000-000000000702";
    await tx.query(
      `INSERT INTO public.calls (
        id, business_id, provider, provider_call_sid, from_number, to_number,
        normalized_status, provider_status, duration_seconds, consent_state, started_at, ended_at, created_at
      ) VALUES ($1, $2, 'mock', 'CA_demo_david_02', '+15035550142', '+15035550199', 'busy', 'busy', 0, 'not_requested', $3, $3, $3);`,
      [callDavidId, DEMO_IDS.businessId, hoursAgo(3)]
    );
    await tx.query(
      `INSERT INTO public.consent_records (
        id, business_id, contact_id, call_id, consent_scope, consent_state, source,
        prompt_version, prompt_text_snapshot, affirmative_action, created_at
      ) VALUES ($1, $2, $3, $4, 'service_followup', 'not_requested', 'ivr_timeout_no_keypress', 'v1.0-draft', $5, 'NONE', $6);`,
      [consentDavidId, DEMO_IDS.businessId, DEMO_IDS.contactDavidId, callDavidId, promptSnapshot, hoursAgo(3)]
    );
    await tx.query(`UPDATE public.calls SET consent_record_id = $1 WHERE id = $2;`, [
      consentDavidId,
      callDavidId,
    ]);
    await tx.query(
      `INSERT INTO public.leads (
        id, business_id, contact_id, source_call_id, status, assigned_user_id, service_category, summary, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, 'new', $5, 'General Plumbing', 'Missed call (busy) without SMS consent — manual phone callback required', $6, $6);`,
      [DEMO_IDS.leadDavidId, DEMO_IDS.businessId, DEMO_IDS.contactDavidId, callDavidId, DEMO_IDS.coordinatorUserId, hoursAgo(3)]
    );

    // Scenario 3: Elena Rostova — Missed call WITH consent -> replied -> manually confirmed Booked job
    const callElenaId = "00000000-0000-4000-8000-000000000403";
    const consentElenaId = "00000000-0000-4000-8000-000000000703";
    await tx.query(
      `INSERT INTO public.calls (
        id, business_id, provider, provider_call_sid, from_number, to_number,
        normalized_status, provider_status, duration_seconds, consent_state, started_at, ended_at, created_at
      ) VALUES ($1, $2, 'mock', 'CA_demo_elena_03', '+15035550143', '+15035550199', 'no_answer', 'no-answer', 20, 'granted_service_followup', $3, $3, $3);`,
      [callElenaId, DEMO_IDS.businessId, hoursAgo(26)]
    );
    await tx.query(
      `INSERT INTO public.consent_records (
        id, business_id, contact_id, call_id, consent_scope, consent_state, source,
        prompt_version, prompt_text_snapshot, affirmative_action, consented_at, created_at
      ) VALUES ($1, $2, $3, $4, 'service_followup', 'granted_service_followup', 'ivr_press_1', 'v1.0-draft', $5, 'DTMF_1', $6, $6);`,
      [consentElenaId, DEMO_IDS.businessId, DEMO_IDS.contactElenaId, callElenaId, promptSnapshot, hoursAgo(26)]
    );
    await tx.query(`UPDATE public.calls SET consent_record_id = $1 WHERE id = $2;`, [
      consentElenaId,
      callElenaId,
    ]);
    await tx.query(
      `INSERT INTO public.leads (
        id, business_id, contact_id, source_call_id, status, assigned_user_id, service_category,
        summary, booked_value_cents, first_response_at, booked_at, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, 'booked', $5, 'Drain & Sewer', 'Main line hydro-jetting scheduled & confirmed', 48500, $6, $7, $8, $7);`,
      [
        DEMO_IDS.leadElenaId,
        DEMO_IDS.businessId,
        DEMO_IDS.contactElenaId,
        callElenaId,
        DEMO_IDS.ownerUserId,
        hoursAgo(25.8),
        hoursAgo(24),
        hoursAgo(26),
      ]
    );
    await tx.query(
      `INSERT INTO public.conversations (id, business_id, contact_id, lead_id, status, last_message_at, created_at, updated_at)
       VALUES ($1, $2, $3, $4, 'waiting_on_customer', $5, $6, $5);`,
      [DEMO_IDS.convElenaId, DEMO_IDS.businessId, DEMO_IDS.contactElenaId, DEMO_IDS.leadElenaId, hoursAgo(25.5), hoursAgo(26)]
    );
    await tx.query(
      `INSERT INTO public.messages (business_id, conversation_id, provider_message_sid, direction, body, delivery_status, segment_count, sent_by_user_id, consent_record_id, created_at)
       VALUES
         ($1, $2, 'SM_demo_elena_out_1', 'outbound', 'Hi, this is Harbor Plumbing & Drain. We missed your call. Are you looking to schedule plumbing service? Reply here and we''ll get back to you. Reply STOP to opt out.', 'simulated', 1, NULL, $3, $4),
         ($1, $2, 'SM_demo_elena_in_1', 'inbound', 'Basement floor drain is backing up when we run laundry. Need someone tomorrow morning if possible.', 'received', 1, NULL, NULL, $5),
         ($1, $2, 'SM_demo_elena_out_2', 'outbound', 'Hi Elena, Mike here. We have an 8:30 AM slot tomorrow for main line clearing ($485 flat diagnostic + auger). Does 8:30 AM work?', 'simulated', 1, $6, $3, $7),
         ($1, $2, 'SM_demo_elena_in_2', 'inbound', '8:30 AM works great, please book us in!', 'received', 1, NULL, NULL, $8);`,
      [
        DEMO_IDS.businessId,
        DEMO_IDS.convElenaId,
        consentElenaId,
        hoursAgo(26),
        hoursAgo(25.9),
        DEMO_IDS.ownerUserId,
        hoursAgo(25.8),
        hoursAgo(25.5),
      ]
    );
    await tx.query(
      `INSERT INTO public.lead_notes (business_id, lead_id, user_id, body, created_at)
       VALUES ($1, $2, $3, 'Confirmed address on NE Broadway. Gate code #1420. Bring sewer camera.', $4);`,
      [DEMO_IDS.businessId, DEMO_IDS.leadElenaId, DEMO_IDS.ownerUserId, hoursAgo(24)]
    );

    // Scenario 4: Marcus Vance — Missed call WITH consent -> later replied STOP (revoked & suppressed)
    const callMarcusId = "00000000-0000-4000-8000-000000000404";
    const consentMarcusId = "00000000-0000-4000-8000-000000000704";
    await tx.query(
      `INSERT INTO public.calls (
        id, business_id, provider, provider_call_sid, from_number, to_number,
        normalized_status, provider_status, duration_seconds, consent_state, started_at, ended_at, created_at
      ) VALUES ($1, $2, 'mock', 'CA_demo_marcus_04', '+15035550144', '+15035550199', 'failed', 'failed', 0, 'revoked', $3, $3, $3);`,
      [callMarcusId, DEMO_IDS.businessId, hoursAgo(48)]
    );
    await tx.query(
      `INSERT INTO public.consent_records (
        id, business_id, contact_id, call_id, consent_scope, consent_state, source,
        prompt_version, prompt_text_snapshot, affirmative_action, consented_at, revoked_at, created_at
      ) VALUES ($1, $2, $3, $4, 'service_followup', 'revoked', 'ivr_press_1', 'v1.0-draft', $5, 'DTMF_1', $6, $7, $6);`,
      [consentMarcusId, DEMO_IDS.businessId, DEMO_IDS.contactMarcusId, callMarcusId, promptSnapshot, hoursAgo(48), hoursAgo(47)]
    );
    await tx.query(`UPDATE public.calls SET consent_record_id = $1 WHERE id = $2;`, [
      consentMarcusId,
      callMarcusId,
    ]);
    await tx.query(
      `INSERT INTO public.leads (
        id, business_id, contact_id, source_call_id, status, service_category, summary, closed_at, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, 'closed_lost', 'Fixture Repair', 'Caller opted out via STOP — SMS permanently suppressed', $5, $6, $5);`,
      [DEMO_IDS.leadMarcusId, DEMO_IDS.businessId, DEMO_IDS.contactMarcusId, callMarcusId, hoursAgo(47), hoursAgo(48)]
    );
    await tx.query(
      `INSERT INTO public.conversations (id, business_id, contact_id, lead_id, status, last_message_at, created_at, updated_at)
       VALUES ($1, $2, $3, $4, 'closed', $5, $6, $5);`,
      [DEMO_IDS.convMarcusId, DEMO_IDS.businessId, DEMO_IDS.contactMarcusId, DEMO_IDS.leadMarcusId, hoursAgo(47), hoursAgo(48)]
    );
    await tx.query(
      `INSERT INTO public.messages (business_id, conversation_id, provider_message_sid, direction, body, delivery_status, segment_count, consent_record_id, created_at)
       VALUES
         ($1, $2, 'SM_demo_marcus_out_1', 'outbound', 'Hi, this is Harbor Plumbing & Drain. We missed your call. Are you looking to schedule plumbing service? Reply here and we''ll get back to you. Reply STOP to opt out.', 'simulated', 1, $3, $4),
         ($1, $2, 'SM_demo_marcus_in_1', 'inbound', 'STOP', 'received', 1, NULL, $5);`,
      [DEMO_IDS.businessId, DEMO_IDS.convMarcusId, consentMarcusId, hoursAgo(48), hoursAgo(47)]
    );

    // Scenario 5: Tom Nguyen — Answered call (MUST NOT create a missed-call lead!)
    await tx.query(
      `INSERT INTO public.calls (
        id, business_id, provider, provider_call_sid, from_number, to_number,
        normalized_status, provider_status, duration_seconds, consent_state, started_at, ended_at, created_at
      ) VALUES ('00000000-0000-4000-8000-000000000405', $1, 'mock', 'CA_demo_tom_05', '+15035550145', '+15035550199', 'answered', 'completed', 142, 'not_requested', $2, $2, $2);`,
      [DEMO_IDS.businessId, hoursAgo(5)]
    );

    // Activity audit trail entries
    await tx.query(
      `INSERT INTO public.activity_events (business_id, actor_user_id, entity_type, entity_id, event_type, summary, created_at)
       VALUES
         ($1, NULL, 'lead', $2, 'call.missed_with_consent', 'Missed call (no_answer) from Rachel Simmons — IVR Press 1 consent recorded & simulated follow-up text sent.', $5),
         ($1, NULL, 'conversation', $3, 'sms.inbound_reply', 'Customer reply received from Rachel Simmons.', $6),
         ($1, NULL, 'lead', $4, 'call.missed_no_consent', 'Missed call (busy) from David Kowalski — no SMS consent captured; queued for manual phone callback.', $7),
         ($1, $8, 'lead', $9, 'lead.booked', 'Mike Alvarez marked Elena Rostova lead as Booked ($485.00 confirmed).', $10);`,
      [
        DEMO_IDS.businessId,
        DEMO_IDS.leadRachelId,
        DEMO_IDS.convRachelId,
        DEMO_IDS.leadDavidId,
        minsAgo(42),
        minsAgo(38),
        hoursAgo(3),
        DEMO_IDS.ownerUserId,
        DEMO_IDS.leadElenaId,
        hoursAgo(24),
      ]
    );
  });
}
