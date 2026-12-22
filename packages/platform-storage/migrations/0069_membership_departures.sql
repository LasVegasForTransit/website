-- Turning off the newsletter and leaving LVBT are separate choices.
--
-- Version 2 of the membership rule ended membership whenever newsletter consent was
-- withdrawn. Version 3 ends it only when someone leaves LVBT, which is recorded here.
-- A withdrawal made before version 3 took effect still means what the person was told at
-- the time ("this ends your membership"), so nobody's membership changes when this runs.
CREATE TABLE membership_departures (
  id TEXT PRIMARY KEY,
  person_id TEXT NOT NULL REFERENCES person_keys(id),
  left_at TEXT NOT NULL CHECK(julianday(left_at) IS NOT NULL),
  source TEXT NOT NULL CHECK(source IN ('account','staff')),
  recorded_by TEXT REFERENCES person_keys(id),
  created_at TEXT NOT NULL
);
CREATE INDEX membership_departures_person ON membership_departures(person_id,left_at);

INSERT INTO membership_rules(version,description,rule,effective_at,created_at,updated_at)
VALUES(3,'A member joined LVBT and has not left. Turning off the newsletter does not end membership.',
'{"version":3,"description":"A member joined LVBT and has not left. Turning off the newsletter does not end membership.","member_if":{"active_consent":"newsletter","current_roll":true,"kept_after_unsubscribing":true},"former_member_if":{"withdrawn_consent":"newsletter","withdrawn_roll":true,"departure":true}}',
strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now'));

-- The one place that decides who is a member, and since when.
-- "joined" is a newsletter consent that is active, or that was withdrawn under version 3
-- and has no departure after it.
CREATE VIEW membership_standing AS
WITH cutover(at) AS (SELECT julianday(effective_at) FROM membership_rules WHERE version=3)
SELECT k.id AS person_id,
  CASE
    WHEN EXISTS(SELECT 1 FROM consent_records c WHERE c.person_id=k.id AND c.scope='newsletter' AND (c.withdrawn_at IS NULL
      OR (julianday(c.withdrawn_at)>=(SELECT at FROM cutover) AND NOT EXISTS(SELECT 1 FROM membership_departures d
        WHERE d.person_id=k.id AND julianday(d.left_at)>=julianday(c.given_at))))) THEN 'member'
    WHEN EXISTS(SELECT 1 FROM membership_departures d WHERE d.person_id=k.id)
      OR EXISTS(SELECT 1 FROM consent_records c WHERE c.person_id=k.id AND c.scope='newsletter' AND c.withdrawn_at IS NOT NULL
        AND coalesce(julianday(c.withdrawn_at)<(SELECT at FROM cutover),1))
      OR EXISTS(SELECT 1 FROM consent_withdrawals w WHERE (w.person_id=k.id OR w.origin_person_id=k.id) AND w.scope='newsletter'
        AND coalesce(julianday(w.withdrawn_at)<(SELECT at FROM cutover),1))
      OR EXISTS(SELECT 1 FROM membership_roll r WHERE r.person_id=k.id AND julianday(r.revoked_at)<(SELECT at FROM cutover))
      THEN 'former_member'
    WHEN EXISTS(SELECT 1 FROM membership_roll r WHERE r.person_id=k.id AND r.recognized_at IS NOT NULL
      AND (r.entitled=1 OR r.revoked_at IS NOT NULL)) THEN 'member'
    WHEN EXISTS(SELECT 1 FROM consent_withdrawals w WHERE (w.person_id=k.id OR w.origin_person_id=k.id) AND w.scope='newsletter')
      OR EXISTS(SELECT 1 FROM membership_roll r WHERE r.person_id=k.id AND r.revoked_at IS NOT NULL) THEN 'former_member'
    ELSE 'not_member' END AS status,
  (SELECT min(c.given_at) FROM consent_records c WHERE c.person_id=k.id AND c.scope='newsletter' AND (c.withdrawn_at IS NULL
    OR (julianday(c.withdrawn_at)>=(SELECT at FROM cutover) AND NOT EXISTS(SELECT 1 FROM membership_departures d
      WHERE d.person_id=k.id AND julianday(d.left_at)>=julianday(c.given_at))))) AS since
FROM person_keys k;

DROP TRIGGER membership_consent_insert;
DROP TRIGGER membership_consent_update;
DROP TRIGGER membership_consent_delete;
DROP TRIGGER membership_roll_withdrawal;
DROP TRIGGER membership_roll_insert;
DROP TRIGGER membership_roll_update;
DROP TRIGGER membership_roll_delete;

CREATE TRIGGER membership_consent_insert AFTER INSERT ON consent_records WHEN NEW.scope='newsletter' BEGIN
UPDATE membership_roll SET review_reason=NULL WHERE person_id=NEW.person_id AND NEW.withdrawn_at IS NULL AND review_reason IN ('duplicate_review','pending_choice','choice_order_unknown','membership_status_unknown','newer_signup') AND julianday(NEW.given_at)>julianday(observed_at);
UPDATE membership_roll SET entitled=0,review_reason=NULL,revoked_at=NEW.withdrawn_at WHERE person_id IN (NEW.person_id) AND (NEW.withdrawn_at) IS NOT NULL AND (revoked_at IS NULL OR julianday(revoked_at)<julianday(NEW.withdrawn_at));
UPDATE people SET membership_status=(SELECT status FROM membership_standing WHERE person_id=people.id),
  membership_rules_version=3,updated_at=NEW.updated_at WHERE id IN (NEW.person_id) AND deleted_at IS NULL AND coalesce(membership_rules_version,3)<=3;
END;
CREATE TRIGGER membership_consent_update AFTER UPDATE OF person_id,scope,withdrawn_at ON consent_records WHEN OLD.scope='newsletter' OR NEW.scope='newsletter' BEGIN
UPDATE membership_roll SET entitled=0,review_reason=NULL,revoked_at=(CASE WHEN NEW.scope='newsletter' THEN NEW.withdrawn_at ELSE NULL END) WHERE person_id IN (NEW.person_id) AND OLD.person_id=NEW.person_id
  AND NOT EXISTS(SELECT 1 FROM staff_operations o JOIN merges m ON m.id=o.target_id
    WHERE o.kind='person.merge' AND o.applied_at IS NULL
      AND m.unmerged_at IS NULL AND m.erased_at IS NULL
      AND NEW.person_id IN (m.surviving_person_id,m.merged_person_id))
  AND (CASE WHEN NEW.scope='newsletter' THEN NEW.withdrawn_at ELSE NULL END) IS NOT NULL AND (revoked_at IS NULL OR julianday(revoked_at)<julianday(CASE WHEN NEW.scope='newsletter' THEN NEW.withdrawn_at ELSE NULL END));
UPDATE people SET membership_status=(SELECT status FROM membership_standing WHERE person_id=people.id),
  membership_rules_version=3,updated_at=NEW.updated_at WHERE id IN (OLD.person_id,NEW.person_id) AND deleted_at IS NULL AND coalesce(membership_rules_version,3)<=3;
END;
CREATE TRIGGER membership_consent_delete AFTER DELETE ON consent_records WHEN OLD.scope='newsletter' BEGIN
UPDATE people SET membership_status=(SELECT status FROM membership_standing WHERE person_id=people.id),
  membership_rules_version=3,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id IN (OLD.person_id) AND deleted_at IS NULL AND coalesce(membership_rules_version,3)<=3;
END;
CREATE TRIGGER membership_roll_withdrawal AFTER INSERT ON consent_withdrawals WHEN NEW.scope='newsletter' BEGIN
UPDATE membership_roll SET entitled=0,review_reason=NULL,revoked_at=NEW.withdrawn_at WHERE person_id IN (NEW.person_id,NEW.origin_person_id) AND (NEW.withdrawn_at) IS NOT NULL AND (revoked_at IS NULL OR julianday(revoked_at)<julianday(NEW.withdrawn_at));
UPDATE people SET membership_status=(SELECT status FROM membership_standing WHERE person_id=people.id),
  membership_rules_version=3,updated_at=NEW.recorded_at WHERE id IN (NEW.person_id,NEW.origin_person_id) AND deleted_at IS NULL AND coalesce(membership_rules_version,3)<=3;
END;
CREATE TRIGGER membership_roll_insert AFTER INSERT ON membership_roll BEGIN
UPDATE people SET membership_status=(SELECT status FROM membership_standing WHERE person_id=people.id),
  membership_rules_version=3,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id IN (NEW.person_id) AND deleted_at IS NULL AND coalesce(membership_rules_version,3)<=3;
INSERT INTO newsletter_sync_jobs(person_id,generation,state,requested_at,next_attempt_at) SELECT id,1,'queued',strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM people WHERE id IN (NEW.person_id) AND deleted_at IS NULL ON CONFLICT(person_id) DO UPDATE SET generation=generation+1,state='queued',requested_at=excluded.requested_at,next_attempt_at=excluded.next_attempt_at,last_failure=NULL;
END;
CREATE TRIGGER membership_roll_update AFTER UPDATE ON membership_roll BEGIN
UPDATE people SET membership_status=(SELECT status FROM membership_standing WHERE person_id=people.id),
  membership_rules_version=3,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id IN (OLD.person_id,NEW.person_id) AND deleted_at IS NULL AND coalesce(membership_rules_version,3)<=3;
INSERT INTO newsletter_sync_jobs(person_id,generation,state,requested_at,next_attempt_at) SELECT id,1,'queued',strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM people WHERE id IN (OLD.person_id,NEW.person_id) AND deleted_at IS NULL ON CONFLICT(person_id) DO UPDATE SET generation=generation+1,state='queued',requested_at=excluded.requested_at,next_attempt_at=excluded.next_attempt_at,last_failure=NULL;
END;
CREATE TRIGGER membership_roll_delete AFTER DELETE ON membership_roll BEGIN
UPDATE people SET membership_status=(SELECT status FROM membership_standing WHERE person_id=people.id),
  membership_rules_version=3,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id IN (OLD.person_id) AND deleted_at IS NULL AND coalesce(membership_rules_version,3)<=3;
INSERT INTO newsletter_sync_jobs(person_id,generation,state,requested_at,next_attempt_at) SELECT id,1,'queued',strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM people WHERE id IN (OLD.person_id) AND deleted_at IS NULL ON CONFLICT(person_id) DO UPDATE SET generation=generation+1,state='queued',requested_at=excluded.requested_at,next_attempt_at=excluded.next_attempt_at,last_failure=NULL;
END;
CREATE TRIGGER membership_departure_insert AFTER INSERT ON membership_departures BEGIN
UPDATE people SET membership_status=(SELECT status FROM membership_standing WHERE person_id=people.id),
  membership_rules_version=3,updated_at=NEW.created_at WHERE id IN (NEW.person_id) AND deleted_at IS NULL AND coalesce(membership_rules_version,3)<=3;
END;
CREATE TRIGGER membership_departure_update AFTER UPDATE OF person_id ON membership_departures BEGIN
UPDATE people SET membership_status=(SELECT status FROM membership_standing WHERE person_id=people.id),
  membership_rules_version=3,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id IN (OLD.person_id,NEW.person_id) AND deleted_at IS NULL AND coalesce(membership_rules_version,3)<=3;
END;
CREATE TRIGGER membership_departure_erasure AFTER UPDATE OF erased_at ON person_keys
WHEN NEW.erased_at IS NOT NULL
BEGIN DELETE FROM membership_departures WHERE person_id=NEW.id; END;
CREATE TRIGGER membership_departure_erased_insert BEFORE INSERT ON membership_departures
WHEN EXISTS(SELECT 1 FROM person_keys WHERE id=NEW.person_id AND erased_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT,'erased membership departure'); END;

-- Why a waiting application closed, when nobody decided it.
ALTER TABLE committee_applications ADD COLUMN closed_reason TEXT
  CHECK(closed_reason IS NULL OR (state='withdrawn' AND closed_reason IN ('withdrawn','left_lvbt')));
UPDATE committee_applications SET closed_reason='withdrawn' WHERE state='withdrawn';
