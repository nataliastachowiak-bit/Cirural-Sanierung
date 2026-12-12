CREATE SCHEMA IF NOT EXISTS resourceloop_geophoto;
CREATE TABLE IF NOT EXISTS resourceloop_geophoto.rooms (
  room_id uuid PRIMARY KEY,
  reader_hash text NOT NULL CHECK (reader_hash ~ '^[a-f0-9]{64}$'),
  writer_hash text NOT NULL CHECK (writer_hash ~ '^[a-f0-9]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (reader_hash <> writer_hash)
);
CREATE TABLE IF NOT EXISTS resourceloop_geophoto.photos (
  room_id uuid NOT NULL REFERENCES resourceloop_geophoto.rooms(room_id) ON DELETE CASCADE,
  photo_id uuid NOT NULL,
  iv text NOT NULL CHECK (iv ~ '^[a-f0-9]{24}$'),
  cipher text NOT NULL CHECK (length(cipher) BETWEEN 24 AND 1500000),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (room_id,photo_id)
);
CREATE INDEX IF NOT EXISTS geophoto_room_created ON resourceloop_geophoto.photos(room_id,created_at);
-- Apply through a separate migration owner. Grant only schema USAGE and table
-- SELECT/INSERT/DELETE to a dedicated application role, never the validation role.
-- No deployment or production migration is implied by this file.
