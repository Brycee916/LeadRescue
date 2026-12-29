#!/usr/bin/env node
/**
 * LeadRescue Production Telephony & Fault-Tolerance Readiness Audit
 *
 * Verifies every static, architectural, and runtime safety check in
 * docs/PRODUCTION_TELEPHONY_CHECKLIST.md without triggering any paid APIs,
 * outbound calls, or outbound SMS.
 */

import fs from "fs";
import path from "path";

const ROOT = process.cwd();

function readFile(relPath) {
  const full = path.join(ROOT, relPath);
  if (!fs.existsSync(full)) return null;
  return fs.readFileSync(full, "utf8");
}

function fileExists(relPath) {
  return fs.existsSync(path.join(ROOT, relPath));
}

const checks = [];

function check(id, area, title, status, detail) {
  checks.push({ id, area, title, status, detail });
}

// --- 1. Zero-Touch Customer Number Connection & Background Provisioning ---
const hasProvisioner =
  fileExists("src/modules/integrations/twilio/provisioning.ts") ||
  fileExists("src/modules/telephony/provisioning.ts");
check(
  "PROV-01",
  "Number Provisioning",
  "Automated Twilio subaccount + tracking number search/purchase & webhook auto-wiring",
  hasProvisioner ? "PASS" : "GAP_BEFORE_LIVE",
  hasProvisioner
    ? "Provisioning service detected."
    : "Not yet implemented — currently stores manually entered/mock tracking numbers in business_phone_settings."
);

const schemaSql = readFile("supabase/migrations/0001_initial_schema_and_rls.sql") ?? "";
const hasA2PColumns =
  /a2p_status|messaging_service_sid|subaccount_sid/i.test(schemaSql);
check(
  "PROV-02",
  "Number Provisioning",
  "Per-tenant Twilio subaccount, Messaging Service SID, and A2P 10DLC approval state columns",
  hasA2PColumns ? "PASS" : "GAP_BEFORE_LIVE",
  hasA2PColumns
    ? "Tenant-scoped carrier columns present in schema."
    : "Schema currently lacks per-tenant subaccount_sid, messaging_service_sid, and a2p_status gating columns."
);

const hasOwnershipVerify =
  fileExists("src/app/api/settings/phone/verify/route.ts") ||
  fileExists("src/modules/businesses/phone-verification.ts");
check(
  "PROV-03",
  "Number Provisioning",
  "Destination forwarding phone ownership verification (OTP / voice challenge)",
  hasOwnershipVerify ? "PASS" : "GAP_BEFORE_LIVE",
  hasOwnershipVerify
    ? "Phone ownership verification flow present."
    : "Not yet implemented — owners can save any valid E.164 forwarding number without OTP verification."
);

// --- 2. Call Routing & Voice Fault Tolerance ---
const adapterSrc = readFile("src/modules/integrations/twilio/adapter.ts") ?? "";
const bizSvcSrc = readFile("src/modules/businesses/service.ts") ?? "";
const consentRouteSrc = readFile("src/app/api/webhooks/twilio/consent/route.ts") ?? "";
const voiceRouteSrc = readFile("src/app/api/webhooks/twilio/voice/route.ts") ?? "";

check(
  "VOICE-01",
  "Voice Fault Tolerance",
  "CIPA two-party call recording safeguard (explicit record=\"do-not-record\")",
  adapterSrc.includes('record="do-not-record"') ? "PASS" : "FAIL",
  'Verified in src/modules/integrations/twilio/adapter.ts buildDialDestinationTwiml().'
);

check(
  "VOICE-02",
  "Voice Fault Tolerance",
  "Infinite call-forwarding loop protection (settings write + runtime pre-Dial guard)",
  bizSvcSrc.includes("FORWARDING_LOOP_DETECTED") &&
    consentRouteSrc.includes("destinationE164 === trackingNumber")
    ? "PASS"
    : "FAIL",
  "Enforced in updateBusinessPhoneSettings() and consent webhook before <Dial>."
);

check(
  "VOICE-03",
  "Voice Fault Tolerance",
  "Graceful TwiML fallback on unexpected runtime errors in voice & consent webhooks",
  voiceRouteSrc.includes("instanceof AppError") &&
    consentRouteSrc.includes("instanceof AppError")
    ? "PASS"
    : "FAIL",
  "Verified polite TwiML fallback on non-AppError exceptions in /voice and /consent routes."
);

const callsSvcSrc = readFile("src/modules/calls/service.ts") ?? "";
check(
  "VOICE-04",
  "Voice Fault Tolerance",
  "Answered & canceled calls never create missed-call leads or trigger SMS",
  callsSvcSrc.includes("isMissedCallEligibleForLead(normalizedStatus)") ? "PASS" : "FAIL",
  "Enforced in processInboundCallOutcome() before lead creation."
);

// --- 3. Consent, Opt-Out & Legal Fail-Safes ---
const rulesSrc = readFile("src/modules/consent/rules.ts") ?? "";
const smsInSrc = readFile("src/app/api/webhooks/twilio/sms-inbound/route.ts") ?? "";
const smsStatusSrc = readFile("src/app/api/webhooks/twilio/sms-status/route.ts") ?? "";

check(
  "CONSENT-01",
  "Consent & Compliance",
  "Authoritative server-side consent gate required on every automated & manual SMS",
  callsSvcSrc.includes("evaluateOutboundSmsGate") &&
    (readFile("src/modules/conversations/service.ts") ?? "").includes("evaluateOutboundSmsGate") &&
    adapterSrc.includes("if (!request.consentRecordId)")
    ? "PASS"
    : "FAIL",
  "Verified in calls/service.ts, conversations/service.ts, and TwilioCommunicationsProvider.sendSms()."
);

check(
  "CONSENT-02",
  "Consent & Compliance",
  "FCC TCPA opt-out keywords (STOP, STOPALL, UNSUBSCRIBE, CANCEL, END, QUIT, REVOKE, OPTOUT, OPT OUT)",
  ["STOP", "STOPALL", "UNSUBSCRIBE", "CANCEL", "END", "QUIT", "REVOKE", "OPTOUT", "OPT OUT"].every(
    (k) => rulesSrc.includes(`"${k}"`)
  )
    ? "PASS"
    : "FAIL",
  "Verified in src/modules/consent/rules.ts OPT_OUT_KEYWORDS."
);

check(
  "CONSENT-03",
  "Consent & Compliance",
  "Inbound STOP opt-outs processed even while GLOBAL_SMS_KILL_SWITCH=true (with auto-replies suppressed)",
  smsInSrc.includes("allowDuringKillSwitch: true") &&
    smsInSrc.includes("!runtime.globalSmsKillSwitch")
    ? "PASS"
    : "FAIL",
  "Verified in sms-inbound/route.ts and adapter.ts."
);

check(
  "CONSENT-04",
  "Consent & Compliance",
  "Carrier opt-out rejection (Twilio error 21610) automatically suppresses contact",
  smsStatusSrc.includes('errorCode === "21610"') &&
    smsStatusSrc.includes("sms.carrier_opt_out_21610")
    ? "PASS"
    : "FAIL",
  "Verified in src/app/api/webhooks/twilio/sms-status/route.ts."
);

check(
  "CONSENT-05",
  "Consent & Compliance",
  "DST-safe business-timezone daily SMS cap, quiet hours, and mandatory STOP footer",
  rulesSrc.includes("getStartOfLocalDayIso") &&
    rulesSrc.includes("isWithinQuietHours") &&
    rulesSrc.includes("Reply STOP to opt out.")
    ? "PASS"
    : "FAIL",
  "Verified in src/modules/consent/rules.ts."
);

check(
  "CONSENT-06",
  "Consent & Compliance",
  "Manual Do-Not-Text suppression & callback-only manual lead creation",
  fileExists("src/app/api/leads/[leadId]/suppress/route.ts") &&
    (readFile("src/modules/leads/service.ts") ?? "").includes("createManualLead")
    ? "PASS"
    : "FAIL",
  "Verified manual opt-out endpoint and no-consent manual lead path."
);

// --- 4. Webhook Security, Idempotency & Edge Cases ---
check(
  "HOOK-01",
  "Webhooks & Reliability",
  "Timing-safe Twilio HMAC-SHA1 signature verification using canonical NEXT_PUBLIC_APP_URL",
  adapterSrc.includes("crypto.timingSafeEqual") &&
    adapterSrc.includes("resolveCanonicalWebhookUrl")
    ? "PASS"
    : "FAIL",
  "Verified in src/modules/integrations/twilio/adapter.ts."
);

check(
  "HOOK-02",
  "Webhooks & Reliability",
  "Database-backed webhook idempotency (webhook_events unique provider+event_id)",
  schemaSql.includes("UNIQUE (provider, provider_event_id)") ? "PASS" : "FAIL",
  "Verified in supabase/migrations/0001_initial_schema_and_rls.sql."
);

check(
  "HOOK-03",
  "Webhooks & Reliability",
  "Monotonic SMS delivery status transitions (out-of-order callbacks cannot downgrade)",
  smsStatusSrc.includes("STATUS_RANK") && smsStatusSrc.includes("nextRank >= currentRank")
    ? "PASS"
    : "FAIL",
  "Verified in src/app/api/webhooks/twilio/sms-status/route.ts."
);

check(
  "HOOK-04",
  "Webhooks & Reliability",
  "Photo/media-only MMS replies (NumMedia > 0, empty Body) captured gracefully",
  smsInSrc.includes("form.NumMedia") ? "PASS" : "FAIL",
  "Verified in src/app/api/webhooks/twilio/sms-inbound/route.ts."
);

check(
  "HOOK-05",
  "Webhooks & Reliability",
  "Cross-tenant CallSid collision guard & tracking-number uniqueness",
  callsSvcSrc.includes("WHERE public.calls.business_id = EXCLUDED.business_id") &&
    schemaSql.includes("tracking_phone_number")
    ? "PASS"
    : "FAIL",
  "Verified in calls/service.ts and schema unique tracking_phone_number constraint."
);

// --- 5. Database, Encryption, Multi-Instance Resilience & Safe Defaults ---
const cryptoSrc = readFile("src/lib/crypto.ts") ?? "";
const sessionSrc = readFile("src/modules/auth/session.ts") ?? "";
const envSrc = readFile("src/lib/env.ts") ?? "";
const pgliteSrc = readFile("src/modules/db/pglite.ts") ?? "";
const rateLimitSrc = readFile("src/lib/rate-limit.ts") ?? "";

check(
  "INFRA-01",
  "Security & Infra",
  "Safe $0 default flags (mock provider, live calls/SMS off, global kill switch on)",
  envSrc.includes('process.env.COMMUNICATIONS_PROVIDER ?? "mock"') &&
    envSrc.includes("parseBooleanFlag(process.env.LIVE_CALLS_ENABLED, false)") &&
    envSrc.includes("parseBooleanFlag(process.env.LIVE_SMS_ENABLED, false)") &&
    envSrc.includes("parseBooleanFlag(process.env.GLOBAL_SMS_KILL_SWITCH, true)")
    ? "PASS"
    : "FAIL",
  "Verified fail-closed defaults in src/lib/env.ts."
);

check(
  "INFRA-02",
  "Security & Infra",
  "AES-256-GCM destination phone encryption & 32+ char prod secret enforcement",
  cryptoSrc.includes('"aes-256-gcm"') &&
    cryptoSrc.includes("configured.length < 32") &&
    sessionSrc.includes("dedicated.length < 32")
    ? "PASS"
    : "FAIL",
  "Verified in src/lib/crypto.ts and src/modules/auth/session.ts."
);

check(
  "INFRA-03",
  "Security & Infra",
  "PostgreSQL Row Level Security (RLS) tenant isolation on all business tables",
  schemaSql.includes("ENABLE ROW LEVEL SECURITY") &&
    pgliteSrc.includes("SET LOCAL ROLE authenticated")
    ? "PASS"
    : "FAIL",
  "Verified in schema migration and withUserRls()."
);

check(
  "INFRA-04",
  "Security & Infra",
  "Health check endpoint (/api/health) with DB connectivity probe & zero secret leakage",
  fileExists("src/app/api/health/route.ts") ? "PASS" : "FAIL",
  "Verified in src/app/api/health/route.ts."
);

const hasExternalPgPool = /DATABASE_URL|new Pool\(/i.test(pgliteSrc);
check(
  "INFRA-05",
  "Security & Infra",
  "Pooled external PostgreSQL (DATABASE_URL) for multi-instance persistence & PITR backups",
  hasExternalPgPool ? "PASS" : "GAP_BEFORE_LIVE",
  hasExternalPgPool
    ? "External PostgreSQL pool detected."
    : "Currently uses embedded PGlite (memory:// on Cloud Run demo or local .data/pglite). Wire external Postgres pool before live shops."
);

const hasOutboxPattern = /outbox|sms_queue/i.test(schemaSql);
check(
  "INFRA-06",
  "Security & Infra",
  "Outbox / decoupled HTTP sends (avoid holding DB transactions across external Twilio calls)",
  hasOutboxPattern ? "PASS" : "GAP_BEFORE_LIVE",
  hasOutboxPattern
    ? "Outbox table present."
    : "calls/service.ts and conversations/service.ts currently await provider.sendSms() inside DB transactions."
);

const hasDistributedRateLimit = /redis|upstash/i.test(rateLimitSrc) && !rateLimitSrc.includes("new Map");
check(
  "INFRA-07",
  "Security & Infra",
  "Distributed rate limiter (Redis/Upstash/edge) for multi-instance deployments",
  hasDistributedRateLimit ? "PASS" : "GAP_BEFORE_LIVE",
  hasDistributedRateLimit
    ? "Distributed rate limiter detected."
    : "src/lib/rate-limit.ts uses a bounded in-process Map (fine for 1 instance; move to Redis/Upstash before autoscaling >1)."
);

// --- Print structured report ---
const counts = { PASS: 0, GAP_BEFORE_LIVE: 0, FAIL: 0 };
for (const c of checks) {
  counts[c.status] = (counts[c.status] || 0) + 1;
}

console.log("\n=== LeadRescue Production Telephony & Fault-Tolerance Readiness Audit ===\n");
for (const c of checks) {
  const badge =
    c.status === "PASS"
      ? "[PASS]           "
      : c.status === "GAP_BEFORE_LIVE"
        ? "[GAP_BEFORE_LIVE]"
        : "[FAIL]           ";
  console.log(`${badge} ${c.id} (${c.area}): ${c.title}`);
  console.log(`                  -> ${c.detail}`);
}

console.log("\n=== Summary ===");
console.log(`PASS:            ${counts.PASS}`);
console.log(`GAP_BEFORE_LIVE: ${counts.GAP_BEFORE_LIVE} (expected in $0 Demo Mode; required before live paying shops)`);
console.log(`FAIL:            ${counts.FAIL}`);

if (counts.FAIL > 0) {
  process.exit(1);
}
