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
});
