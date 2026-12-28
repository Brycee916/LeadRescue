# LeadRescue — Controlled Live Pilot Setup Guide (Human-Operated)

> **Status:** Dormant by default (`COMMUNICATIONS_PROVIDER=mock`, `LIVE_CALLS_ENABLED=false`, `LIVE_SMS_ENABLED=false`, `GLOBAL_SMS_KILL_SWITCH=true`).  
> **Important Notice:** Do **not** paste secrets, API keys, Supabase service-role tokens, or Twilio auth tokens into AI chat prompts or commit them to Git. All legal, A2P 10DLC, and carrier requirements below must be reviewed by qualified legal counsel before sending real messages to consumers.

---

## 1. Prerequisites Before Any Live Call or Text

Do not enable live telephony until **every item below** is completed manually:

1. **Legal & Compliance Review:**
   - Have qualified telecommunications/privacy counsel review:
     - Your optional IVR affirmative consent script (`Settings -> Phone Setup`).
     - Your initial one-time service follow-up SMS wording (`Settings -> Messaging & Consent`).
     - Your public Privacy Notice, Terms of Service, and Messaging Policy (replace the starter drafts at `/privacy`, `/terms`, and `/messaging-policy`).
     - Federal TCPA, state "mini-TCPA" rules (e.g., Florida, Oklahoma, Washington, etc.), quiet-hours rules, and data retention schedule.
2. **Database Backup & Production Plan:**
   - Supabase Free tier projects pause after 7 days of inactivity and do not provide automated production backups. Move to a production-appropriate PostgreSQL plan with automated backups before storing real customer contact data.
   - Apply `supabase/migrations/0001_initial_schema_and_rls.sql` to your Supabase project (`supabase db push`).
3. **Commercial Hosting Compatibility:**
   - Do **not** deploy a commercial pilot on Vercel Hobby (restricted to personal, non-commercial use). Select a commercially permitted hosting tier with HTTPS and spend alerts configured.
4. **Twilio Account & US A2P 10DLC Registration:**
   - Create a Twilio account manually and set a **billing spend alert / limit** immediately.
   - Provision **one** US local voice + SMS capable tracking number manually (`~$1.15/month` published US base rate as of Dec 28, 2026).
   - Complete US **A2P 10DLC** brand and campaign registration (and wait for carrier vetting approval) before sending any application-to-person SMS traffic.

---

## 2. Understanding Variable Telecom Costs

- **Two-Leg Forwarded Voice Calls:** Every inbound call to your LeadRescue Twilio tracking number that rings a business destination phone creates **two** billable legs:
  - Inbound leg (caller -> Twilio local number): `~$0.0085/min`
  - Outbound leg (Twilio -> business destination phone): `~$0.0140/min`
  - Rough base voice cost for a 2-minute forwarded call: `~$0.045` before taxes/carrier surcharges.
- **Outbound / Inbound SMS:** `~$0.0083` per segment plus applicable carrier per-message fees, plus one-time and recurring A2P 10DLC registration fees.

---

## 3. Webhook Configuration in Twilio Console

Once deployed over **HTTPS** (`https://your-approved-domain.example`):

1. **Voice Configuration (A Call Comes In):**
   - `POST https://your-approved-domain.example/api/webhooks/twilio/voice`
   - LeadRescue automatically chains `/api/webhooks/twilio/consent` and `/api/webhooks/twilio/dial-status`.
2. **Messaging Configuration (A Message Comes In):**
   - `POST https://your-approved-domain.example/api/webhooks/twilio/sms-inbound`
3. **Messaging Service Delivery Status Callback:**
   - `POST https://your-approved-domain.example/api/webhooks/twilio/sms-status`

All five endpoints strictly validate `X-Twilio-Signature` using `TWILIO_AUTH_TOKEN` and reject unsigned, replayed, or HTTP-downgraded requests.

---

## 4. Controlled Test Procedure (Phones You Own Only)

1. Store secrets **only** in your untracked local `.env.local` or your hosting provider's encrypted secret store:
   ```bash
   NEXT_PUBLIC_APP_URL=https://your-approved-domain.example
   NEXT_PUBLIC_SUPABASE_URL=https://<your-project>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
   SUPABASE_SERVICE_ROLE_KEY=<server-only-service-role-key>
   PHONE_ENCRYPTION_SECRET=<32+-char-random-secret>

   COMMUNICATIONS_PROVIDER=twilio
   LIVE_CALLS_ENABLED=true
   LIVE_SMS_ENABLED=false
   GLOBAL_SMS_KILL_SWITCH=true
   MAX_SMS_PER_BUSINESS_PER_DAY=10

   TWILIO_ACCOUNT_SID=<AC...>
   TWILIO_AUTH_TOKEN=<server-only-auth-token>
   TWILIO_PHONE_NUMBER=+1...
   ```
2. **Phase A — Test Voice Routing First (with SMS still killed):**
   - Call the tracking number from a phone you own.
   - Do **not** press `1`: verify your destination phone rings, unanswered call creates a lead with `No consent (manual call)`, and **zero SMS is sent**.
3. **Phase B — Controlled SMS Gate Verification:**
   - Only after A2P 10DLC approval and counsel sign-off, set `LIVE_SMS_ENABLED=true`, `GLOBAL_SMS_KILL_SWITCH=false`, and enable SMS for your single test business record.
   - Call from a phone you own, press `1` during the consent prompt, let the destination phone ring out, and confirm **one** service follow-up text arrives.
   - Reply `STOP` from your test phone and verify the contact immediately transitions to `Opted out (STOP)` and blocks both automated and manual replies.
   - Review the Twilio Usage Console after every test session.
