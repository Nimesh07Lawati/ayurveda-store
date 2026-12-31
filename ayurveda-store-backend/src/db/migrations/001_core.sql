-- ============================================================================
-- 001_core.sql — extensions, shared enums, identity and addresses
-- ============================================================================

-- pg_trgm powers the fuzzy "did you mean" product search (trigram similarity);
-- gen_random_uuid() is built into PostgreSQL 13+ so no uuid extension needed.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;

-- ─────────────────────────────── Enums ──────────────────────────────────────
-- Enums rather than CHECK constraints: they are self-documenting in the
-- catalog, cheap to store, and adding a value later is a single ALTER TYPE.

CREATE TYPE user_role       AS ENUM ('customer', 'staff', 'admin');
CREATE TYPE order_status    AS ENUM ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded');
CREATE TYPE payment_status  AS ENUM ('unpaid', 'paid', 'failed', 'refunded', 'partially_refunded');
CREATE TYPE payment_method  AS ENUM ('cod', 'esewa', 'khalti', 'card', 'bank_transfer');
CREATE TYPE publish_status  AS ENUM ('draft', 'published', 'archived');
CREATE TYPE discount_type   AS ENUM ('percentage', 'fixed');
CREATE TYPE address_type    AS ENUM ('shipping', 'billing');

-- ────────────────────────── updated_at trigger ──────────────────────────────
-- Attached to every table carrying an updated_at column. Keeping this in the
-- database (instead of in application code) means the timestamp is correct no
-- matter which client performed the write — including manual psql fixes.

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- ─────────────────────────────── users ──────────────────────────────────────
-- One table for customers, staff and admins, separated by `role`. A single
-- vendor store has a handful of staff, so a separate admin table would only
-- duplicate the auth logic.

CREATE TABLE users (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email          TEXT        NOT NULL,
  password_hash  TEXT        NOT NULL,
  first_name     TEXT        NOT NULL,
  last_name      TEXT        NOT NULL DEFAULT '',
  phone          TEXT,
  role           user_role   NOT NULL DEFAULT 'customer',
  avatar_url     TEXT,
  is_active      BOOLEAN     NOT NULL DEFAULT TRUE,
  email_verified BOOLEAN     NOT NULL DEFAULT FALSE,
  last_login_at  TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT users_email_format CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  CONSTRAINT users_first_name_not_blank CHECK (length(btrim(first_name)) > 0)
);

CREATE UNIQUE INDEX users_email_key ON users (lower(email));
CREATE INDEX users_role_idx ON users (role) WHERE is_active;

CREATE TRIGGER users_set_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ─────────────────────────── refresh_tokens ─────────────────────────────────
-- Only the SHA-256 hash of each refresh token is stored, so a dump of this
-- table cannot be replayed. `family_id` groups every token descended from one
-- login: if a revoked token is presented again (theft/replay), the whole
-- family is revoked at once.

CREATE TABLE refresh_tokens (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT        NOT NULL UNIQUE,
  family_id  UUID        NOT NULL,
  user_agent TEXT,
  ip_address TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX refresh_tokens_user_idx   ON refresh_tokens (user_id);
CREATE INDEX refresh_tokens_family_idx ON refresh_tokens (family_id);
CREATE INDEX refresh_tokens_active_idx ON refresh_tokens (expires_at) WHERE revoked_at IS NULL;

-- ───────────────────────────── addresses ────────────────────────────────────
-- Address book entries. Orders copy the address text at checkout time rather
-- than referencing a row, so editing an address never rewrites history.

CREATE TABLE addresses (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label          TEXT         NOT NULL DEFAULT 'Home',
  type           address_type NOT NULL DEFAULT 'shipping',
  recipient_name TEXT         NOT NULL,
  phone          TEXT         NOT NULL,
  line1          TEXT         NOT NULL,
  line2          TEXT,
  city           TEXT         NOT NULL,
  state          TEXT,
  postal_code    TEXT,
  country        TEXT         NOT NULL DEFAULT 'Nepal',
  is_default     BOOLEAN      NOT NULL DEFAULT FALSE,
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX addresses_user_idx ON addresses (user_id);
-- At most one default address per user per type.
CREATE UNIQUE INDEX addresses_one_default_per_type
  ON addresses (user_id, type) WHERE is_default;

CREATE TRIGGER addresses_set_updated_at
  BEFORE UPDATE ON addresses
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
