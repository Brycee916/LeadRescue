# Product Specification Reference

LeadRescue implements the full MVP scope for independent plumbing businesses (1–10 staff):
1. Missed-call capture (`no_answer`, `busy`, `failed`) without false-positive leads on `answered` calls.
2. Affirmative SMS consent enforcement (`granted_service_followup`) and server-side `STOP` opt-out suppression.
3. Shared team lead inbox, two-way service conversation thread, internal notes, and manually confirmed `booked` outcomes.
4. Zero-cost deterministic `MockCommunicationsProvider` demo mode + dormant signature-verified Twilio webhooks.
