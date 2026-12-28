# Database Schema & Row Level Security Summary

Canonical SQL migration: [`../supabase/migrations/0001_initial_schema_and_rls.sql`](../supabase/migrations/0001_initial_schema_and_rls.sql).

## Tables (14)

| Table | Tenant Column | RLS Policy Summary |
|---|---|---|
| `profiles` | `id` (`auth.users.id`) | Self read/write; business peers read |
| `businesses` | `id` | `is_business_member(id)` read; `is_business_admin(id)` update |
| `business_memberships` | `business_id` | `is_business_member` read; `is_business_admin` insert/update/delete |
| `business_phone_settings` | `business_id` | `is_business_member` read; `is_business_admin` insert/update |
| `business_hours` | `business_id` | `is_business_member` read; `is_business_admin` insert/update |
| `contacts` | `business_id` | `is_business_member` tenant isolation; unique `(business_id, phone_number)` |
| `consent_records` | `business_id` | `is_business_member` tenant isolation; immutable audit rows + revocation timestamp |
| `calls` | `business_id` | `is_business_member` tenant isolation; unique `provider_call_sid` |
| `leads` | `business_id` | `is_business_member` tenant isolation; unique `source_call_id` (1 lead per missed call) |
| `conversations` | `business_id` | `is_business_member` tenant isolation |
| `messages` | `business_id` | `is_business_member` tenant isolation; unique `provider_message_sid` |
| `lead_notes` | `business_id` | `is_business_member` tenant isolation |
| `activity_events` | `business_id` | `is_business_member` tenant isolation |
| `webhook_events` | Global idempotency | No `authenticated` policies (`service_role` only); unique `(provider, provider_event_id)` |
