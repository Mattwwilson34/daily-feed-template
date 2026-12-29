CREATE TABLE feedback (
  url TEXT PRIMARY KEY,
  opened_at TEXT,
  pick TEXT,
  result TEXT,
  note TEXT,
  updated_at TEXT NOT NULL
);
