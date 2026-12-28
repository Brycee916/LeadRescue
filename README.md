# LeadRescue

**Turn missed calls into conversations, and conversations into booked jobs.**

LeadRescue is a focused, consent-aware missed-call capture and lead inbox application built for independent plumbing businesses (1–10 staff). It captures inbound call outcomes, enforces affirmative SMS consent and STOP/opt-out suppression server-side, organizes leads in a shared inbox, and tracks confirmed outcomes without fabricated revenue estimates or paid runtime AI dependencies.

> **Important Compliance Notice:** All IVR consent prompts, SMS templates, A2P 10DLC campaign details, Privacy Notice, Terms of Service, and Messaging Policy text included in this repository are **starter drafts for engineering validation only** and must be reviewed by qualified legal counsel and approved by your telecom carrier/provider before enabling live messaging.

---

## Key Capabilities

- **Zero-Cost Local Demo Mode (`COMMUNICATIONS_PROVIDER=mock`):** Simulate answered, no-answer, busy, and failed calls, affirmative IVR consent vs. no consent, automated service follow-up texts, and customer replies (including `STOP` and `HELP`) without contacting Twilio or spending money.
- **Strict Server-Side Consent & Suppression Gate:** A missed call alone never triggers an SMS. Outbound texts require `consent_state = 'granted_service_followup'`, non-suppressed contact status, active messaging flags, quiet-hours compliance, and daily send cap enforcement.
- **PostgreSQL + Row Level Security (RLS):** Runs out-of-the-box with an embedded persistent PostgreSQL engine (`@electric-sql/pglite` at `.data/pglite`) executing the exact `supabase/migrations/` SQL and enforcing tenant RLS policies, or connects directly to hosted Supabase Postgres + Supabase Auth when configured.
- **Deterministic Analytics:** Every metric (incoming calls, missed calls by outcome, eligible text-backs sent, customer replies, and manually confirmed booked jobs) is computed directly from persisted database records.
- **Dormant Twilio Integration:** Signature-verified, idempotent Twilio voice and messaging webhook adapters are isolated behind safety kill switches (`LIVE_CALLS_ENABLED=false`, `LIVE_SMS_ENABLED=false`, `GLOBAL_SMS_KILL_SWITCH=true`).

---

## Quick Start (Local Development — $0 Spend)

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **(Optional) Configure local environment:**
   The app runs out-of-the-box in safe local demo mode with embedded Postgres persistence (`.data/pglite`) and requires zero external accounts or API keys. To customize settings, copy `.env.example` to `.env.local` (never commit `.env.local`).

3. **Start the development server:**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`. Click **Try the Live Demo** or sign up / sign in to inspect the demo plumbing workspace (** Harbor Plumbing & Drain — Demo**).

4. **Run verification checks:**
   ```bash
   npm run typecheck
   npm run lint
   npm test
   npm run test:e2e
   ```

---

## Project Documentation

- [`ARCHITECTURE.md`](./ARCHITECTURE.md) — Modular monolith design, database schema, RLS model, and consent/provider gates.
- [`DECISIONS.md`](./DECISIONS.md) — Key architectural and cost-control decisions.
- [`TASKS.md`](./TASKS.md) — Checkpoint progress tracker.
- [`AGENTS.md`](./AGENTS.md) — Permanent workspace engineering, security, and cost rules.
- [`docs/TWILIO_LIVE_PILOT_SETUP.md`](./docs/TWILIO_LIVE_PILOT_SETUP.md) — Human-operated checklist for future controlled Twilio + Supabase live pilot (created in Checkpoint 5).
