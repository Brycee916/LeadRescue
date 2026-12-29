# Workspace Rules — LeadRescue

## Product source of truth
- Read `LeadRescue_Product_and_Technical_Spec.md` before making product or architecture decisions.
- Follow `docs/DESIGN_SYSTEM.md` ("Workshop Craft") for all UI, color, typography, layout, copy, and accessibility decisions.
- Verify telephony and fail-safe changes against `docs/PRODUCTION_TELEPHONY_CHECKLIST.md` (`npm run check:prod-readiness`).
- Keep the first release focused on missed-call lead capture, consent-aware service follow-up, and a simple lead inbox for independent plumbing businesses.
- Do not expand into a full CRM, voice AI, dispatch, invoicing, marketing automation, or unrelated features without an explicit request.

## Cost controls
- No Gemini API key, Vertex AI, Google Cloud billing, AI credit overages, paid hosting, paid domains, or third-party subscriptions without explicit approval.
- No LLM API in the MVP runtime. Prefer deterministic logic and templates.
- Use the mock communications provider by default. No real calls or SMS in development or tests.
- Keep live integrations disabled unless the owner explicitly approves a controlled setup and test.

## Consent and communications safety
- A missed call alone is not SMS consent.
- No outbound message unless a valid service-follow-up consent record exists, is current, and is not revoked or suppressed.
- Enforce consent and STOP suppression on the server for every send.
- Implement recognized opt-out handling and provider webhook signature validation.
- Never launch bulk marketing or cold outreach in this product MVP.
- Do not claim legal compliance is guaranteed; flag requirements for human/legal review.

## Security
- Never commit secrets, `.env` files, Supabase service-role keys, or Twilio credentials.
- Never expose server-only keys to the browser.
- Enforce business tenant isolation in RLS and server-side authorization.
- Do not log full secrets, phone numbers, or message payloads unnecessarily.
- Do not run destructive migrations or delete user data without explicit approval.

## Engineering quality
- TypeScript strict mode; validate inputs server-side.
- Prefer a modular monolith and avoid unnecessary dependencies/services.
- Add tests for business rules, consent gates, idempotency, RLS, and critical UI paths.
- Run lint, typecheck, and relevant tests after each coherent change.
- Do not hide failing tests or weaken them just to get a green build.
- Verify the real app in the browser and fix console/runtime errors.
- Include loading, empty, error, success, and disabled states.
- Keep the UI accessible, responsive, and suitable for busy small-business owners.

## Agent workflow
- Work in small checkpoints and maintain `TASKS.md`, `DECISIONS.md`, and `BUILD_REPORT.md`.
- Use one primary agent for ordinary work; avoid parallel agents unless separate tasks are truly independent.
- Do not repeat the full spec in every response. Reference the relevant section.
- Do not claim external services are configured or tests passed unless verified.
