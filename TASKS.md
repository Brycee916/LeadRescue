# LeadRescue Tasks & Checkpoints

## Checkpoint 1: Inspect, Plan & Bootstrap
- [x] Inspect repository, runtime (`Node v22.20.0`, `npm 10.9.3`), and read full `LeadRescue_Product_and_Technical_Spec.md`.
- [x] Create `AGENTS.md`, `README.md`, `.env.example`, `.gitignore`, `ARCHITECTURE.md`, `DECISIONS.md`, and `TASKS.md`.
- [ ] Install core Next.js + TypeScript + Tailwind + shadcn/ui + Postgres/Supabase + Vitest/Playwright packages (without Twilio).
- [ ] Verify baseline starter build, lint, and typecheck.

## Checkpoint 2: Foundation (Database, RLS, Auth & App Shell)
- [ ] Create `supabase/migrations/0001_initial_schema_and_rls.sql` with all 14 tables, indexes, and RLS policies.
- [ ] Implement embedded local PostgreSQL (`PGlite`) + Supabase SSR dual-mode data layer and auth/session wiring.
- [ ] Seed realistic plumbing demo workspace (**Harbor Plumbing & Drain**) clearly labeled as Demo data.
- [ ] Build design tokens, accessible UI primitives, public landing/legal pages, auth/onboarding pages, and authenticated app shell.
- [ ] Verify foundation screens, lint, and typecheck.

## Checkpoint 3: Complete Demo Product Workflow
- [ ] Implement `CommunicationsProvider` interface and `MockCommunicationsProvider`.
- [ ] Implement call normalization, consent gate, STOP/HELP suppression, quiet hours, daily SMS cap, and lead creation rules.
- [ ] Build Overview dashboard, Leads inbox & detail view, Conversations two-way thread, Call activity timeline, Settings tabs, and Demo Call / Customer Reply Simulator.
- [ ] Add Vitest unit/integration tests and Playwright browser E2E tests.

## Checkpoint 4: Security, RLS Isolation & UI Polish
- [ ] Add two-business Postgres RLS tenant-isolation tests and member-vs-owner/admin authorization tests.
- [ ] Add server-side rate limiting, encrypted destination phone handling, data export/deletion request controls, and webhook idempotency tests.
- [ ] Verify responsive desktop & mobile layouts, keyboard navigation, empty/error states, and zero console errors.

## Checkpoint 5: Dormant Twilio Integration & Setup Guide
- [ ] Implement dormant `TwilioCommunicationsProvider` and `/api/webhooks/twilio/*` routes (`voice`, `consent`, `dial-status`, `sms-inbound`, `sms-status`).
- [ ] Implement HMAC-SHA1 Twilio webhook signature validation and test against mocked Twilio fixtures with all live flags disabled.
- [ ] Write human-operated setup guide `docs/TWILIO_LIVE_PILOT_SETUP.md`.

## Checkpoint 6: Final Review & Build Report
- [ ] Run full verification suite (`typecheck`, `lint`, `vitest`, `playwright`, `next build`, secret scan).
- [ ] Inspect running application in the browser across desktop and mobile viewports.
- [ ] Produce comprehensive `BUILD_REPORT.md`.
