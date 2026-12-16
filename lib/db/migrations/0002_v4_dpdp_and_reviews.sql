-- Fitnex V4 Part 2: DPDP Act 2023 / Rules 2025 Privacy Controls & Verified Booking Reviews

CREATE TABLE IF NOT EXISTS consent_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose text NOT NULL,
  consent_granted boolean NOT NULL,
  notice_version text NOT NULL DEFAULT 'v1.0-draft',
  source text NOT NULL DEFAULT 'web_ui',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_consent_user ON consent_records(user_id);

CREATE TABLE IF NOT EXISTS privacy_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_number text NOT NULL UNIQUE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  request_type text NOT NULL,
  details text NOT NULL,
  status text NOT NULL DEFAULT 'SUBMITTED',
  resolution_note text,
  reviewer_id uuid REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_privacy_req_user ON privacy_requests(user_id);

CREATE TABLE IF NOT EXISTS data_breach_incidents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_number text NOT NULL UNIQUE,
  title text NOT NULL,
  severity text NOT NULL DEFAULT 'MEDIUM',
  classification text NOT NULL,
  affected_records_count integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'DETECTED',
  escalation_note text,
  dpb_notified_at timestamptz,
  users_notified_at timestamptz,
  reported_by_id uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS facility_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  facility_id uuid NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
  booking_id uuid NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating integer NOT NULL,
  comment text NOT NULL,
  status text NOT NULL DEFAULT 'PUBLISHED',
  moderation_note text,
  moderated_by_id uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_facility_reviews_fac ON facility_reviews(facility_id);
