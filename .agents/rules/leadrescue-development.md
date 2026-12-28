
# LeadRescue Development Rules

## 1. General principles
- Build production-quality, maintainable software.
- Do not create placeholder functionality and claim it works.
- Do not leave buttons, forms, or navigation elements nonfunctional.
- Prioritize a working end-to-end application.
- Keep the architecture simple and cost-effective.

## 2. Technology stack
- Next.js with App Router.
- TypeScript.
- Tailwind CSS.
- shadcn/ui.
- Supabase PostgreSQL.
- Supabase Authentication.
- Zod for validation.
- Vitest and Playwright for testing.

## 3. Cost restrictions
- Use Google AI Pro through Antigravity for development.
- Never purchase additional AI credits automatically.
- Do not introduce paid AI APIs without explicit approval.
- Do not introduce paid hosting or infrastructure without approval.
- Prefer free-tier services and local development.
- Provide a cost estimate before introducing any paid integration.

## 4. Development practices
- Inspect existing code before making changes.
- Never overwrite working functionality unnecessarily.
- Work in small, testable milestones.
- Run linting, type checking, and tests after changes.
- Fix errors before declaring a task complete.
- Update documentation when architecture changes.
- Use environment variables for secrets.
- Never commit .env files or API keys.

## 5. Application security
- Enforce tenant-level data isolation.
- Every business must only access its own records.
- Implement Supabase Row Level Security.
- Validate all server inputs.
- Verify webhook signatures.
- Never trust client-provided tenant IDs.
- Protect uploaded files.
- Follow least-privilege principles.

## 6. Integrations
- Use mock providers during local development.
- Real Twilio integration must be explicitly enabled.
- Do not send real SMS messages during automated tests.
- Never initiate real calls without explicit authorization.
- Implement webhook idempotency.
- Support STOP and HELP messaging behavior.
- Keep SMS consent and opt-out records.

## 7. User experience
- Build a polished, responsive SaaS interface.
- Include loading, empty, success, and error states.
- Use consistent spacing, typography, and components.
- Prioritize desktop dashboard usability.
- Ensure mobile responsiveness.

## 8. Completion requirements
Before completing any milestone:
- Run TypeScript checks.
- Run ESLint.
- Run relevant automated tests.
- Verify important workflows in the browser.
- Document remaining limitations.
- Report which features actually work.
