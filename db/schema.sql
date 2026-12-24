-- Synthetic data only. One schema and one restricted role per site: a partner cannot read the clinic, and the clinic cannot read a partner.
CREATE SCHEMA IF NOT EXISTS clinic;
CREATE TABLE IF NOT EXISTS clinic.rooms (
  id uuid PRIMARY KEY,
  token_hash text NOT NULL UNIQUE,
  generation int NOT NULL DEFAULT 1,
  scenario text NOT NULL UNIQUE,
  rev int NOT NULL,
  state jsonb NOT NULL,                      -- the pure state machine's room, without its log
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS rooms_expiry ON clinic.rooms (expires_at);
-- The booking record. Capacity is one complete visit per date, enforced by the database, not only by code.
CREATE TABLE IF NOT EXISTS clinic.visits (
  room_id uuid NOT NULL REFERENCES clinic.rooms ON DELETE CASCADE,
  generation int NOT NULL,
  person text NOT NULL,
  original_slot int NOT NULL CHECK (original_slot BETWEEN 1 AND 4),
  slot int NOT NULL CHECK (slot BETWEEN 0 AND 4),
  PRIMARY KEY (room_id, generation, person),
  CONSTRAINT one_visit_per_date UNIQUE (room_id, generation, slot) DEFERRABLE INITIALLY DEFERRED,
  CONSTRAINT never_later CHECK (slot <= original_slot)
);
CREATE TABLE IF NOT EXISTS clinic.proposals (
  room_id uuid NOT NULL REFERENCES clinic.rooms ON DELETE CASCADE,
  generation int NOT NULL, rev int NOT NULL,
  slots int[] NOT NULL, open_slot int NOT NULL, quote jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (room_id, generation, rev)
);
CREATE TABLE IF NOT EXISTS clinic.decisions (
  room_id uuid NOT NULL REFERENCES clinic.rooms ON DELETE CASCADE,
  generation int NOT NULL, rev int NOT NULL, person text NOT NULL,
  decision text NOT NULL CHECK (decision IN ('accept', 'decline')),
  decided_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (room_id, generation, rev, person)
);
CREATE TABLE IF NOT EXISTS clinic.operations (
  room_id uuid NOT NULL REFERENCES clinic.rooms ON DELETE CASCADE,
  generation int NOT NULL, operation_id text NOT NULL, rev int NOT NULL, receipt jsonb NOT NULL,
  applied_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (room_id, generation, operation_id),
  CONSTRAINT one_commit_per_room UNIQUE (room_id, generation)
);
CREATE TABLE IF NOT EXISTS clinic.events (
  room_id uuid NOT NULL REFERENCES clinic.rooms ON DELETE CASCADE,
  generation int NOT NULL, seq int NOT NULL, entry jsonb NOT NULL,
  PRIMARY KEY (room_id, generation, seq)
);
CREATE TABLE IF NOT EXISTS clinic.patient_links (
  token_hash text PRIMARY KEY,
  room_id uuid NOT NULL REFERENCES clinic.rooms ON DELETE CASCADE,
  generation int NOT NULL, person text NOT NULL
);

-- The newest revision each partner said it has. Every open clinic page is told, whichever server process it is connected to.
ALTER TABLE clinic.rooms ADD COLUMN IF NOT EXISTS notice jsonb NOT NULL DEFAULT '{}';

-- One daily count for the site's own AI and voice keys, shared by the four sites. "who" is a keyed hash, never an address.
CREATE SCHEMA IF NOT EXISTS spend;
CREATE TABLE IF NOT EXISTS spend.used (day date NOT NULL, what text NOT NULL, who text NOT NULL, n int NOT NULL, PRIMARY KEY (day, what, who));
DELETE FROM spend.used WHERE day < current_date - 7;

DO $$ DECLARE s text; BEGIN
  FOREACH s IN ARRAY ARRAY['mobility', 'imaging', 'language'] LOOP
    EXECUTE format('CREATE SCHEMA IF NOT EXISTS %I', s);
    EXECUTE format('CREATE TABLE IF NOT EXISTS %I.requests (scenario text PRIMARY KEY, body jsonb NOT NULL, since_revision int NOT NULL DEFAULT 0, closed boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL)', s);
    -- Facts are appended, never edited. The highest revision is current.
    EXECUTE format('CREATE TABLE IF NOT EXISTS %I.facts (scenario text NOT NULL REFERENCES %I.requests ON DELETE CASCADE, revision int NOT NULL, body jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (scenario, revision))', s, s);
    -- What this partner has promised the clinic. One operation is one reservation, however often it is asked for, and a request has one at a time.
    EXECUTE format('CREATE TABLE IF NOT EXISTS %I.reservations (id text PRIMARY KEY, scenario text NOT NULL REFERENCES %I.requests ON DELETE CASCADE, operation text NOT NULL, revision int NOT NULL, items text[] NOT NULL, status text NOT NULL CHECK (status IN (''reserved'', ''released'', ''cancelled'')), created_at timestamptz NOT NULL DEFAULT now(), UNIQUE (scenario, operation))', s, s);
    EXECUTE format('CREATE UNIQUE INDEX IF NOT EXISTS one_active_reservation ON %I.reservations (scenario) WHERE status = ''reserved''', s);
    EXECUTE format('CREATE TABLE IF NOT EXISTS %I.invites (token_hash text PRIMARY KEY, code_hash text NOT NULL UNIQUE, scenario text NOT NULL REFERENCES %I.requests ON DELETE CASCADE, expires_at timestamptz NOT NULL, used_at timestamptz)', s, s);
    EXECUTE format('CREATE TABLE IF NOT EXISTS %I.sessions (token_hash text PRIMARY KEY, scenario text NOT NULL REFERENCES %I.requests ON DELETE CASCADE, expires_at timestamptz NOT NULL)', s, s);
  END LOOP;
  FOREACH s IN ARRAY ARRAY['clinic', 'mobility', 'imaging', 'language'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'tt_' || s) THEN EXECUTE format('CREATE ROLE %I NOLOGIN', 'tt_' || s); END IF;
    EXECUTE format('GRANT %I TO CURRENT_USER', 'tt_' || s);
    EXECUTE format('GRANT USAGE ON SCHEMA %I TO %I', s, 'tt_' || s);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA %I TO %I', s, 'tt_' || s);
    EXECUTE format('GRANT USAGE ON SCHEMA spend TO %I', 'tt_' || s);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE ON spend.used TO %I', 'tt_' || s);
  END LOOP;
END $$;
