-- LeadRescue Initial Schema, Indexes, and Row Level Security (RLS)
-- Compatible with hosted Supabase PostgreSQL and embedded local PostgreSQL (PGlite)
-- Note: gen_random_uuid() is built into PostgreSQL 13+ core.

-- 1. Supabase-compatible auth schema & roles shim (no-op on hosted Supabase)
CREATE SCHEMA IF NOT EXISTS auth;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    CREATE ROLE anon NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    CREATE ROLE authenticated NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    CREATE ROLE service_role NOLOGIN BYPASSRLS;
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS auth.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text UNIQUE,
  encrypted_password text,
  raw_user_meta_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON p.pronamespace = n.oid
    WHERE n.nspname = 'auth' AND p.proname = 'uid'
  ) THEN
    EXECUTE $fn$
      CREATE FUNCTION auth.uid() RETURNS uuid
      LANGUAGE sql STABLE
      AS $body$
        SELECT NULLIF(
          COALESCE(
            current_setting('request.jwt.claim.sub', true),
            (NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
          ),
          ''
        )::uuid;
      $body$;
    $fn$;
  END IF;
END
$$;

GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA auth TO anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE auth.users TO service_role;
GRANT REFERENCES ON TABLE auth.users TO authenticated, service_role;

-- 2. Core Tables

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NULL,
  email text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.businesses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category text NOT NULL DEFAULT 'plumbing',
  website text NULL,
  timezone text NOT NULL DEFAULT 'America/Los_Angeles',
  service_area text NULL,
  owner_email text NULL,
  mode text NOT NULL DEFAULT 'demo' CHECK (mode IN ('demo', 'live')),
  display_name text NULL,
  message_template text NOT NULL DEFAULT 'Hi, this is {{business_name}}. We missed your call. Are you looking to schedule plumbing service? Reply here and we''ll get back to you. Reply STOP to opt out.',
  quiet_hours_start time NULL DEFAULT '21:00',
  quiet_hours_end time NULL DEFAULT '08:00',
  daily_sms_cap integer NOT NULL DEFAULT 25 CHECK (daily_sms_cap >= 0 AND daily_sms_cap <= 500),
  deletion_requested_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.business_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('owner', 'admin', 'member')),
  notifications_read_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (business_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.team_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  email text NOT NULL,
  invited_name text NULL,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
  token_hash text NOT NULL UNIQUE,
  invited_by_user_id uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  accepted_at timestamptz NULL,
  revoked_at timestamptz NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.business_phone_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid UNIQUE NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  provider text NOT NULL DEFAULT 'mock' CHECK (provider IN ('mock', 'twilio')),
  provider_phone_number_sid text NULL,
  tracking_phone_number text NULL,
  destination_phone_encrypted text NULL,
  destination_phone_last4 text NULL,
  ring_timeout_seconds integer NOT NULL DEFAULT 20 CHECK (ring_timeout_seconds BETWEEN 5 AND 60),
  consent_prompt_version text NOT NULL DEFAULT 'v1.0-draft',
  consent_prompt_text text NOT NULL DEFAULT 'To receive a one-time text from {{business_name}} if we miss your call, press 1. Otherwise, stay on the line and your call will continue. Message and data rates may apply. Reply STOP to opt out.',
  sms_mode text NOT NULL DEFAULT 'disabled' CHECK (sms_mode IN ('disabled', 'test', 'live')),
  sms_enabled boolean NOT NULL DEFAULT false,
  live_enabled_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.business_hours (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  weekday smallint NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  opens_at time NULL,
  closes_at time NULL,
  is_closed boolean NOT NULL DEFAULT false,
  UNIQUE (business_id, weekday)
);

CREATE TABLE IF NOT EXISTS public.contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  phone_number text NOT NULL,
  display_name text NULL,
  is_suppressed boolean NOT NULL DEFAULT false,
  suppression_reason text NULL,
  suppressed_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (business_id, phone_number)
);

CREATE TABLE IF NOT EXISTS public.consent_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  contact_id uuid NOT NULL REFERENCES public.contacts(id) ON DELETE CASCADE,
  call_id uuid NULL,
  consent_scope text NOT NULL DEFAULT 'service_followup' CHECK (consent_scope IN ('service_followup')),
  consent_state text NOT NULL CHECK (consent_state IN ('not_requested', 'granted_service_followup', 'denied', 'revoked', 'unknown')),
  source text NOT NULL,
  prompt_version text NULL,
  prompt_text_snapshot text NULL,
  affirmative_action text NULL,
  consented_at timestamptz NULL,
  revoked_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.calls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  provider text NOT NULL,
  provider_call_sid text NULL UNIQUE,
  from_number text NOT NULL,
  to_number text NOT NULL,
  normalized_status text NOT NULL CHECK (normalized_status IN ('answered', 'no_answer', 'busy', 'failed', 'canceled', 'unknown')),
  provider_status text NULL,
  direction text NOT NULL DEFAULT 'inbound' CHECK (direction IN ('inbound', 'outbound')),
  duration_seconds integer NULL,
  consent_state text NOT NULL DEFAULT 'unknown' CHECK (consent_state IN ('not_requested', 'granted_service_followup', 'denied', 'revoked', 'unknown')),
  consent_record_id uuid NULL REFERENCES public.consent_records(id) ON DELETE SET NULL,
  started_at timestamptz NULL,
  ended_at timestamptz NULL,
  raw_event_reference text NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'consent_records_call_id_fkey'
  ) THEN
    ALTER TABLE public.consent_records
      ADD CONSTRAINT consent_records_call_id_fkey
      FOREIGN KEY (call_id) REFERENCES public.calls(id) ON DELETE SET NULL;
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  contact_id uuid NOT NULL REFERENCES public.contacts(id) ON DELETE CASCADE,
  source_call_id uuid NULL UNIQUE REFERENCES public.calls(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'quoted', 'booked', 'closed_lost', 'spam')),
  assigned_user_id uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  service_category text NULL,
  summary text NULL,
  booked_value_cents bigint NULL CHECK (booked_value_cents IS NULL OR booked_value_cents >= 0),
  first_response_at timestamptz NULL,
  booked_at timestamptz NULL,
  closed_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  contact_id uuid NOT NULL REFERENCES public.contacts(id) ON DELETE CASCADE,
  lead_id uuid NULL REFERENCES public.leads(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'waiting_on_customer', 'waiting_on_business', 'closed')),
  last_message_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  provider_message_sid text NULL UNIQUE,
  direction text NOT NULL CHECK (direction IN ('inbound', 'outbound')),
  body text NOT NULL,
  delivery_status text NOT NULL CHECK (delivery_status IN ('queued', 'sent', 'delivered', 'simulated', 'received', 'failed', 'blocked')),
  segment_count integer NULL,
  sent_by_user_id uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  consent_record_id uuid NULL REFERENCES public.consent_records(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.lead_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  lead_id uuid NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.activity_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  actor_user_id uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  entity_type text NOT NULL,
  entity_id uuid NOT NULL,
  event_type text NOT NULL,
  summary text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL,
  provider_event_id text NOT NULL,
  event_type text NOT NULL,
  processed_at timestamptz NULL,
  processing_status text NOT NULL CHECK (processing_status IN ('received', 'processed', 'duplicate_ignored', 'failed', 'rejected')),
  safe_error_code text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, provider_event_id)
);

-- 3. Performance & Idempotency Indexes (Spec Section 12)

CREATE INDEX IF NOT EXISTS idx_calls_business_created ON public.calls (business_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_leads_business_created ON public.leads (business_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_leads_business_status_updated ON public.leads (business_id, status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_business_created ON public.messages (business_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_conversation_created ON public.messages (conversation_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_activity_business_created ON public.activity_events (business_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_contacts_business_phone ON public.contacts (business_id, phone_number);
CREATE INDEX IF NOT EXISTS idx_conversations_business_last_msg ON public.conversations (business_id, last_message_at DESC);
CREATE INDEX IF NOT EXISTS idx_consent_contact_created ON public.consent_records (business_id, contact_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_invitations_business_created ON public.team_invitations (business_id, created_at DESC);
DROP INDEX IF EXISTS idx_phone_settings_tracking;
CREATE UNIQUE INDEX IF NOT EXISTS idx_phone_settings_tracking_unique
  ON public.business_phone_settings (tracking_phone_number)
  WHERE tracking_phone_number IS NOT NULL;

-- 4. Table Grants for RLS Roles (defense-in-depth: webhook_events is service_role only)

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated, service_role;
REVOKE ALL ON TABLE public.webhook_events FROM anon, authenticated;

-- 5. Security-Definer RLS Helper Functions

CREATE OR REPLACE FUNCTION public.is_business_member(target_business_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.business_memberships bm
    WHERE bm.business_id = target_business_id
      AND bm.user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_business_admin(target_business_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.business_memberships bm
    WHERE bm.business_id = target_business_id
      AND bm.user_id = auth.uid()
      AND bm.role IN ('owner', 'admin')
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_business_member(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_business_admin(uuid) TO authenticated, service_role;

-- 6. Enable & Force Row Level Security Across Every Table

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles FORCE ROW LEVEL SECURITY;

ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.businesses FORCE ROW LEVEL SECURITY;

ALTER TABLE public.business_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_memberships FORCE ROW LEVEL SECURITY;

ALTER TABLE public.team_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_invitations FORCE ROW LEVEL SECURITY;

ALTER TABLE public.business_phone_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_phone_settings FORCE ROW LEVEL SECURITY;

ALTER TABLE public.business_hours ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_hours FORCE ROW LEVEL SECURITY;

ALTER TABLE public.contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contacts FORCE ROW LEVEL SECURITY;

ALTER TABLE public.consent_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consent_records FORCE ROW LEVEL SECURITY;

ALTER TABLE public.calls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calls FORCE ROW LEVEL SECURITY;

ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads FORCE ROW LEVEL SECURITY;

ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations FORCE ROW LEVEL SECURITY;

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages FORCE ROW LEVEL SECURITY;

ALTER TABLE public.lead_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lead_notes FORCE ROW LEVEL SECURITY;

ALTER TABLE public.activity_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_events FORCE ROW LEVEL SECURITY;

ALTER TABLE public.webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_events FORCE ROW LEVEL SECURITY;

-- 7. RLS Policies (Idempotent DROP IF EXISTS + CREATE)

-- profiles
DROP POLICY IF EXISTS profiles_select ON public.profiles;
CREATE POLICY profiles_select ON public.profiles
  FOR SELECT TO authenticated
  USING (
    id = auth.uid()
    OR EXISTS (
      SELECT 1
      FROM public.business_memberships bm_self
      JOIN public.business_memberships bm_peer ON bm_self.business_id = bm_peer.business_id
      WHERE bm_self.user_id = auth.uid()
        AND bm_peer.user_id = profiles.id
    )
  );

DROP POLICY IF EXISTS profiles_update_self ON public.profiles;
CREATE POLICY profiles_update_self ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS profiles_insert_self ON public.profiles;
CREATE POLICY profiles_insert_self ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (id = auth.uid());

-- businesses (members can view; only owner/admin can update settings)
DROP POLICY IF EXISTS businesses_select ON public.businesses;
CREATE POLICY businesses_select ON public.businesses
  FOR SELECT TO authenticated
  USING (public.is_business_member(id));

DROP POLICY IF EXISTS businesses_update_admin ON public.businesses;
CREATE POLICY businesses_update_admin ON public.businesses
  FOR UPDATE TO authenticated
  USING (public.is_business_admin(id))
  WITH CHECK (public.is_business_admin(id));

-- business_memberships (members can read roster; only existing owner/admin can add/modify memberships)
DROP POLICY IF EXISTS memberships_select ON public.business_memberships;
CREATE POLICY memberships_select ON public.business_memberships
  FOR SELECT TO authenticated
  USING (public.is_business_member(business_id));

DROP POLICY IF EXISTS memberships_insert_admin ON public.business_memberships;
CREATE POLICY memberships_insert_admin ON public.business_memberships
  FOR INSERT TO authenticated
  WITH CHECK (public.is_business_admin(business_id));

DROP POLICY IF EXISTS memberships_update_admin ON public.business_memberships;
CREATE POLICY memberships_update_admin ON public.business_memberships
  FOR UPDATE TO authenticated
  USING (public.is_business_admin(business_id))
  WITH CHECK (public.is_business_admin(business_id));

DROP POLICY IF EXISTS memberships_delete_admin ON public.business_memberships;
CREATE POLICY memberships_delete_admin ON public.business_memberships
  FOR DELETE TO authenticated
  USING (public.is_business_admin(business_id));

-- team_invitations (members can read; ONLY owner/admin can create, update, or revoke invitations)
DROP POLICY IF EXISTS team_invitations_select ON public.team_invitations;
CREATE POLICY team_invitations_select ON public.team_invitations
  FOR SELECT TO authenticated
  USING (public.is_business_member(business_id));

DROP POLICY IF EXISTS team_invitations_insert_admin ON public.team_invitations;
CREATE POLICY team_invitations_insert_admin ON public.team_invitations
  FOR INSERT TO authenticated
  WITH CHECK (public.is_business_admin(business_id));

DROP POLICY IF EXISTS team_invitations_update_admin ON public.team_invitations;
CREATE POLICY team_invitations_update_admin ON public.team_invitations
  FOR UPDATE TO authenticated
  USING (public.is_business_admin(business_id))
  WITH CHECK (public.is_business_admin(business_id));

DROP POLICY IF EXISTS team_invitations_delete_admin ON public.team_invitations;
CREATE POLICY team_invitations_delete_admin ON public.team_invitations
  FOR DELETE TO authenticated
  USING (public.is_business_admin(business_id));

-- business_phone_settings (members can read basic status; ONLY owner/admin can mutate integration settings)
DROP POLICY IF EXISTS phone_settings_select ON public.business_phone_settings;
CREATE POLICY phone_settings_select ON public.business_phone_settings
  FOR SELECT TO authenticated
  USING (public.is_business_member(business_id));

DROP POLICY IF EXISTS phone_settings_insert_admin ON public.business_phone_settings;
CREATE POLICY phone_settings_insert_admin ON public.business_phone_settings
  FOR INSERT TO authenticated
  WITH CHECK (public.is_business_admin(business_id));

DROP POLICY IF EXISTS phone_settings_update_admin ON public.business_phone_settings;
CREATE POLICY phone_settings_update_admin ON public.business_phone_settings
  FOR UPDATE TO authenticated
  USING (public.is_business_admin(business_id))
  WITH CHECK (public.is_business_admin(business_id));

-- business_hours (members can read; ONLY owner/admin can mutate)
DROP POLICY IF EXISTS business_hours_select ON public.business_hours;
CREATE POLICY business_hours_select ON public.business_hours
  FOR SELECT TO authenticated
  USING (public.is_business_member(business_id));

DROP POLICY IF EXISTS business_hours_insert_admin ON public.business_hours;
CREATE POLICY business_hours_insert_admin ON public.business_hours
  FOR INSERT TO authenticated
  WITH CHECK (public.is_business_admin(business_id));

DROP POLICY IF EXISTS business_hours_update_admin ON public.business_hours;
CREATE POLICY business_hours_update_admin ON public.business_hours
  FOR UPDATE TO authenticated
  USING (public.is_business_admin(business_id))
  WITH CHECK (public.is_business_admin(business_id));

-- Operational tenant tables: contacts, consent_records, calls, leads, conversations, messages, lead_notes, activity_events
DROP POLICY IF EXISTS contacts_tenant_access ON public.contacts;
CREATE POLICY contacts_tenant_access ON public.contacts
  FOR ALL TO authenticated
  USING (public.is_business_member(business_id))
  WITH CHECK (public.is_business_member(business_id));

DROP POLICY IF EXISTS consent_records_tenant_access ON public.consent_records;
CREATE POLICY consent_records_tenant_access ON public.consent_records
  FOR ALL TO authenticated
  USING (public.is_business_member(business_id))
  WITH CHECK (public.is_business_member(business_id));

DROP POLICY IF EXISTS calls_tenant_access ON public.calls;
CREATE POLICY calls_tenant_access ON public.calls
  FOR ALL TO authenticated
  USING (public.is_business_member(business_id))
  WITH CHECK (public.is_business_member(business_id));

DROP POLICY IF EXISTS leads_tenant_access ON public.leads;
CREATE POLICY leads_tenant_access ON public.leads
  FOR ALL TO authenticated
  USING (public.is_business_member(business_id))
  WITH CHECK (public.is_business_member(business_id));

DROP POLICY IF EXISTS conversations_tenant_access ON public.conversations;
CREATE POLICY conversations_tenant_access ON public.conversations
  FOR ALL TO authenticated
  USING (public.is_business_member(business_id))
  WITH CHECK (public.is_business_member(business_id));

DROP POLICY IF EXISTS messages_tenant_access ON public.messages;
CREATE POLICY messages_tenant_access ON public.messages
  FOR ALL TO authenticated
  USING (public.is_business_member(business_id))
  WITH CHECK (public.is_business_member(business_id));

DROP POLICY IF EXISTS lead_notes_tenant_access ON public.lead_notes;
CREATE POLICY lead_notes_tenant_access ON public.lead_notes
  FOR ALL TO authenticated
  USING (public.is_business_member(business_id))
  WITH CHECK (public.is_business_member(business_id));

DROP POLICY IF EXISTS activity_events_tenant_access ON public.activity_events;
CREATE POLICY activity_events_tenant_access ON public.activity_events
  FOR ALL TO authenticated
  USING (public.is_business_member(business_id))
  WITH CHECK (public.is_business_member(business_id));

-- webhook_events intentionally has NO policies for anon/authenticated (service_role only)
