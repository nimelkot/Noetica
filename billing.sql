CREATE TABLE IF NOT EXISTS access (
  subscription TEXT PRIMARY KEY,
  reference TEXT,
  customer TEXT,
  subscriber TEXT,
  paid INTEGER DEFAULT 0,
  enabled INTEGER DEFAULT 0,
  expires INTEGER DEFAULT 0,
  updated INTEGER DEFAULT 0,
  canceled INTEGER DEFAULT 0
);
CREATE INDEX IF NOT EXISTS access_lookup ON access(reference);
