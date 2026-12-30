-- Apply once to an existing builder reports D1 database.
-- New submissions keep the default status until reviewed.
ALTER TABLE builder_issues ADD COLUMN triage_status TEXT NOT NULL DEFAULT 'new';
ALTER TABLE builder_issues ADD COLUMN triaged_at TEXT;
ALTER TABLE builder_issues ADD COLUMN triage_note TEXT;
