import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST as voiceWebhook } from "@/app/api/webhooks/twilio/voice/route";
import { POST as consentWebhook } from "@/app/api/webhooks/twilio/consent/route";
import { POST as dialStatusWebhook } from "@/app/api/webhooks/twilio/dial-status/route";
import { POST as smsInboundWebhook } from "@/app/api/webhooks/twilio/sms-inbound/route";
import { POST as smsStatusWebhook } from "@/app/api/webhooks/twilio/sms-status/route";
import { computeTwilioWebhookSignature } from "@/modules/integrations/twilio/adapter";
import { getPg, withServiceRole } from "@/modules/db/pglite";
import { DEMO_IDS } from "@/modules/db/seed";

const FAKE_TEST_TOKEN = "unit_test_fake_hmac_key_only";
const FAKE_TEST_ENC_SECRET = "unit_test_only_32_byte_encryption_key_0001";

function buildSignedFormRequest(
  url: string,
  params: Record<string, string>,
  token = FAKE_TEST_TOKEN
): Request {
  const formBody = new URLSearchParams(params).toString();
  const sig = computeTwilioWebhookSignature(token, url, params);
  return new Request(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "x-twilio-signature": sig,
    },
    body: formBody,
  });
}

describe("Dormant Twilio webhooks, signature verification & idempotency fixtures", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.LEADRESCUE_PGDATA_DIR = "memory://";
    process.env.LIVE_CALLS_ENABLED = "false";
    process.env.LIVE_SMS_ENABLED = "false";
    process.env.GLOBAL_SMS_KILL_SWITCH = "true";
    process.env.COMMUNICATIONS_PROVIDER = "mock";
    process.env.TWILIO_AUTH_TOKEN = FAKE_TEST_TOKEN;
    process.env.PHONE_ENCRYPTION_SECRET = FAKE_TEST_ENC_SECRET;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("rejects all Twilio webhooks when dormant flags are in their default disabled state", async () => {
    const voiceUrl = "http://localhost:3000/api/webhooks/twilio/voice";
    const req = buildSignedFormRequest(voiceUrl, {
      CallSid: "CA_dormant_1",
      From: "+15035550160",
      To: "+15035550199",
    });

    const res = await voiceWebhook(req);
    expect(res.status).toBe(503);
    const json = await res.json();
    expect(json.error.code).toBe("LIVE_CALLS_DISABLED");
  });

  it("rejects forged or missing X-Twilio-Signature headers with 403", async () => {
    process.env.LIVE_CALLS_ENABLED = "true";
    const voiceUrl = "http://localhost:3000/api/webhooks/twilio/voice";

    const badReq = buildSignedFormRequest(
      voiceUrl,
      {
        CallSid: "CA_forged_1",
        From: "+15035550161",
        To: "+15035550199",
      },
      "wrong_attacker_token"
    );

    const res = await voiceWebhook(badReq);
    expect(res.status).toBe(403);
    const json = await res.json();
    expect(json.error.code).toBe("INVALID_WEBHOOK_SIGNATURE");
  });

  it("processes mocked signed voice -> consent -> dial-status -> inbound STOP webhooks idempotently without external network calls", async () => {
    await getPg();
    process.env.LIVE_CALLS_ENABLED = "true";
    process.env.LIVE_SMS_ENABLED = "true";
    process.env.GLOBAL_SMS_KILL_SWITCH = "false";

    // Disable quiet-hours window on the fixture business so this test is deterministic at any wall-clock hour
    await withServiceRole(async (tx) => {
      await tx.query(
        `UPDATE public.businesses SET quiet_hours_start = NULL, quiet_hours_end = NULL WHERE id = $1;`,
        [DEMO_IDS.businessId]
      );
    });

    // Note: DEMO_IDS.businessId is in 'demo' mode, so resolveCommunicationsProvider ALWAYS uses
    // MockCommunicationsProvider even while testing the Twilio webhook HTTP routes!
    const callSid = "CA_fixture_full_flow_01";
    const caller = "+15035550166";
    const tracking = "+15035550199";

    // Step 1: /voice webhook returns TwiML <Gather> prompt
    const voiceUrl = "http://localhost:3000/api/webhooks/twilio/voice";
    const voiceRes = await voiceWebhook(
      buildSignedFormRequest(voiceUrl, {
        CallSid: callSid,
        From: caller,
        To: tracking,
        CallStatus: "ringing",
      })
    );
    expect(voiceRes.status).toBe(200);
    const voiceXml = await voiceRes.text();
    expect(voiceXml).toContain("<Gather");
    expect(voiceXml).toContain("press 1");

    // Step 2: /consent webhook with Digits=1 records affirmative consent & returns <Dial>
    const consentUrl = "http://localhost:3000/api/webhooks/twilio/consent";
    const consentRes = await consentWebhook(
      buildSignedFormRequest(consentUrl, {
        CallSid: callSid,
        From: caller,
        To: tracking,
        Digits: "1",
      })
    );
    expect(consentRes.status).toBe(200);
    const dialXml = await consentRes.text();
    expect(dialXml).toContain("<Dial");
    expect(dialXml).toContain('record="do-not-record"');
    expect(dialXml).toContain("+15035550100"); // Decrypted destination phone

    // Step 3: /dial-status with no-answer creates 1 lead & 1 simulated message (and ignores duplicate replay!)
    const dialStatusUrl = "http://localhost:3000/api/webhooks/twilio/dial-status";
    const statusParams = {
      CallSid: callSid,
      From: caller,
      To: tracking,
      DialCallStatus: "no-answer",
      DialCallDuration: "0",
    };

    const dsRes1 = await dialStatusWebhook(buildSignedFormRequest(dialStatusUrl, statusParams));
    expect(dsRes1.status).toBe(200);

    // Duplicate retry from Twilio
    const dsRes2 = await dialStatusWebhook(buildSignedFormRequest(dialStatusUrl, statusParams));
    expect(dsRes2.status).toBe(200);

    const checkCounts = await withServiceRole(async (tx) => {
      const leads = await tx.query<{ id: string }>(
        `SELECT l.id FROM public.leads l
         JOIN public.calls c ON c.id = l.source_call_id
         WHERE c.provider_call_sid = $1;`,
        [callSid]
      );
      const msgs = await tx.query<{ id: string; provider_message_sid: string }>(
        `SELECT m.id, m.provider_message_sid FROM public.messages m
         JOIN public.conversations cv ON cv.id = m.conversation_id
         JOIN public.contacts ct ON ct.id = cv.contact_id
         WHERE ct.business_id = $1 AND ct.phone_number = $2;`,
        [DEMO_IDS.businessId, caller]
      );
      return {
        leadCount: leads.rows.length,
        msgCount: msgs.rows.length,
        outboundSid: msgs.rows[0]?.provider_message_sid,
      };
    });

    expect(checkCounts.leadCount).toBe(1);
    expect(checkCounts.msgCount).toBe(1);

    // Step 4: /sms-status updates outbound message delivery status
    const smsStatusUrl = "http://localhost:3000/api/webhooks/twilio/sms-status";
    const smsStatusRes = await smsStatusWebhook(
      buildSignedFormRequest(smsStatusUrl, {
        MessageSid: checkCounts.outboundSid!,
        MessageStatus: "delivered",
      })
    );
    expect(smsStatusRes.status).toBe(200);

    // Step 5: /sms-inbound with STOP suppresses contact permanently
    const smsInboundUrl = "http://localhost:3000/api/webhooks/twilio/sms-inbound";
    const stopRes = await smsInboundWebhook(
      buildSignedFormRequest(smsInboundUrl, {
        MessageSid: "SM_fixture_stop_01",
        From: caller,
        To: tracking,
        Body: "STOP",
      })
    );
    expect(stopRes.status).toBe(200);

    const contactSuppressed = await withServiceRole(async (tx) => {
      const res = await tx.query<{ is_suppressed: boolean }>(
        `SELECT is_suppressed FROM public.contacts WHERE business_id = $1 AND phone_number = $2;`,
        [DEMO_IDS.businessId, caller]
      );
      return res.rows[0]?.is_suppressed;
    });
    expect(contactSuppressed).toBe(true);
  });

  it("returns TwiML <Message> for inbound HELP and prevents consent flip on retried /consent webhook", async () => {
    await getPg();
    process.env.LIVE_CALLS_ENABLED = "true";
    process.env.LIVE_SMS_ENABLED = "true";
    process.env.GLOBAL_SMS_KILL_SWITCH = "false";
    process.env.NEXT_PUBLIC_APP_URL = "https://pilot.leadrescue.example";

    const callSid = "CA_fixture_consent_lock_02";
    const caller = "+15035550167";
    const tracking = "+15035550199";

    // Canonical signed URL uses NEXT_PUBLIC_APP_URL even if internal proxy request URL is http://127.0.0.1:3000
    const publicVoiceUrl = "https://pilot.leadrescue.example/api/webhooks/twilio/voice";
    const internalVoiceUrl = "http://127.0.0.1:3000/api/webhooks/twilio/voice";
    const voiceParams = { CallSid: callSid, From: caller, To: tracking, CallStatus: "ringing" };
    const voiceSig = computeTwilioWebhookSignature(FAKE_TEST_TOKEN, publicVoiceUrl, voiceParams);
    const voiceRes = await voiceWebhook(
      new Request(internalVoiceUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "x-twilio-signature": voiceSig,
        },
        body: new URLSearchParams(voiceParams).toString(),
      })
    );
    expect(voiceRes.status).toBe(200);

    // 1. Caller times out (no keypress -> not_requested)
    const publicConsentUrl = "https://pilot.leadrescue.example/api/webhooks/twilio/consent";
    const internalConsentUrl = "http://127.0.0.1:3000/api/webhooks/twilio/consent";
    const timeoutParams = { CallSid: callSid, From: caller, To: tracking, Digits: "" };
    const timeoutRes = await consentWebhook(
      new Request(internalConsentUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "x-twilio-signature": computeTwilioWebhookSignature(
            FAKE_TEST_TOKEN,
            publicConsentUrl,
            timeoutParams
          ),
        },
        body: new URLSearchParams(timeoutParams).toString(),
      })
    );
    expect(timeoutRes.status).toBe(200);

    // 2. Retried callback carrying Digits=1 must NOT flip consent from not_requested to granted
    const replayParams = { CallSid: callSid, From: caller, To: tracking, Digits: "1" };
    await consentWebhook(
      new Request(internalConsentUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "x-twilio-signature": computeTwilioWebhookSignature(
            FAKE_TEST_TOKEN,
            publicConsentUrl,
            replayParams
          ),
        },
        body: new URLSearchParams(replayParams).toString(),
      })
    );

    const savedConsentState = await withServiceRole(async (tx) => {
      const res = await tx.query<{ consent_state: string }>(
        `SELECT consent_state FROM public.calls WHERE provider_call_sid = $1;`,
        [callSid]
      );
      return res.rows[0]?.consent_state;
    });
    expect(savedConsentState).toBe("not_requested");

    // 3. Inbound HELP returns real TwiML <Message> payload so caller actually receives it
    const publicSmsInUrl = "https://pilot.leadrescue.example/api/webhooks/twilio/sms-inbound";
    const internalSmsInUrl = "http://127.0.0.1:3000/api/webhooks/twilio/sms-inbound";
    const helpParams = {
      MessageSid: "SM_fixture_help_01",
      From: caller,
      To: tracking,
      Body: "HELP",
    };
    const helpRes = await smsInboundWebhook(
      new Request(internalSmsInUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "x-twilio-signature": computeTwilioWebhookSignature(
            FAKE_TEST_TOKEN,
            publicSmsInUrl,
            helpParams
          ),
        },
        body: new URLSearchParams(helpParams).toString(),
      })
    );
    expect(helpRes.status).toBe(200);
    const helpXml = await helpRes.text();
    expect(helpXml).toContain("<Message>");
    expect(helpXml).toContain("Reply STOP to opt out");
  });

  it("still records inbound STOP during GLOBAL_SMS_KILL_SWITCH, suppresses HELP auto-reply, handles media-only MMS, enforces monotonic status, auto-suppresses 21610, and blocks forwarding loops", async () => {
    await getPg();
    process.env.LIVE_CALLS_ENABLED = "true";
    process.env.LIVE_SMS_ENABLED = "true";
    process.env.GLOBAL_SMS_KILL_SWITCH = "true";

    const tracking = "+15035550199";
    const callerKillSwitch = "+15035550171";
    const smsInboundUrl = "http://localhost:3000/api/webhooks/twilio/sms-inbound";
    const smsStatusUrl = "http://localhost:3000/api/webhooks/twilio/sms-status";

    // 1. Even with GLOBAL_SMS_KILL_SWITCH=true, inbound HELP must NOT emit outbound TwiML <Message>
    const helpDuringKillRes = await smsInboundWebhook(
      buildSignedFormRequest(smsInboundUrl, {
        MessageSid: "SM_kill_help_01",
        From: callerKillSwitch,
        To: tracking,
        Body: "HELP",
      })
    );
    expect(helpDuringKillRes.status).toBe(200);
    const helpKillXml = await helpDuringKillRes.text();
    expect(helpKillXml).not.toContain("<Message>");

    // 2. Even with GLOBAL_SMS_KILL_SWITCH=true, inbound STOP MUST succeed and suppress the contact
    const stopDuringKillRes = await smsInboundWebhook(
      buildSignedFormRequest(smsInboundUrl, {
        MessageSid: "SM_kill_stop_01",
        From: callerKillSwitch,
        To: tracking,
        Body: "STOP",
      })
    );
    expect(stopDuringKillRes.status).toBe(200);

    const suppressedUnderKill = await withServiceRole(async (tx) => {
      const r = await tx.query<{ is_suppressed: boolean }>(
        `SELECT is_suppressed FROM public.contacts WHERE business_id = $1 AND phone_number = $2;`,
        [DEMO_IDS.businessId, callerKillSwitch]
      );
      return r.rows[0]?.is_suppressed;
    });
    expect(suppressedUnderKill).toBe(true);

    // 3. Media-only MMS (photo with empty Body) is stored cleanly instead of rejected with 400
    const mmsCaller = "+15035550172";
    const mmsRes = await smsInboundWebhook(
      buildSignedFormRequest(smsInboundUrl, {
        MessageSid: "SM_mms_photo_01",
        From: mmsCaller,
        To: tracking,
        Body: "",
        NumMedia: "2",
      })
    );
    expect(mmsRes.status).toBe(200);

    const savedMms = await withServiceRole(async (tx) => {
      const r = await tx.query<{ body: string }>(
        `SELECT body FROM public.messages WHERE provider_message_sid = 'SM_mms_photo_01' LIMIT 1;`
      );
      return r.rows[0]?.body;
    });
    expect(savedMms).toContain("2 photo/media attachments");

    // 4. Out-of-order sms-status must NOT downgrade delivered -> sent, and ErrorCode=21610 auto-suppresses contact
    const statusCaller = "+15035550173";
    const seededMsgSid = "SM_monotonic_21610_01";
    await withServiceRole(async (tx) => {
      const ct = await tx.query<{ id: string }>(
        `INSERT INTO public.contacts (business_id, phone_number)
         VALUES ($1, $2)
         ON CONFLICT (business_id, phone_number) DO UPDATE SET is_suppressed = false
         RETURNING id;`,
        [DEMO_IDS.businessId, statusCaller]
      );
      const contactId = ct.rows[0]!.id;
      const cv = await tx.query<{ id: string }>(
        `INSERT INTO public.conversations (business_id, contact_id, status)
         VALUES ($1, $2, 'waiting_on_customer')
         RETURNING id;`,
        [DEMO_IDS.businessId, contactId]
      );
      await tx.query(
        `INSERT INTO public.messages (
           business_id, conversation_id, provider_message_sid, direction, body, delivery_status, segment_count
         ) VALUES ($1, $2, $3, 'outbound', 'Status test', 'queued', 1);`,
        [DEMO_IDS.businessId, cv.rows[0]!.id, seededMsgSid]
      );
    });

    // Delivered arrives first
    const delivRes = await smsStatusWebhook(
      buildSignedFormRequest(smsStatusUrl, {
        MessageSid: seededMsgSid,
        MessageStatus: "delivered",
      })
    );
    expect(delivRes.status).toBe(200);

    // Late out-of-order 'sent' must NOT downgrade 'delivered'
    const staleSentRes = await smsStatusWebhook(
      buildSignedFormRequest(smsStatusUrl, {
        MessageSid: seededMsgSid,
        MessageStatus: "sent",
      })
    );
    expect(staleSentRes.status).toBe(200);

    const statusAfterStale = await withServiceRole(async (tx) => {
      const r = await tx.query<{ delivery_status: string }>(
        `SELECT delivery_status FROM public.messages WHERE provider_message_sid = $1;`,
        [seededMsgSid]
      );
      return r.rows[0]?.delivery_status;
    });
    expect(statusAfterStale).toBe("delivered");

    // Carrier 21610 opt-out failure auto-suppresses the contact
    const carrierOptOutRes = await smsStatusWebhook(
      buildSignedFormRequest(smsStatusUrl, {
        MessageSid: seededMsgSid,
        MessageStatus: "undelivered",
        ErrorCode: "21610",
      })
    );
    expect(carrierOptOutRes.status).toBe(200);
    const carrierOptOutJson = await carrierOptOutRes.json();
    expect(carrierOptOutJson.data.carrierAutoSuppressed).toBe(true);

    const carrierSuppressed = await withServiceRole(async (tx) => {
      const r = await tx.query<{ is_suppressed: boolean; suppression_reason: string | null }>(
        `SELECT is_suppressed, suppression_reason FROM public.contacts WHERE business_id = $1 AND phone_number = $2;`,
        [DEMO_IDS.businessId, statusCaller]
      );
      return r.rows[0];
    });
    expect(carrierSuppressed?.is_suppressed).toBe(true);
    expect(carrierSuppressed?.suppression_reason).toContain("21610");

    // 5. Call-forwarding loop protection rejects destinationPhone === trackingPhoneNumber
    const { updateBusinessPhoneSettings } = await import("@/modules/businesses/service");
    await expect(
      updateBusinessPhoneSettings({
        userId: DEMO_IDS.ownerUserId,
        businessId: DEMO_IDS.businessId,
        destinationPhone: tracking,
      })
    ).rejects.toMatchObject({ code: "FORWARDING_LOOP_DETECTED", statusCode: 400 });
  });
});
