-- Additive migration. Existing core mission table and KPI exports are unchanged.
CREATE TABLE IF NOT EXISTS resourceloop_validation.gis_results (
 run_id uuid PRIMARY KEY,
 received_at timestamptz NOT NULL,
 classification text NOT NULL DEFAULT 'unclassified' CHECK (classification IN ('unclassified','selftest','participant')),
 measurement jsonb NOT NULL,
 CHECK (jsonb_typeof(measurement)='object'),
 CHECK (measurement->>'version'='RL-GIS-01'),
 CHECK (measurement->>'runId'=run_id::text),
 CHECK (measurement->>'caseId' IN ('X','Y'))
);
GRANT SELECT, INSERT ON resourceloop_validation.gis_results TO resourceloop_validation_writer;
GRANT SELECT, UPDATE(classification) ON resourceloop_validation.gis_results TO resourceloop_validation_review;
