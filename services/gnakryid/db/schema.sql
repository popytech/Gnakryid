CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,                       -- sub OIDC (identifiant GNAKRYID)
  email TEXT, phone TEXT, name TEXT, locale TEXT NOT NULL DEFAULT 'fr',
  email_verified_at TIMESTAMPTZ, phone_verified_at TIMESTAMPTZ,
  internal_role TEXT CHECK (internal_role IN ('supervisor','tech_admin')),
  deletion_requested_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS businesses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL, legal_form TEXT, rccm TEXT, nif TEXT, activity TEXT,
  website TEXT, address TEXT, monthly_volume BIGINT, country TEXT NOT NULL DEFAULT 'GN',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS memberships (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'owner' CHECK (role IN ('owner','admin','member')),
  PRIMARY KEY (user_id, business_id)
);
CREATE TABLE IF NOT EXISTS invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  email TEXT NOT NULL, role TEXT NOT NULL CHECK (role IN ('admin','member')),
  token_hash TEXT NOT NULL UNIQUE, expires_at TIMESTAMPTZ NOT NULL, accepted_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS persons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL, birth_date DATE,
  role TEXT NOT NULL CHECK (role IN ('representative','beneficial_owner')),
  share NUMERIC(5,2)
);
CREATE TABLE IF NOT EXISTS api_clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product TEXT NOT NULL UNIQUE, key_hash TEXT NOT NULL,
  scopes TEXT[] NOT NULL DEFAULT '{verifications}',
  webhook_url TEXT, webhook_secret_enc BYTEA, revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS product_links (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product TEXT NOT NULL, local_id TEXT NOT NULL,
  open_balance BOOLEAN NOT NULL DEFAULT false,
  linked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, product)
);
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device TEXT, last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL, ended_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS verifications (
  id TEXT PRIMARY KEY,
  business_id UUID REFERENCES businesses(id),
  api_client_id UUID NOT NULL REFERENCES api_clients(id),
  external_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN
    ('draft','submitted','processing','reanalysis','needs_correction','verified','rejected','expired','revoked')),
  score INT, level TEXT, failures INT NOT NULL DEFAULT 0, appealed BOOLEAN NOT NULL DEFAULT false,
  owner_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  declarant_is_director BOOLEAN NOT NULL DEFAULT true,
  return_url TEXT, message TEXT,
  submitted_at TIMESTAMPTZ, verified_at TIMESTAMPTZ, expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS idempotency (
  api_client_id UUID NOT NULL, key TEXT NOT NULL, verification_id TEXT NOT NULL,
  PRIMARY KEY (api_client_id, key)
);
CREATE TABLE IF NOT EXISTS documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  verification_id TEXT NOT NULL REFERENCES verifications(id) ON DELETE CASCADE,
  type TEXT NOT NULL, path TEXT NOT NULL, mime TEXT NOT NULL, sha256 TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('received','accepted','rejected','replaced')),
  reject_reason TEXT, meta JSONB NOT NULL DEFAULT '{}',
  delete_after TIMESTAMPTZ, deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS extractions (
  id BIGSERIAL PRIMARY KEY,
  decision_run UUID NOT NULL, document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  field TEXT NOT NULL, value TEXT, confidence REAL, value_b TEXT, confidence_b REAL,
  zone TEXT, model_a TEXT NOT NULL, model_b TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS checks (
  id BIGSERIAL PRIMARY KEY, decision_run UUID NOT NULL,
  verification_id TEXT NOT NULL REFERENCES verifications(id) ON DELETE CASCADE,
  code TEXT NOT NULL, result TEXT NOT NULL, points INT NOT NULL DEFAULT 0,
  detail TEXT, document_types TEXT[] NOT NULL DEFAULT '{}'
);
CREATE TABLE IF NOT EXISTS decisions (
  id UUID PRIMARY KEY,
  verification_id TEXT NOT NULL REFERENCES verifications(id) ON DELETE CASCADE,
  decision TEXT NOT NULL, reason TEXT NOT NULL, score INT NOT NULL,
  rules JSONB NOT NULL, models JSONB NOT NULL, input JSONB NOT NULL,
  silent BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS consents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL, verification_id TEXT, kind TEXT NOT NULL,
  version TEXT NOT NULL, text TEXT NOT NULL, product TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGSERIAL PRIMARY KEY, actor TEXT NOT NULL, action TEXT NOT NULL, object TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value JSONB NOT NULL);
CREATE TABLE IF NOT EXISTS webhook_events (
  id TEXT PRIMARY KEY, api_client_id UUID NOT NULL REFERENCES api_clients(id),
  type TEXT NOT NULL, payload JSONB NOT NULL, delivered_at TIMESTAMPTZ, attempts INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sanctions (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, aliases TEXT[] NOT NULL DEFAULT '{}',
  birth_dates TEXT[] NOT NULL DEFAULT '{}', source TEXT NOT NULL
);

-- Journal en ajout seul ; décisions non modifiables à la main.
CREATE OR REPLACE FUNCTION forbid_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' AND current_setting('gnakryid.retention', true) = 'on' THEN RETURN OLD; END IF;
  RAISE EXCEPTION '% est en ajout seul', TG_TABLE_NAME;
END $$;
DROP TRIGGER IF EXISTS audit_append_only ON audit_logs;
CREATE TRIGGER audit_append_only BEFORE UPDATE OR DELETE ON audit_logs FOR EACH ROW EXECUTE FUNCTION forbid_change();
DROP TRIGGER IF EXISTS decisions_append_only ON decisions;
CREATE TRIGGER decisions_append_only BEFORE UPDATE OR DELETE ON decisions FOR EACH ROW EXECUTE FUNCTION forbid_change();

-- Compte : profil, préférences, pause
ALTER TABLE users ADD COLUMN IF NOT EXISTS pseudo TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS photo_path TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS theme TEXT NOT NULL DEFAULT 'light' CHECK (theme IN ('light','dark','system'));
ALTER TABLE users ADD COLUMN IF NOT EXISTS preferences JSONB NOT NULL DEFAULT '{}';
ALTER TABLE users ADD COLUMN IF NOT EXISTS deactivated_at TIMESTAMPTZ;
CREATE TABLE IF NOT EXISTS app_grants (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  app TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, app)
);
-- Vérification d'identité d'une personne (compte ou API)
CREATE TABLE IF NOT EXISTS identity_checks (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  api_client_id UUID REFERENCES api_clients(id),
  type TEXT NOT NULL DEFAULT 'individu' CHECK (type IN ('individu','entreprise')),
  status TEXT NOT NULL DEFAULT 'processing' CHECK (status IN ('processing','verified','refused','error')),
  phone TEXT, full_name TEXT, id_number_enc BYTEA, id_number_last TEXT, expires_on DATE,
  matches BOOLEAN, reason TEXT, details JSONB NOT NULL DEFAULT '{}',
  files JSONB NOT NULL DEFAULT '[]', delete_after TIMESTAMPTZ,
  price_gnf INT NOT NULL DEFAULT 0, idempotency_key TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS identity_checks_idem ON identity_checks (api_client_id, idempotency_key);
CREATE INDEX IF NOT EXISTS identity_checks_user ON identity_checks (user_id, created_at DESC);
-- Clés API vendues aux entreprises ; les produits GNAKRY n'ont ni propriétaire ni quota.
ALTER TABLE api_clients ADD COLUMN IF NOT EXISTS owner_user_id TEXT REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE api_clients ADD COLUMN IF NOT EXISTS plan TEXT;
ALTER TABLE api_clients ADD COLUMN IF NOT EXISTS plan_requested TEXT;
