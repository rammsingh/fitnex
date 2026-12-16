-- Fitnex V4 Migration: Customer & Partner Support Centre + AI Marketing & Growth Engine
-- Safe & idempotent: does not drop existing tables or modify financial history.

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS marketing_opt_in boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS preferred_language text NOT NULL DEFAULT 'en';

CREATE TABLE IF NOT EXISTS support_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  audience text NOT NULL,
  label text NOT NULL,
  department text NOT NULL,
  default_priority text NOT NULL DEFAULT 'NORMAL',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_number text NOT NULL UNIQUE,
  requester_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  requester_role text NOT NULL,
  category_code text NOT NULL REFERENCES support_categories(code),
  department text NOT NULL DEFAULT 'OPERATIONS',
  subject text NOT NULL,
  description text NOT NULL,
  priority text NOT NULL DEFAULT 'NORMAL',
  status text NOT NULL DEFAULT 'OPEN',
  assigned_to_id uuid REFERENCES users(id) ON DELETE SET NULL,
  facility_id uuid REFERENCES facilities(id) ON DELETE SET NULL,
  booking_id uuid REFERENCES bookings(id) ON DELETE SET NULL,
  ledger_entry_id uuid REFERENCES credit_ledger(id) ON DELETE SET NULL,
  payout_id uuid REFERENCES payouts(id) ON DELETE SET NULL,
  payment_reference text,
  resolution_summary text,
  escalated_at timestamptz,
  escalation_reason text,
  first_responded_at timestamptz,
  resolved_at timestamptz,
  closed_at timestamptz,
  reopen_count integer NOT NULL DEFAULT 0,
  ai_suggested_category text,
  ai_suggested_priority text,
  ai_sentiment text,
  ai_urgency_score double precision,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_support_tickets_requester ON support_tickets(requester_id);
CREATE INDEX IF NOT EXISTS idx_support_tickets_status ON support_tickets(status);
CREATE INDEX IF NOT EXISTS idx_support_tickets_priority ON support_tickets(priority);
CREATE INDEX IF NOT EXISTS idx_support_tickets_assigned ON support_tickets(assigned_to_id);
CREATE INDEX IF NOT EXISTS idx_support_tickets_created ON support_tickets(created_at);

CREATE TABLE IF NOT EXISTS support_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sender_role text NOT NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_support_messages_ticket ON support_messages(ticket_id);

CREATE TABLE IF NOT EXISTS support_internal_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  note text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_support_internal_notes_ticket ON support_internal_notes(ticket_id);

CREATE TABLE IF NOT EXISTS support_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  message_id uuid,
  uploader_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  original_filename text NOT NULL,
  mime_type text NOT NULL,
  size_bytes integer NOT NULL,
  storage_key text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_support_attachments_ticket ON support_attachments(ticket_id);

CREATE TABLE IF NOT EXISTS support_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  assigned_to_id uuid REFERENCES users(id) ON DELETE SET NULL,
  assigned_by_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  department text NOT NULL,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_support_assignments_ticket ON support_assignments(ticket_id);

CREATE TABLE IF NOT EXISTS support_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  actor_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  actor_role text NOT NULL,
  from_status text,
  to_status text NOT NULL,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_support_status_history_ticket ON support_status_history(ticket_id);

CREATE TABLE IF NOT EXISTS support_satisfaction (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL UNIQUE REFERENCES support_tickets(id) ON DELETE CASCADE,
  rater_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating integer NOT NULL,
  comment text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS support_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid REFERENCES support_tickets(id) ON DELETE SET NULL,
  actor_id uuid REFERENCES users(id) ON DELETE SET NULL,
  action text NOT NULL,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_support_audit_ticket ON support_audit_logs(ticket_id);

CREATE TABLE IF NOT EXISTS support_sla_configs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  priority text NOT NULL UNIQUE,
  first_response_minutes integer,
  resolution_minutes integer,
  updated_by_id uuid REFERENCES users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS marketing_config (
  id text PRIMARY KEY DEFAULT 'default',
  ai_enabled boolean NOT NULL DEFAULT true,
  human_approval_required boolean NOT NULL DEFAULT true,
  emergency_stop boolean NOT NULL DEFAULT false,
  monthly_ai_budget_inr integer NOT NULL DEFAULT 5000,
  max_campaign_budget_inr integer NOT NULL DEFAULT 25000,
  spend_month_key text NOT NULL DEFAULT '2026-12',
  month_spent_inr double precision NOT NULL DEFAULT 0,
  brand_voice text NOT NULL DEFAULT 'Energetic, trustworthy Indian fitness pass',
  updated_by_id uuid REFERENCES users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS promo_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  discount_type text NOT NULL,
  discount_value integer NOT NULL,
  max_uses integer NOT NULL DEFAULT 500,
  used_count integer NOT NULL DEFAULT 0,
  min_credits integer NOT NULL DEFAULT 0,
  expires_at timestamptz,
  status text NOT NULL DEFAULT 'ACTIVE',
  created_by_id uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS customer_segments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text NOT NULL,
  rule_type text NOT NULL,
  rule_config jsonb DEFAULT '{}'::jsonb,
  estimated_count integer NOT NULL DEFAULT 0,
  last_evaluated_at timestamptz,
  created_by_id uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS marketing_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  objective text NOT NULL,
  channel text NOT NULL,
  language text NOT NULL DEFAULT 'en',
  segment_id uuid REFERENCES customer_segments(id) ON DELETE SET NULL,
  facility_id uuid REFERENCES facilities(id) ON DELETE SET NULL,
  utm_source text NOT NULL DEFAULT 'fitnex',
  utm_medium text NOT NULL,
  utm_campaign text NOT NULL UNIQUE,
  content_headline text NOT NULL,
  content_body text NOT NULL,
  content_cta text NOT NULL DEFAULT 'Book Now on Fitnex',
  variants_json jsonb DEFAULT '[]'::jsonb,
  budget_limit_inr integer NOT NULL DEFAULT 0,
  spent_inr double precision NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'DRAFT',
  scheduled_at timestamptz,
  published_at timestamptz,
  blocked_reason text,
  approval_required boolean NOT NULL DEFAULT true,
  approved_by_id uuid REFERENCES users(id) ON DELETE SET NULL,
  approved_at timestamptz,
  rejection_reason text,
  created_by_id uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_marketing_campaigns_status ON marketing_campaigns(status);

CREATE TABLE IF NOT EXISTS marketing_recommendations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_name text NOT NULL,
  category text NOT NULL,
  business_reason text NOT NULL,
  target_audience text NOT NULL,
  expected_outcome text NOT NULL,
  estimated_cost_inr integer NOT NULL DEFAULT 0,
  confidence_score double precision NOT NULL DEFAULT 0.75,
  suggested_steps jsonb DEFAULT '[]'::jsonb,
  payload_json jsonb DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'NEW',
  reviewed_by_id uuid REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_marketing_recs_status ON marketing_recommendations(status);

CREATE TABLE IF NOT EXISTS campaign_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type text NOT NULL,
  entity_id text NOT NULL,
  requested_by_id uuid REFERENCES users(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'PENDING',
  reviewer_id uuid REFERENCES users(id) ON DELETE SET NULL,
  review_note text,
  estimated_cost_inr integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);

CREATE TABLE IF NOT EXISTS marketing_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid REFERENCES marketing_campaigns(id) ON DELETE SET NULL,
  user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  booking_id uuid REFERENCES bookings(id) ON DELETE SET NULL,
  lead_id uuid REFERENCES leads(id) ON DELETE SET NULL,
  event_type text NOT NULL,
  utm_source text,
  utm_campaign text,
  revenue_inr integer NOT NULL DEFAULT 0,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_marketing_events_campaign ON marketing_events(campaign_id);
CREATE INDEX IF NOT EXISTS idx_marketing_events_type ON marketing_events(event_type);

CREATE TABLE IF NOT EXISTS ai_usage_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_name text NOT NULL,
  task_type text NOT NULL,
  provider text NOT NULL,
  model text NOT NULL,
  prompt_tokens integer NOT NULL DEFAULT 0,
  completion_tokens integer NOT NULL DEFAULT 0,
  estimated_cost_inr double precision NOT NULL DEFAULT 0,
  status text NOT NULL,
  duration_ms integer NOT NULL DEFAULT 0,
  actor_id uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
