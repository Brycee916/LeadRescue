# LeadRescue Tasks & Checkpoints

## Checkpoint 1: Inspect, Plan & Bootstrap
- [x] Inspect repository, runtime (`Node v22.20.0`, `npm 10.9.3`), and read full `LeadRescue_Product_and_Technical_Spec.md`.
- [x] Create `AGENTS.md`, `README.md`, `.env.example`, `.gitignore`, `ARCHITECTURE.md`, `DECISIONS.md`, and `TASKS.md`.
- [x] Install core Next.js + TypeScript + Tailwind + shadcn/ui + Postgres/Supabase + Vitest/Playwright packages (without Twilio SDK bloat).
- [x] Verify baseline starter build, lint, and typecheck.

## Checkpoint 2: Foundation (Database, RLS, Auth & App Shell)
- [x] Create `supabase/migrations/0001_initial_schema_and_rls.sql` with all 14 tables, indexes, and RLS policies.
- [x] Implement embedded local PostgreSQL (`PGlite`) + Supabase SSR dual-mode data layer and auth/session wiring.
- [x] Seed realistic plumbing demo workspace (**Harbor Plumbing & Drain (Demo)**) clearly labeled as Demo data.
- [x] Build design tokens, accessible UI primitives, public landing/legal pages, auth/onboarding pages, and authenticated app shell.
- [x] Verify foundation screens, lint, and typecheck.

## Checkpoint 3: Complete Demo Product Workflow
- [x] Implement `CommunicationsProvider` interface and `MockCommunicationsProvider`.
- [x] Implement call normalization, consent gate, STOP/HELP suppression, quiet hours, daily SMS cap, and lead creation rules.
- [x] Build Overview dashboard, Leads inbox & detail view, Conversations two-way thread, Call activity timeline, Settings tabs, and Demo Call / Customer Reply Simulator.
- [x] Add Vitest unit/integration tests and Playwright browser E2E tests.

## Checkpoint 4: Security, RLS Isolation & UI Polish
- [x] Add two-business Postgres RLS tenant-isolation tests and member-vs-owner/admin authorization tests.
- [x] Add server-side rate limiting, AES-256-GCM encrypted destination phone handling, data export/deletion request controls, and webhook idempotency tests.
- [x] Verify responsive desktop & mobile layouts, keyboard navigation, empty/error states, and zero console errors.

## Checkpoint 5: Dormant Twilio Integration & Setup Guide
- [x] Implement dormant `TwilioCommunicationsProvider` and `/api/webhooks/twilio/*` routes (`voice`, `consent`, `dial-status`, `sms-inbound`, `sms-status`).
- [x] Implement HMAC-SHA1 Twilio webhook signature validation and test against mocked Twilio fixtures with all live flags disabled.
- [x] Write human-operated setup guide `docs/TWILIO_LIVE_PILOT_SETUP.md`.

## Checkpoint 6: Final Review & Build Report
- [x] Complete Playwright E2E suite, production `next build`, secret scan, and live browser screenshot inspection.
- [x] Produce comprehensive `BUILD_REPORT.md`.

## Checkpoint 7: Mobile, Compliance & Operational Hardening
- [x] Eliminate mobile (`390×844`) horizontal overflow across AppShell header, Notifications popover, Overview cards, Conversations, Lead Detail, and add responsive mobile cards on Call History (`/app/calls`).
- [x] Add FCC TCPA standardized opt-out keywords (`REVOKE`, `OPTOUT`, `OPT OUT`), manual Do-Not-Text suppression (`POST /api/leads/[leadId]/suppress`) for verbal/free-form revocations, explicit `record="do-not-record"` in Twilio `<Dial>` TwiML (California CIPA §§ 632/632.7), and DST-safe business-timezone daily SMS cap calculation.
- [x] Align `/privacy`, `/messaging-policy`, and `/terms` starter drafts with Federal (TCPA, FCC 47 CFR § 64.1200, CTIA A2P 10DLC) and California (CalOPPA, CCPA/CPRA, CIPA, Bus. & Prof. Code § 17538.41, ARL) requirements.
- [x] Add operational health probe (`GET /api/health`), custom branded `not-found.tsx`, collision-safe signup tracking number allocation, and self-service password change (`POST /api/auth/change-password`).

