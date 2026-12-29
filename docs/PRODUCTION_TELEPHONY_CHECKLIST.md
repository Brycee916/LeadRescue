# LeadRescue — Production Telephony, Automated Number Connection & Fault-Tolerance Checklist

> **Purpose:** Engineering checklist, fault-tolerance architecture, and live codebase audit for taking LeadRescue from **\$0 Demo Mode** to **zero-touch production telephony** where plumbing business owners connect their own phone number inside the app and all routing, webhooks, carrier checks, and legal fail-safes run automatically in the background.
>
> **Important Notice:** Software guardrails in LeadRescue support Federal (FCC/TCPA) and California (CIPA/CCPA/CalOPPA) communications safeguards, but **do not constitute legal advice or guarantee legal compliance**. Have legal counsel review your final consent prompt, policy pages, and carrier registration before texting real consumers.

---

## Executive Audit Summary (Verified Against Current Repo)

Run `npm run check:prod-readiness` and `npm test` at any time to re-verify every automated check below.

| Category | Checks | Verified Passing | Fixed in This Audit | Required Before Live Paying Shops |
| --- | :---: | :---: | :---: | :---: |
| 1. Zero-Touch Background Number Connection | 3 | 0 | 0 | **3** (`PROV-01` – `PROV-03`) |
| 2. Call Routing & Voice Fault Tolerance | 4 | 4 | 2 (`VOICE-02`, `VOICE-03`) | 0 |
| 3. Consent, Opt-Out & Legal Fail-Safes | 6 | 6 | 2 (`CONSENT-03`, `CONSENT-04`) | 0 |
| 4. Webhook Security, Idempotency & Edge Cases | 5 | 5 | 2 (`HOOK-03`, `HOOK-04`) | 0 |
| 5. Database, Secrets & Multi-Instance Resilience | 7 | 4 | 0 | **3** (`INFRA-05` – `INFRA-07`) |
| **Total Automated Checks** | **25** | **19 PASS** | **6 hardened & tested** | **6 pre-live engineering items** |

---

## 1. Zero-Touch Customer Number Connection (Background Provisioning)

**Goal:** A plumbing shop owner should **never** create a Twilio account, copy API keys, or configure webhook URLs. Inside **Settings → Phone & Number Setup**, the owner enters:
1. Their existing shop/cell forwarding number (the phone they answer),
2. Their preferred local area code (for their dedicated LeadRescue tracking number), and
3. Their legal business info (EIN, legal name, street address, website) for US A2P 10DLC carrier approval.

Everything else must happen automatically on the server with atomic rollback and clear status states (`not_started` → `verifying_owner_phone` → `provisioning_number` → `a2p_pending` → `voice_live_sms_pending` → `live` | `attention_required`).

### Required Background Provisioning Checks

- [ ] **`PROV-01` Automated Subaccount, Number Purchase & Webhook Wiring** — *Status: `GAP_BEFORE_LIVE`*
  - **What the server must do automatically:**
    1. Create an isolated **Twilio Subaccount** per tenant (clean billing attribution, per-shop suspension, blast-radius isolation) or isolate via per-tenant Messaging Service.
    2. Search `AvailablePhoneNumbers/US/Local` matching the shop's area code (with automatic fallback to nearby state area codes if local inventory is empty), requiring both `VoiceEnabled=true` and `SmsEnabled=true`.
    3. Purchase the tracking number with an idempotency key (`business_id`) so double-clicks or retries never buy two numbers.
    4. Automatically register **all 5 webhook URLs** on the purchased number + Messaging Service:
       - `VoiceUrl`: `https://<APP_DOMAIN>/api/webhooks/twilio/voice` (`POST`)
       - `VoiceFallbackUrl`: static TwiML / backup endpoint that apologizes cleanly or rings a safe fallback if the primary app is unreachable
       - `SmsUrl`: `https://<APP_DOMAIN>/api/webhooks/twilio/sms-inbound` (`POST`)
       - `SmsFallbackUrl`: static empty `<Response/>` fallback
       - `StatusCallback`: `https://<APP_DOMAIN>/api/webhooks/twilio/sms-status` (`POST`)
    5. Run an automatic post-purchase **self-test** confirming the purchased SID matches the `business_phone_settings` record and the HTTPS webhook endpoints return expected responses.
    6. **Rollback / cleanup on failure:** If DB persistence fails after buying a number, automatically log the orphaned SID to an alert/reconciliation table (or release the number) so the platform never leaks monthly number rentals.

- [ ] **`PROV-02` Per-Tenant Carrier & A2P 10DLC Compliance Gate** — *Status: `GAP_BEFORE_LIVE`*
  - **Why this is mandatory:** US carriers block unregistered 10DLC application-to-person texts with Twilio error **`30034`**. Currently `src/modules/integrations/twilio/adapter.ts` reads a single global `TWILIO_MESSAGING_SERVICE_SID`.
  - **Schema & gate changes required:**
    - Add columns to `public.business_phone_settings`: `twilio_subaccount_sid`, `twilio_number_sid`, `twilio_messaging_service_sid`, `a2p_brand_sid`, `a2p_campaign_sid`, `a2p_status` (`not_submitted | pending | approved | rejected`), and `forwarding_verified_at`.
    - **Voice-first progressive activation:** Allow call forwarding + missed-call lead capture immediately once the tracking number is provisioned and forwarding is verified, while keeping automated outbound SMS **strictly locked** until `a2p_status === 'approved'`.
    - Add `a2p_status !== 'approved'` as a hard block inside `evaluateOutboundSmsGate()` for `live` businesses.
    - Poll or receive Twilio TrustHub / A2P status webhooks to flip `a2p_status` automatically and notify the shop owner in-app when SMS is ready.

- [ ] **`PROV-03` Destination Forwarding Number Ownership Verification (OTP / Voice Pin)** — *Status: `GAP_BEFORE_LIVE`*
  - **Why this is mandatory:** Without verifying that the shop owner actually controls the forwarding destination number, a bad actor (or a typo) could forward incoming calls to a stranger's phone or a hospital/emergency number.
  - **What the server must do:**
    - Send a 6-digit verification challenge (voice call or verified OTP) to the entered `destinationPhone` before activating live call forwarding.
    - Block toll-free / short-code / emergency (`911`, `411`, `988`) / premium (`900`) numbers via strict `libphonenumber-js` type validation.
    - Store `forwarding_verified_at` and re-require verification whenever the destination number changes.
    - Provide clear carrier-specific call-forwarding instructions (AT&T, Verizon, T-Mobile, RingCentral, Grasshopper) if the shop chooses conditional forwarding (`*71` / `*92`) from their existing published number into their LeadRescue tracking number.

---

## 2. Call Routing & Voice Fault Tolerance

**Goal:** A real homeowner with a burst pipe must **never** hit an infinite call loop, a dead-air hang, an unlawful unconsented call recording, or an ugly carrier error message.

- [x] **`VOICE-01` California CIPA Two-Party Recording Safeguard (`record="do-not-record"`)** — *Status: `PASS`*
  - **Verified in:** `src/modules/integrations/twilio/adapter.ts` (`buildDialDestinationTwiml`).
  - Explicitly sets `record="do-not-record"` on every `<Dial>` TwiML verb so calls are never silently recorded without two-party consent (CA Penal Code §§ 632 / 632.7).

- [x] **`VOICE-02` Infinite Call-Forwarding Loop Protection** — *Status: `PASS` (Hardened & Tested in This Audit)*
  - **Verified in:** `src/modules/businesses/service.ts` (`updateBusinessPhoneSettings`) & `src/app/api/webhooks/twilio/consent/route.ts`.
  - Rejects saving `destinationPhone === trackingPhoneNumber` with HTTP `400 FORWARDING_LOOP_DETECTED` (including when only the tracking number is updated against an existing encrypted destination).
  - Re-checks `destinationE164 === trackingNumber` at runtime right before emitting `<Dial>` TwiML.

- [x] **`VOICE-03` Graceful TwiML Fallback on Unexpected Voice/Consent Errors** — *Status: `PASS` (Hardened & Tested in This Audit)*
  - **Verified in:** `src/app/api/webhooks/twilio/voice/route.ts` & `src/app/api/webhooks/twilio/consent/route.ts`.
  - Strict `AppError` security/safety rejections (`403 INVALID_WEBHOOK_SIGNATURE`, `503 LIVE_CALLS_DISABLED`, `404 TRACKING_NUMBER_UNASSIGNED`) remain fail-closed HTTP errors.
  - Unexpected internal exceptions after signature validation return valid XML TwiML (`<Say>We are experiencing a temporary phone issue. Please call back shortly.</Say><Hangup/>`) instead of raw JSON 500 that triggers Twilio's harsh application error prompt.
  - **Operational companion (when wiring Twilio):** Also set Twilio's `VoiceFallbackUrl` on each tracking number to a static TwiML Bin so even a full hosting outage plays a clean message.

- [x] **`VOICE-04` Answered & Canceled Call Filtering** — *Status: `PASS`*
  - **Verified in:** `src/modules/calls/service.ts` (`isMissedCallEligibleForLead`) & `tests/integration/workflow-and-rls.test.ts`.
  - `answered`, `completed`, `in_progress`, `canceled`, and `unknown` outcomes log to Call History without creating a missed-call lead or sending a missed-call SMS.
  - Only `no_answer`, `busy`, and `failed` create a lead (at most 1 lead per `source_call_id` via DB `UNIQUE` constraint).

---

## 3. Consent, Opt-Out & Legal Fail-Safes (Federal TCPA + California)

**Goal:** Zero unsolicited texts, instant irreversible opt-out honoring even during emergencies, and tamper-evident audit trails.

- [x] **`CONSENT-01` Authoritative Server-Side Consent Gate on Every Send** — *Status: `PASS`*
  - **Verified in:** `src/modules/consent/rules.ts` (`evaluateOutboundSmsGate`), `src/modules/calls/service.ts`, `src/modules/conversations/service.ts`, and `src/modules/integrations/twilio/adapter.ts` (`TwilioCommunicationsProvider.sendSms`).
  - A missed call alone (`not_requested` / `unknown` / `declined` / `revoked`) **never** sends SMS.
  - Both automated follow-ups AND manual staff replies pass through `evaluateOutboundSmsGate`, and the Twilio adapter independently refuses to send without a non-null `consentRecordId`.
  - Retried `/consent` callbacks cannot flip a `not_requested` call to `granted_service_followup` (tested in `tests/integration/twilio-webhooks.test.ts`).

- [x] **`CONSENT-02` FCC TCPA Opt-Out Keywords ("Any Reasonable Means")** — *Status: `PASS`*
  - **Verified in:** `src/modules/consent/rules.ts` (`OPT_OUT_KEYWORDS`).
  - Recognizes `STOP`, `STOPALL`, `UNSUBSCRIBE`, `CANCEL`, `END`, `QUIT`, `REVOKE`, `OPTOUT`, and `OPT OUT` (case-insensitive, punctuation-trimmed).
  - Permanently sets `contacts.is_suppressed = true`, revokes active `consent_records`, closes the conversation, and logs `sms.opt_out_stop`.

- [x] **`CONSENT-03` Inbound `STOP` Always Honored Even During `GLOBAL_SMS_KILL_SWITCH`** — *Status: `PASS` (Hardened & Tested in This Audit)*
  - **Verified in:** `src/modules/integrations/twilio/adapter.ts` (`allowDuringKillSwitch`), `src/app/api/webhooks/twilio/sms-inbound/route.ts`, and `tests/integration/twilio-webhooks.test.ts`.
  - If an operator activates `GLOBAL_SMS_KILL_SWITCH=true` during an incident to halt *outbound* texts, signed inbound `STOP` webhooks are **still processed and persisted** so opt-outs are never lost — while any outbound TwiML `<Message>` auto-reply (such as `HELP`) is strictly suppressed until the kill switch is cleared.

- [x] **`CONSENT-04` Carrier Opt-Out Auto-Suppression (Twilio Error `21610`)** — *Status: `PASS` (Hardened & Tested in This Audit)*
  - **Verified in:** `src/app/api/webhooks/twilio/sms-status/route.ts` & `tests/integration/twilio-webhooks.test.ts`.
  - If a recipient previously opted out at the carrier/Twilio layer and Twilio reports `ErrorCode=21610` (*Attempt to send to unsubscribed recipient*), LeadRescue automatically marks the contact `is_suppressed = true`, revokes active consent, and writes an audit event (`sms.carrier_opt_out_21610`).

- [x] **`CONSENT-05` DST-Safe Business-Timezone Daily Caps, Quiet Hours & STOP Footer** — *Status: `PASS`*
  - **Verified in:** `src/modules/consent/rules.ts` (`getStartOfLocalDayIso`, `isWithinQuietHours`, `renderServiceFollowupTemplate`) & `tests/unit/domain-rules.test.ts`.
  - Daily SMS caps calculate midnight accurately across Daylight Saving Time transitions in the business's IANA timezone, capped at `min(business.daily_sms_cap, MAX_SMS_PER_BUSINESS_PER_DAY)`.
  - Quiet hours default to `21:00`–`08:00` local business time for automated follow-ups.
  - Every rendered automated template automatically appends `Reply STOP to opt out.` if missing.

- [x] **`CONSENT-06` Manual Do-Not-Text Suppression & Callback-Only Manual Leads** — *Status: `PASS`*
  - **Verified in:** `src/app/api/leads/[leadId]/suppress/route.ts`, `src/modules/leads/service.ts` (`suppressLeadContact`, `createManualLead`), and `tests/integration/workflow-and-rls.test.ts`.
  - Staff can immediately mark verbal/phone opt-outs as Do-Not-Text (supporting FCC "any reasonable means" revocation).
  - Manually added leads (`+ Add Lead`) never grant SMS consent (`not_requested`) and remain callback-only.

---

## 4. Webhook Security, Idempotency & Real-World Messaging Edge Cases

**Goal:** Zero forged webhooks, zero duplicate texts on carrier retries, zero corrupted status timelines, and zero dropped customer photo replies.

- [x] **`HOOK-01` Timing-Safe Twilio HMAC-SHA1 Signature Verification + Canonical HTTPS URL** — *Status: `PASS`*
  - **Verified in:** `src/modules/integrations/twilio/adapter.ts` (`verifyTwilioWebhookSignature`, `resolveCanonicalWebhookUrl`).
  - Uses `crypto.timingSafeEqual` and computes the signed URL from configured `NEXT_PUBLIC_APP_URL` (never trusting spoofable `Host` headers behind reverse proxies/Cloud Run TLS termination).

- [x] **`HOOK-02` Database-Backed Webhook Idempotency** — *Status: `PASS`*
  - **Verified in:** `supabase/migrations/0001_initial_schema_and_rls.sql` (`UNIQUE (provider, provider_event_id)` on `public.webhook_events`) and all webhook handlers.
  - Duplicate Twilio retries are ignored cleanly without creating duplicate leads, duplicate calls, or duplicate outbound texts.

- [x] **`HOOK-03` Monotonic SMS Delivery Status State Machine** — *Status: `PASS` (Hardened & Tested in This Audit)*
  - **Verified in:** `src/app/api/webhooks/twilio/sms-status/route.ts` (`STATUS_RANK`) & `tests/integration/twilio-webhooks.test.ts`.
  - Out-of-order Twilio status webhooks (e.g., `delivered` arriving before `sent` or `queued`) can never downgrade a terminal delivery status.

- [x] **`HOOK-04` Photo / Media-Only MMS Reply Handling** — *Status: `PASS` (Hardened & Tested in This Audit)*
  - **Verified in:** `src/app/api/webhooks/twilio/sms-inbound/route.ts` & `tests/integration/twilio-webhooks.test.ts`.
  - Plumbing customers frequently text a photo of a broken pipe with no caption (`NumMedia > 0`, `Body === ""`). LeadRescue captures this cleanly (`[Customer sent N photo/media attachment(s)]`) instead of rejecting it with HTTP 400.

- [x] **`HOOK-05` Cross-Tenant CallSid Isolation & Tracking Number Uniqueness** — *Status: `PASS`*
  - **Verified in:** `src/modules/calls/service.ts` (`WHERE public.calls.business_id = EXCLUDED.business_id`), `src/modules/integrations/twilio/adapter.ts` (`resolveBusinessByTwilioTrackingNumber`), and `supabase/migrations/0001_initial_schema_and_rls.sql`.
  - Tenant resolution uses strictly the called `tracking_phone_number` in DB (never client query params), and one tenant cannot overwrite another tenant's call record.

---

## 5. Database, Secrets, Multi-Instance Resilience & Observability

**Goal:** Survive container restarts, traffic spikes, provider slowdowns, and incidents with zero data loss and zero secret leakage.

- [x] **`INFRA-01` Safe \$0 Fail-Closed Default Flags** — *Status: `PASS`*
  - **Verified in:** `src/lib/env.ts`.
  - Defaults to `COMMUNICATIONS_PROVIDER=mock`, `LIVE_CALLS_ENABLED=false`, `LIVE_SMS_ENABLED=false`, `GLOBAL_SMS_KILL_SWITCH=true`, `MAX_SMS_PER_BUSINESS_PER_DAY=25`.

- [x] **`INFRA-02` AES-256-GCM Phone Encryption & 32+ Char Production Secrets Enforcement** — *Status: `PASS`*
  - **Verified in:** `src/lib/crypto.ts` & `src/modules/auth/session.ts`.
  - Refuses to boot live/hosted deployments (`REQUIRE_PROD_SECRETS=true`, `LIVE_CALLS_ENABLED=true`, `LIVE_SMS_ENABLED=true`, or Supabase configured) unless `PHONE_ENCRYPTION_SECRET` and `SESSION_SECRET` are configured with 32+ characters.
  - Never returns raw destination phone ciphertext to the browser (`[encrypted]` masked in API responses).

- [x] **`INFRA-03` PostgreSQL Row Level Security (RLS) Multi-Tenant Isolation** — *Status: `PASS`*
  - **Verified in:** `supabase/migrations/0001_initial_schema_and_rls.sql`, `src/modules/db/pglite.ts`, and `tests/integration/workflow-and-rls.test.ts`.
  - Every authenticated user query runs under `SET LOCAL ROLE authenticated` with `request.jwt.claim.sub`, preventing cross-business reads/writes and blocking `member` role from mutating business/phone/integration settings.

- [x] **`INFRA-04` Operational Health Endpoint (`/api/health`)** — *Status: `PASS`*
  - **Verified in:** `src/app/api/health/route.ts`.
  - Verifies live DB query connectivity (`SELECT 1`), reports safe boolean runtime flags only, returns `200`/`503` with `Cache-Control: no-store`, and exposes zero PII or secrets.

- [ ] **`INFRA-05` Pooled External PostgreSQL (`DATABASE_URL`) + Automated Backups** — *Status: `GAP_BEFORE_LIVE`*
  - **Current state:** `src/modules/db/pglite.ts` runs embedded PGlite (`memory://` on Cloud Run demo or local `.data/pglite` on disk).
  - **Required before live shops:**
    - Add a `pg.Pool` backend in `src/modules/db/` activated when `DATABASE_URL` is configured (supporting Supabase Transaction/Session Pooler or Cloud SQL Postgres) while keeping PGlite for `$0` local dev/tests.
    - Enable daily automated backups + Point-in-Time Recovery (PITR) and verify a restore drill.
    - Store `SESSION_SECRET`, `PHONE_ENCRYPTION_SECRET`, `TWILIO_AUTH_TOKEN`, and `DATABASE_URL` in Google Secret Manager (never plaintext env vars in production).

- [ ] **`INFRA-06` Decoupled Outbox Pattern for Outbound Twilio HTTP Calls** — *Status: `GAP_BEFORE_LIVE`*
  - **Current state:** `processInboundCallOutcome()` (`src/modules/calls/service.ts`) and `sendManualConversationMessage()` (`src/modules/conversations/service.ts`) call `await provider.sendSms(...)` *inside* an open database transaction.
  - **Why this matters at scale:** A slow 10-second Twilio API response holds a Postgres connection/lock open, and if Twilio succeeds right before a DB timeout/rollback, the SMS is sent without a persisted `messages` row.
  - **Required before multi-shop live traffic:**
    1. Transaction 1: Verify consent gate + reserve daily cap + insert `messages` row with `delivery_status = 'queued'` (with an idempotency key) → **COMMIT**.
    2. Outside transaction: Call Twilio `Messages.json` (with 10s timeout and bounded retry only on network/5xx before SID issuance — never blind-retry unknown timeouts without checking Twilio).
    3. Transaction 2: Update `messages` row with `provider_message_sid`, `delivery_status`, and any `error_code`.

- [ ] **`INFRA-07` Distributed Rate Limiting & Production Observability/Alerting** — *Status: `GAP_BEFORE_LIVE`*
  - **Current state:** `src/lib/rate-limit.ts` uses an in-process `Map` (effective on 1 instance, bypassed across multiple autoscale instances).
  - **Required before autoscaling >1 instance:**
    - Back `checkRateLimit()` with Redis/Upstash or Cloud Armor edge rate limiting.
    - Add structured JSON logging (with phone numbers masked to last-4 digits only) + alerting for:
      - `5xx` webhook error rate > 1%
      - Twilio `30034` (A2P blocked), `21610` (carrier STOP spike), `30006` (landline), or `403 INVALID_WEBHOOK_SIGNATURE` spikes
      - Daily SMS cap hit alerts to shop owners
      - `/api/health` uptime checks (every 1 minute)

---

## 6. Controlled Production Go-Live Sequence (Zero-Surprise Rollout)

Never flip all shops live at once. Follow this strict 4-stage gate:

1. **Stage 0 — \$0 Sandbox (Current State):**
   - `COMMUNICATIONS_PROVIDER=mock`, `LIVE_CALLS_ENABLED=false`, `LIVE_SMS_ENABLED=false`, `GLOBAL_SMS_KILL_SWITCH=true`.
   - Pass `npm run typecheck && npm run lint && npm test && npm run check:prod-readiness && npm run test:e2e`.
2. **Stage 1 — Infrastructure & Automated Provisioning Build:**
   - Complete the 6 `GAP_BEFORE_LIVE` items above (`PROV-01..03`, `INFRA-05..07`).
   - Re-run `npm run check:prod-readiness` until **25 / 25 PASS, 0 GAP_BEFORE_LIVE, 0 FAIL**.
   - Complete legal/human review of `/privacy`, `/terms`, `/messaging-policy`, and your IVR consent prompt wording with real company details.
3. **Stage 2 — 1-Shop Controlled Pilot (Owner's Own Test Phone Only):**
   - Provision 1 real tracking number via automated flow, complete A2P 10DLC approval, and test:
     1. Answered call → rings owner's phone, logs to Call History, **0 leads, 0 texts**.
     2. Missed call WITHOUT pressing `1` → logs Callback-Only lead, **0 texts**.
     3. Missed call WITH pressing `1` → logs lead + sends **1** template text with `Reply STOP to opt out`.
     4. Two-way text + photo MMS reply → appears in inbox cleanly.
     5. Reply `STOP` → immediately suppresses contact; verify subsequent replies & sends are blocked.
     6. Flip `GLOBAL_SMS_KILL_SWITCH=true` → verify outbound sends fail closed while inbound `STOP` still suppresses.
4. **Stage 3 — Production Rollout:**
   - Keep `DEMO_LOGIN_ENABLED=false` in the live production environment (host the interactive demo on a separate isolated demo service).
   - Monitor delivery rates, error codes, and daily caps closely for the first 14 days.
