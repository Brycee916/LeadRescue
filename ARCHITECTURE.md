# LeadRescue Architecture

## 1. System Overview

LeadRescue is implemented as a **Next.js App Router + TypeScript modular monolith** backed by **PostgreSQL with Row Level Security (RLS)**.

- **Runtime AI / LLM Cost:** `$0`. Call outcome classification, consent eligibility, STOP/HELP keyword handling, template interpolation, and dashboard metrics are 100% deterministic TypeScript and SQL.
- **Default Communications Mode:** `MockCommunicationsProvider` (`COMMUNICATIONS_PROVIDER=mock`), with `LIVE_CALLS_ENABLED=false`, `LIVE_SMS_ENABLED=false`, and `GLOBAL_SMS_KILL_SWITCH=true`.
- **Database Dual-Target Execution:**
  - **Local Zero-Account Mode (default when `NEXT_PUBLIC_SUPABASE_URL` is empty):** Uses embedded PostgreSQL (`@electric-sql/pglite` persisted in `.data/pglite`) initialized with the exact SQL migrations in `supabase/migrations/`. Queries execute inside RLS-enforced transactions (`SET LOCAL ROLE authenticated` + `request.jwt.claim.sub`) so tenant isolation behaves identically to hosted Supabase.
  - **Hosted Supabase Mode (when `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_ANON_KEY` are set):** Connects via `@supabase/ssr` and `@supabase/supabase-js` against remote Supabase Postgres + Supabase Auth.

---

## 2. Directory & Module Structure

```text
e:\LeadRescue
├── supabase/
│   ├── migrations/
│   │   └── 0001_initial_schema_and_rls.sql   # Canonical Postgres schema, indexes, and RLS policies
│   └── seed.sql                              # Reference SQL seed for hosted Supabase
├── src/
│   ├── app/
│   │   ├── (marketing)/                      # Public landing, privacy, terms, messaging-policy, demo entry
│   │   ├── (auth)/                           # Login, signup, onboarding
│   │   ├── (app)/app/                        # Authenticated SaaS shell: overview, leads, conversations, calls, settings
│   │   └── api/                              # Validated REST routes, demo simulators, and dormant Twilio webhooks
│   ├── components/
│   │   ├── ui/                               # Accessible shadcn/ui primitives
│   │   ├── layout/                           # Sidebar, top bar, Demo/Live safety banner
│   │   └── domain/                           # Lead table, consent proof panel, conversation composer, simulator drawer
│   ├── lib/
│   │   ├── env.ts                            # Server/client environment validation & kill-switch flags
│   │   ├── phone.ts                          # E.164 normalization & validation (libphonenumber-js)
│   │   ├── crypto.ts                         # Server-side encryption for destination phone numbers
│   │   └── errors.ts                         # Request-ID structured API responses without stack leaks
│   └── modules/
│       ├── auth/                             # Session resolution, membership & role guards (owner/admin/member)
│       ├── db/                               # Postgres executor (PGlite local RLS / Supabase client) & demo seed
│       ├── businesses/                       # Business profile, hours, phone & messaging settings
│       ├── calls/                            # Call normalization, inbound processing, timeline queries
│       ├── consent/                          # Affirmative consent records, server-side send gate, STOP/HELP parser
│       ├── leads/                            # Idempotent missed-call lead creation, statuses, notes, assignment
│       ├── conversations/                    # Two-way threads, outbound send enforcement, inbound reply attachment
│       ├── analytics/                        # Query-backed dashboard metrics & response-time median
│       └── integrations/
│           ├── provider.ts                   # CommunicationsProvider interface
│           ├── mock-provider.ts              # Deterministic local simulator (zero network egress)
│           └── twilio/                       # Dormant Twilio adapter & signature verification (Checkpoint 5)
└── tests/
    ├── unit/                                 # Phone E.164, consent gate, STOP/HELP, quiet hours, daily cap, metrics
    ├── integration/                          # Two-business Postgres RLS isolation, role enforcement, idempotency
    └── e2e/                                  # Playwright browser journeys (desktop & mobile)
```

---

## 3. Core Security & Safety Invariants

1. **Tenant Isolation:** Every business-owned table carries `business_id` and `ENABLE ROW LEVEL SECURITY` + `FORCE ROW LEVEL SECURITY`. Authenticated users can only access rows where `business_memberships` links `auth.uid()` to `business_id`. Settings mutations additionally require `role IN ('owner', 'admin')`.
2. **Server-Side Consent & Suppression Gate (`canSendServiceSms`):** Every automatic or manual outbound text checks on the server:
   - Contact is not suppressed (`contacts.is_suppressed = false`).
   - Current consent state is explicitly `granted_service_followup` with an unrevoked `consent_records` row.
   - Business messaging rules pass (quiet hours, business hours policy, daily send cap `MAX_SMS_PER_BUSINESS_PER_DAY`).
   - In `live` mode, `GLOBAL_SMS_KILL_SWITCH` must be `false`, `LIVE_SMS_ENABLED` must be `true`, and `business_phone_settings.sms_enabled` must be `true`. In `demo` mode, `MockCommunicationsProvider` records simulated deliveries locally and never makes external HTTP calls.
3. **Webhook Idempotency:** `webhook_events (provider, provider_event_id)`, `calls (provider_call_sid)`, `leads (source_call_id)`, and `messages (provider_message_sid)` enforce uniqueness at the database layer so retried or out-of-order webhooks never duplicate leads or messages.
