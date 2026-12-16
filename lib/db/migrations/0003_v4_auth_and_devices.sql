-- Fitnex V4 Part 3: Multi-Auth Identity Linking, Cryptographic Device Binding & Single-Active-Device Enforcement

ALTER TABLE sessions
  ADD COLUMN IF NOT EXISTS device_record_id uuid,
  ADD COLUMN IF NOT EXISTS rotated_at timestamptz;

CREATE TABLE IF NOT EXISTS user_auth_identities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider text NOT NULL,
  provider_subject text NOT NULL,
  email text,
  verified_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_auth_provider_subject ON user_auth_identities(provider, provider_subject);
CREATE INDEX IF NOT EXISTS idx_auth_identities_user ON user_auth_identities(user_id);

CREATE TABLE IF NOT EXISTS registered_devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_key_hash text NOT NULL,
  device_label text NOT NULL,
  device_type text NOT NULL,
  os_name text NOT NULL,
  browser_app text NOT NULL,
  user_agent_summary text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  revoked_reason text,
  last_ip_prefix text,
  last_login_at timestamptz NOT NULL DEFAULT now(),
  registered_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_registered_devices_user ON registered_devices(user_id);
CREATE INDEX IF NOT EXISTS idx_registered_devices_hash ON registered_devices(device_key_hash);

CREATE TABLE IF NOT EXISTS auth_security_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  event_type text NOT NULL,
  provider text NOT NULL,
  device_id uuid,
  ip_prefix text,
  user_agent text,
  status text NOT NULL DEFAULT 'ALLOW',
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_auth_security_events_user ON auth_security_events(user_id);
