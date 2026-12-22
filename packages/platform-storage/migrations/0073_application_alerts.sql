-- A message in a Discord channel when someone applies, pinging whoever decides.
-- One row while alerts are on, none while they are off.
CREATE TABLE application_alert_settings (
  id INTEGER PRIMARY KEY CHECK(id=1),
  guild_id TEXT NOT NULL,
  channel_id TEXT NOT NULL,
  channel_name TEXT NOT NULL CHECK(length(channel_name) BETWEEN 1 AND 100),
  -- One administrator, one Discord role, or nobody.
  ping_person_id TEXT REFERENCES person_keys(id),
  ping_role_id TEXT,
  ping_role_name TEXT CHECK(ping_role_name IS NULL OR length(ping_role_name) BETWEEN 1 AND 100),
  saved_by TEXT REFERENCES person_keys(id),
  saved_at TEXT NOT NULL,
  CHECK(ping_person_id IS NULL OR ping_role_id IS NULL),
  CHECK((ping_role_id IS NULL)=(ping_role_name IS NULL))
);
CREATE TRIGGER application_alert_settings_erasure AFTER UPDATE OF erased_at ON person_keys
WHEN OLD.erased_at IS NULL AND NEW.erased_at IS NOT NULL
BEGIN
UPDATE application_alert_settings SET ping_person_id=NULL WHERE ping_person_id=NEW.id;
UPDATE application_alert_settings SET saved_by=NULL WHERE saved_by=NEW.id;
END;

-- Saved with the application, so an application never arrives without its alert.
CREATE TABLE application_alerts (
  application_id TEXT PRIMARY KEY,
  state TEXT NOT NULL DEFAULT 'queued' CHECK(state IN ('queued','sending','sent','failed','skipped')),
  attempts INTEGER NOT NULL DEFAULT 0,
  next_attempt_at TEXT NOT NULL,
  last_error TEXT,
  sent_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX application_alerts_due ON application_alerts(state,next_attempt_at);
CREATE TRIGGER application_alerts_application AFTER DELETE ON committee_applications
BEGIN DELETE FROM application_alerts WHERE application_id=OLD.id; END;
