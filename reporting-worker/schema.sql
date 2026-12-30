CREATE TABLE IF NOT EXISTS builder_issues (
  case_id TEXT PRIMARY KEY,
  report_id TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  created_day TEXT NOT NULL,
  ip_bucket TEXT NOT NULL,
  builder_version TEXT NOT NULL,
  error_stage TEXT NOT NULL,
  report_json TEXT NOT NULL,
  triage_status TEXT NOT NULL DEFAULT 'new',
  triaged_at TEXT,
  triage_note TEXT
);
CREATE INDEX IF NOT EXISTS builder_issues_day_bucket
  ON builder_issues (created_day, ip_bucket);
CREATE INDEX IF NOT EXISTS builder_issues_created_at
  ON builder_issues (created_at);
