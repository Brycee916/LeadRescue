export type BusinessMode = "demo" | "live";
export type MembershipRole = "owner" | "admin" | "member";

export type CallOutcome =
  | "answered"
  | "no_answer"
  | "busy"
  | "failed"
  | "canceled"
  | "unknown";

export type ConsentState =
  | "not_requested"
  | "granted_service_followup"
  | "denied"
  | "revoked"
  | "unknown";

export type LeadStatus =
  | "new"
  | "contacted"
  | "quoted"
  | "booked"
  | "closed_lost"
  | "spam";

export type ConversationStatus =
  | "open"
  | "waiting_on_customer"
  | "waiting_on_business"
  | "closed";

export type MessageDirection = "inbound" | "outbound";

export type MessageDeliveryStatus =
  | "queued"
  | "sent"
  | "delivered"
  | "simulated"
  | "received"
  | "failed"
  | "blocked";

export type IntegrationHealthState =
  | "Not configured"
  | "Test mode"
  | "Ready for live"
  | "Live"
  | "Attention required";

export interface ProfileRecord {
  id: string;
  full_name: string | null;
  email: string | null;
  created_at: string;
  updated_at: string;
}

export interface BusinessRecord {
  id: string;
  name: string;
  category: string;
  website: string | null;
  timezone: string;
  service_area: string | null;
  owner_email: string | null;
  mode: BusinessMode;
  display_name: string | null;
  message_template: string;
  quiet_hours_start: string | null;
  quiet_hours_end: string | null;
  daily_sms_cap: number;
  deletion_requested_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface BusinessPhoneSettingsRecord {
  id: string;
  business_id: string;
  provider: "mock" | "twilio";
  provider_phone_number_sid: string | null;
  tracking_phone_number: string | null;
  destination_phone_encrypted: string | null;
  destination_phone_last4: string | null;
  ring_timeout_seconds: number;
  consent_prompt_version: string;
  consent_prompt_text: string;
  sms_mode: "disabled" | "test" | "live";
  sms_enabled: boolean;
  live_enabled_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface BusinessHourRecord {
  id: string;
  business_id: string;
  weekday: number;
  opens_at: string | null;
  closes_at: string | null;
  is_closed: boolean;
}

export interface ContactRecord {
  id: string;
  business_id: string;
  phone_number: string;
  display_name: string | null;
  is_suppressed: boolean;
  suppression_reason: string | null;
  suppressed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ConsentRecord {
  id: string;
  business_id: string;
  contact_id: string;
  call_id: string | null;
  consent_scope: "service_followup";
  consent_state: ConsentState;
  source: string;
  prompt_version: string | null;
  prompt_text_snapshot: string | null;
  affirmative_action: string | null;
  consented_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

export interface CallRecord {
  id: string;
  business_id: string;
  provider: string;
  provider_call_sid: string | null;
  from_number: string;
  to_number: string;
  normalized_status: CallOutcome;
  provider_status: string | null;
  direction: "inbound" | "outbound";
  duration_seconds: number | null;
  consent_state: ConsentState;
  consent_record_id: string | null;
  started_at: string | null;
  ended_at: string | null;
  raw_event_reference: string | null;
  created_at: string;
}

export interface LeadRecord {
  id: string;
  business_id: string;
  contact_id: string;
  source_call_id: string | null;
  status: LeadStatus;
  assigned_user_id: string | null;
  service_category: string | null;
  summary: string | null;
  booked_value_cents: number | null;
  first_response_at: string | null;
  booked_at: string | null;
  closed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ConversationRecord {
  id: string;
  business_id: string;
  contact_id: string;
  lead_id: string | null;
  status: ConversationStatus;
  last_message_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface MessageRecord {
  id: string;
  business_id: string;
  conversation_id: string;
  provider_message_sid: string | null;
  direction: MessageDirection;
  body: string;
  delivery_status: MessageDeliveryStatus;
  segment_count: number | null;
  sent_by_user_id: string | null;
  consent_record_id: string | null;
  created_at: string;
}

export interface LeadNoteRecord {
  id: string;
  business_id: string;
  lead_id: string;
  user_id: string;
  body: string;
  created_at: string;
}

export interface ActivityEventRecord {
  id: string;
  business_id: string;
  actor_user_id: string | null;
  entity_type: string;
  entity_id: string;
  event_type: string;
  summary: string;
  metadata: Record<string, unknown>;
  created_at: string;
}
