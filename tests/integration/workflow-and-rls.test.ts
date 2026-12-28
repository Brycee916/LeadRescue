import { describe, expect, it } from "vitest";
import { getDashboardSummary } from "@/modules/analytics/service";
import { updateBusinessPhoneSettings, updateBusinessProfileAndMessaging } from "@/modules/businesses/service";
import { processInboundCallOutcome } from "@/modules/calls/service";
import {
  processInboundSmsMessage,
  sendManualConversationMessage,
} from "@/modules/conversations/service";
import { createIsolatedTestPg, withServiceRole, withUserRls } from "@/modules/db/pglite";
import { DEMO_IDS } from "@/modules/db/seed";
import {
  createManualLead,
  getLeadDetail,
  suppressLeadContact,
  updateLeadFields,
} from "@/modules/leads/service";

describe("End-to-end call, consent, STOP suppression, idempotency & metrics integration", () => {
  it("enforces answered vs missed lead rules, consent gate, idempotency, STOP opt-out, and manual booking", async () => {
    const pg = await createIsolatedTestPg({ seedDemo: false });

    const ownerId = "10000000-0000-4000-8000-000000000001";
    const bizId = "20000000-0000-4000-8000-000000000001";

    await withServiceRole(async (tx) => {
      await tx.query(`INSERT INTO auth.users (id, email) VALUES ($1, 'owner@alpha.example');`, [
        ownerId,
      ]);
      await tx.query(
        `INSERT INTO public.profiles (id, full_name, email) VALUES ($1, 'Alpha Owner', 'owner@alpha.example');`,
        [ownerId]
      );
      await tx.query(
        `INSERT INTO public.businesses (id, name, mode, display_name) VALUES ($1, 'Alpha Plumbing', 'demo', 'Alpha Plumbing');`,
        [bizId]
      );
      await tx.query(
        `INSERT INTO public.business_memberships (business_id, user_id, role) VALUES ($1, $2, 'owner');`,
        [bizId, ownerId]
      );
      await tx.query(
        `INSERT INTO public.business_phone_settings (business_id, provider, tracking_phone_number) VALUES ($1, 'mock', '+15035550111');`,
        [bizId]
      );
    }, pg);

    // 1. Answered call -> creates call record, NO lead, NO SMS
    const answered = await processInboundCallOutcome(
      {
        businessId: bizId,
        provider: "mock",
        providerCallSid: "CA_test_answered_1",
        fromNumber: "(503) 555-0181",
        rawCallStatus: "completed",
        consentChoice: "not_requested",
      },
      pg
    );
    expect(answered.normalizedStatus).toBe("answered");
    expect(answered.leadCreated).toBe(false);
    expect(answered.smsSent).toBe(false);

    // 2. Missed call WITHOUT consent -> creates 1 lead, sends ZERO SMS
    const missedNoConsent = await processInboundCallOutcome(
      {
        businessId: bizId,
        provider: "mock",
        providerCallSid: "CA_test_missed_noconsent_2",
        fromNumber: "(503) 555-0182",
        rawCallStatus: "no-answer",
        consentChoice: "not_requested",
      },
      pg
    );
    expect(missedNoConsent.leadCreated).toBe(true);
    expect(missedNoConsent.smsSent).toBe(false);
    expect(missedNoConsent.smsBlockedReason).toMatch(/consent/i);

    // 3. Missed call WITH affirmative consent -> creates 1 lead & sends 1 simulated SMS
    const missedWithConsent = await processInboundCallOutcome(
      {
        businessId: bizId,
        provider: "mock",
        providerCallSid: "CA_test_missed_consent_3",
        providerEventId: "evt_unique_call_3",
        fromNumber: "(503) 555-0183",
        callerName: " Clara Jenkins",
        rawCallStatus: "busy",
        consentChoice: "granted_service_followup",
      },
      pg
    );
    expect(missedWithConsent.leadCreated).toBe(true);
    expect(missedWithConsent.smsSent).toBe(true);
    expect(missedWithConsent.conversationId).toBeTruthy();

    // 4. Duplicate webhook replay -> ignored idempotently without duplicating lead or SMS
    const duplicateReplay = await processInboundCallOutcome(
      {
        businessId: bizId,
        provider: "mock",
        providerCallSid: "CA_test_missed_consent_3",
        providerEventId: "evt_unique_call_3",
        fromNumber: "(503) 555-0183",
        rawCallStatus: "busy",
        consentChoice: "granted_service_followup",
      },
      pg
    );
    expect(duplicateReplay.duplicateIgnored).toBe(true);
    expect(duplicateReplay.smsSent).toBe(false);

    // 5. Inbound customer reply -> attaches to conversation
    const inboundReply = await processInboundSmsMessage(
      {
        businessId: bizId,
        provider: "mock",
        providerMessageSid: "SM_in_clara_1",
        fromNumber: "+15035550183",
        body: "Need emergency main shutoff valve replacement today.",
      },
      pg
    );
    expect(inboundReply.conversationId).toBe(missedWithConsent.conversationId);
    expect(inboundReply.keywordAction).toBe("NONE");

    // 6. Staff manual reply succeeds while consent is valid
    const manualMsg = await sendManualConversationMessage(
      {
        userId: ownerId,
        businessId: bizId,
        conversationId: missedWithConsent.conversationId!,
        body: "We can be there at 1:00 PM today.",
      },
      pg
    );
    expect(manualMsg.delivery_status).toBe("simulated");

    // 7. Customer sends STOP -> suppresses contact & blocks subsequent manual AND automated sends
    const stopMsg = await processInboundSmsMessage(
      {
        businessId: bizId,
        provider: "mock",
        providerMessageSid: "SM_in_clara_stop",
        fromNumber: "+15035550183",
        body: "STOP",
      },
      pg
    );
    expect(stopMsg.keywordAction).toBe("OPT_OUT_SUPPRESSED");
    expect(stopMsg.contactSuppressed).toBe(true);

    await expect(
      sendManualConversationMessage(
        {
          userId: ownerId,
          businessId: bizId,
          conversationId: missedWithConsent.conversationId!,
          body: "Trying to text after STOP must fail!",
        },
        pg
      )
    ).rejects.toThrow(/STOP|suppressed|opted out/i);

    // 8. Verify dashboard metrics before & after manually confirming Booked status
    const beforeBook = await getDashboardSummary(ownerId, bizId, 30, pg);
    expect(beforeBook.incomingCalls).toBe(3);
    expect(beforeBook.answeredCalls).toBe(1);
    expect(beforeBook.missedCallsTotal).toBe(2);
    expect(beforeBook.eligibleTextBacksSent).toBe(2); // 1 auto + 1 manual reply
    expect(beforeBook.customerRepliesReceived).toBe(1); // STOP excluded from customer replies count
    expect(beforeBook.bookedJobs).toBe(0);

    await updateLeadFields(
      {
        userId: ownerId,
        businessId: bizId,
        leadId: missedWithConsent.leadId!,
        status: "booked",
        bookedValueCents: 32500,
      },
      pg
    );

    const afterBook = await getDashboardSummary(ownerId, bizId, 30, pg);
    expect(afterBook.bookedJobs).toBe(1);
    expect(afterBook.confirmedBookedValueCents).toBe(32500);

    // 7. Manual Do-Not-Text suppression (FCC any-reasonable-means / California opt-out)
    const manualCall = await processInboundCallOutcome(
      {
        businessId: bizId,
        provider: "mock",
        providerCallSid: "CA_manual_optout_1",
        fromNumber: "(503) 555-0188",
        callerName: "Verbal OptOut Caller",
        rawCallStatus: "no_answer",
        consentChoice: "granted_service_followup",
      },
      pg
    );
    expect(manualCall.leadId).toBeTruthy();
    expect(manualCall.conversationId).toBeTruthy();
    expect(manualCall.smsSent).toBe(true);

    const supRes = await suppressLeadContact(
      {
        userId: ownerId,
        businessId: bizId,
        leadId: manualCall.leadId!,
        reason: "Customer asked by phone not to receive texts",
      },
      pg
    );
    expect(supRes.suppressed).toBe(true);

    // Subsequent manual reply must be rejected by server-side suppression gate
    await expect(
      sendManualConversationMessage(
        {
          userId: ownerId,
          businessId: bizId,
          conversationId: manualCall.conversationId!,
          body: "Should be blocked after manual opt-out",
        },
        pg
      )
    ).rejects.toThrow(/suppressed|opted out/i);

    // Subsequent missed call from the same suppressed contact must NOT send automated SMS
    const repeatCall = await processInboundCallOutcome(
      {
        businessId: bizId,
        provider: "mock",
        providerCallSid: "CA_manual_optout_2",
        fromNumber: "(503) 555-0188",
        rawCallStatus: "no_answer",
        consentChoice: "granted_service_followup",
      },
      pg
    );
    expect(repeatCall.smsSent).toBe(false);
    expect(repeatCall.smsBlockedReason).toMatch(/opted out|suppressed/i);

    // 8. Manual direct-call lead capture: saves lead cleanly and NEVER grants SMS consent
    const manualLead = await createManualLead(
      {
        userId: ownerId,
        businessId: bizId,
        phoneNumber: "(503) 555-0189",
        callerName: "Direct Cell Referral",
        summary: "Called owner cell about sump pump backup",
      },
      pg
    );
    expect(manualLead.phoneE164).toBe("+15035550189");
    const manualDetail = await getLeadDetail(ownerId, bizId, manualLead.leadId, pg);
    expect(manualDetail.consentRecords).toHaveLength(0);
    expect(manualDetail.messages).toHaveLength(0);
    expect(manualDetail.lead.summary).toContain("sump pump");

    await pg.close();
  });
});

describe("PostgreSQL Row Level Security (RLS) two-business tenant isolation & role enforcement", () => {
  it("isolates Business A from Business B and prevents Member role from mutating integration settings", async () => {
    const pg = await createIsolatedTestPg({ seedDemo: true });

    // Seeded Business A = Harbor Plumbing (DEMO_IDS.businessId) with ownerUserId and coordinatorUserId ('member')
    // Create Business B = Cascade Rooter with its own owner
    const ownerB = "90000000-0000-4000-8000-000000000901";
    const bizB = "90000000-0000-4000-8000-000000000902";

    await withServiceRole(async (tx) => {
      await tx.query(`INSERT INTO auth.users (id, email) VALUES ($1, 'owner@cascaderooter.example');`, [
        ownerB,
      ]);
      await tx.query(
        `INSERT INTO public.profiles (id, full_name, email) VALUES ($1, 'Cascade Owner', 'owner@cascaderooter.example');`,
        [ownerB]
      );
      await tx.query(
        `INSERT INTO public.businesses (id, name, mode) VALUES ($1, 'Cascade Rooter LLC', 'demo');`,
        [bizB]
      );
      await tx.query(
        `INSERT INTO public.business_memberships (business_id, user_id, role) VALUES ($1, $2, 'owner');`,
        [bizB, ownerB]
      );
      await tx.query(
        `INSERT INTO public.business_phone_settings (business_id, provider, tracking_phone_number) VALUES ($1, 'mock', '+12065550199');`,
        [bizB]
      );
    }, pg);

    await processInboundCallOutcome(
      {
        businessId: bizB,
        provider: "mock",
        providerCallSid: "CA_bizB_private_1",
        fromNumber: "+12065550122",
        callerName: "Secret Seattle Caller",
        rawCallStatus: "no_answer",
        consentChoice: "granted_service_followup",
      },
      pg
    );

    // 1. Business A Owner CANNOT read Business B leads, calls, contacts, messages, or settings under RLS
    await withUserRls(
      DEMO_IDS.ownerUserId,
      async (tx) => {
        const bLeads = await tx.query(`SELECT * FROM public.leads WHERE business_id = $1;`, [bizB]);
        const bCalls = await tx.query(`SELECT * FROM public.calls WHERE business_id = $1;`, [bizB]);
        const bContacts = await tx.query(`SELECT * FROM public.contacts WHERE business_id = $1;`, [
          bizB,
        ]);
        const bMessages = await tx.query(`SELECT * FROM public.messages WHERE business_id = $1;`, [
          bizB,
        ]);
        expect(bLeads.rows).toHaveLength(0);
        expect(bCalls.rows).toHaveLength(0);
        expect(bContacts.rows).toHaveLength(0);
        expect(bMessages.rows).toHaveLength(0);

        // Cannot read service-role-only webhook_events (revoked grant + RLS)
        await expect(tx.query(`SELECT * FROM public.webhook_events;`)).rejects.toThrow(
          /permission denied/i
        );
      },
      pg
    );

    // Cross-tenant INSERT into Business B memberships is rejected by Postgres RLS policy
    await expect(
      withUserRls(
        DEMO_IDS.ownerUserId,
        async (tx) => {
          await tx.query(
            `INSERT INTO public.business_memberships (business_id, user_id, role) VALUES ($1, $2, 'owner');`,
            [bizB, DEMO_IDS.ownerUserId]
          );
        },
        pg
      )
    ).rejects.toThrow(/row-level security/i);

    // Cross-tenant tracking phone number hijack is blocked by partial UNIQUE index
    await expect(
      updateBusinessPhoneSettings(
        {
          userId: DEMO_IDS.ownerUserId,
          businessId: DEMO_IDS.businessId,
          trackingPhoneNumber: "+12065550199", // Already owned by Business B
        },
        pg
      )
    ).rejects.toThrow(/already assigned/i);

    // Cross-tenant CallSid overwrite is rejected even at the service-role processor layer
    await expect(
      processInboundCallOutcome(
        {
          businessId: DEMO_IDS.businessId,
          provider: "mock",
          providerCallSid: "CA_bizB_private_1",
          providerEventId: "evt_attacker_overwrite_attempt",
          fromNumber: "+15035550101",
          rawCallStatus: "no_answer",
          consentChoice: "granted_service_followup",
        },
        pg
      )
    ).rejects.toThrow(/collision across businesses/i);

    // 2. Business B Owner sees ONLY Business B leads (1 lead) and 0 Business A leads
    await withUserRls(
      ownerB,
      async (tx) => {
        const allVisibleLeads = await tx.query<{ business_id: string }>(`SELECT business_id FROM public.leads;`);
        expect(allVisibleLeads.rows).toHaveLength(1);
        expect(allVisibleLeads.rows[0]?.business_id).toBe(bizB);
      },
      pg
    );

    // 3. Business A Member (coordinatorUserId) CAN read leads, CANNOT update business or phone settings
    await withUserRls(
      DEMO_IDS.coordinatorUserId,
      async (tx) => {
        const aLeads = await tx.query(`SELECT id FROM public.leads WHERE business_id = $1;`, [
          DEMO_IDS.businessId,
        ]);
        expect(aLeads.rows.length).toBeGreaterThan(0);

        // Attempt to self-escalate role from member -> owner is blocked by RLS
        const selfEscalate = await tx.query(
          `UPDATE public.business_memberships SET role = 'owner' WHERE user_id = $1 RETURNING id;`,
          [DEMO_IDS.coordinatorUserId]
        );
        expect(selfEscalate.rows).toHaveLength(0);
      },
      pg
    );

    await expect(
      updateBusinessProfileAndMessaging(
        {
          userId: DEMO_IDS.coordinatorUserId,
          businessId: DEMO_IDS.businessId,
          name: "Unauthorized Member Rename",
        },
        pg
      )
    ).rejects.toThrow(/Insufficient permissions/i);

    await expect(
      updateBusinessPhoneSettings(
        {
          userId: DEMO_IDS.coordinatorUserId,
          businessId: DEMO_IDS.businessId,
          destinationPhone: "+15035559999",
        },
        pg
      )
    ).rejects.toThrow(/Insufficient permissions/i);

    await pg.close();
  });
});
