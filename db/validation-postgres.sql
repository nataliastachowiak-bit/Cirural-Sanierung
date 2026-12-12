-- VAL-05 / ADR-VAL-01: one-time administrative migration, not an app-start migration.
-- Execute ONLY after approval of the shared instance, with the database administrator.
-- Do not run against DG-02 without approval. Use a separate role, not the DG-02 owner.
BEGIN;
CREATE ROLE resourceloop_validation_writer LOGIN;
CREATE ROLE resourceloop_validation_review LOGIN;
CREATE SCHEMA resourceloop_validation;
REVOKE ALL ON SCHEMA resourceloop_validation FROM PUBLIC;
CREATE TABLE resourceloop_validation.mission_results (
  run_id uuid PRIMARY KEY,
  received_at timestamptz NOT NULL,
  source text NOT NULL CHECK (source IN ('participant','protected')),
  classification text NOT NULL DEFAULT 'unclassified' CHECK (classification IN ('unclassified','selftest','participant')),
  measurement jsonb NOT NULL CHECK (jsonb_typeof(measurement) = 'object' AND measurement->>'runId' = run_id::text)
);
REVOKE ALL ON TABLE resourceloop_validation.mission_results FROM PUBLIC;
GRANT USAGE ON SCHEMA resourceloop_validation TO resourceloop_validation_writer;
GRANT SELECT, INSERT ON TABLE resourceloop_validation.mission_results TO resourceloop_validation_writer;
GRANT USAGE ON SCHEMA resourceloop_validation TO resourceloop_validation_review;
GRANT SELECT, UPDATE (classification) ON TABLE resourceloop_validation.mission_results TO resourceloop_validation_review;
COMMIT;
-- Set both new roles' passwords interactively using psql \password, never in Git.
-- Verify that both roles cannot read/write any existing DG-02 objects before connecting the app.
-- No public network allowlist changes are required for an internal connection.
