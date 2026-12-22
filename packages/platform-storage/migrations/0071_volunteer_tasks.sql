-- What happens between "I'd like to help" and a regular volunteer: questions on an
-- application, first tasks, what each member told us they like, and who is told what.

-- The conversation on an application, shown to the applicant and to whoever decides.
CREATE TABLE application_messages (
  id TEXT PRIMARY KEY,
  application_id TEXT NOT NULL REFERENCES committee_applications(id) ON DELETE CASCADE,
  author_id TEXT REFERENCES person_keys(id),
  from_applicant INTEGER NOT NULL CHECK(from_applicant IN (0,1)),
  body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 2000),
  sent_at TEXT NOT NULL
);
CREATE INDEX application_messages_thread ON application_messages(application_id,sent_at,id);
CREATE TRIGGER application_messages_application AFTER DELETE ON committee_applications
BEGIN DELETE FROM application_messages WHERE application_id=OLD.id; END;

-- One piece of work a lead gave one person.
CREATE TABLE volunteer_tasks (
  id TEXT PRIMARY KEY,
  person_id TEXT NOT NULL REFERENCES person_keys(id),
  committee_id TEXT REFERENCES committees(id),
  application_id TEXT,
  title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 200),
  details TEXT NOT NULL DEFAULT '' CHECK(length(details)<=2000),
  due_on TEXT NOT NULL CHECK(length(due_on)=10 AND date(due_on)=due_on),
  -- Who to ask about it. Falls back to the team's leads.
  contact_id TEXT REFERENCES person_keys(id),
  state TEXT NOT NULL CHECK(state IN ('assigned','submitted','done','released')),
  assigned_by TEXT REFERENCES person_keys(id),
  assigned_at TEXT NOT NULL,
  submitted_at TEXT,
  submit_note TEXT NOT NULL DEFAULT '' CHECK(length(submit_note)<=2000),
  done_at TEXT,
  confirmed_by TEXT REFERENCES person_keys(id),
  released_at TEXT,
  release_reason TEXT CHECK(release_reason IN ('gave_back','left_team','left_lvbt')),
  updated_at TEXT NOT NULL,
  CHECK((state='submitted')<=(submitted_at IS NOT NULL)),
  CHECK((state='done')=(done_at IS NOT NULL)),
  CHECK((state='released')=(released_at IS NOT NULL)),
  CHECK((released_at IS NULL)=(release_reason IS NULL))
);
CREATE INDEX volunteer_tasks_person ON volunteer_tasks(person_id,state,due_on);
CREATE INDEX volunteer_tasks_team ON volunteer_tasks(committee_id,state);
CREATE TRIGGER volunteer_tasks_person_erasure AFTER UPDATE OF erased_at ON person_keys
WHEN OLD.erased_at IS NULL AND NEW.erased_at IS NOT NULL
BEGIN
DELETE FROM volunteer_tasks WHERE person_id=NEW.id;
UPDATE application_messages SET author_id=NULL WHERE author_id=NEW.id;
END;
CREATE TRIGGER volunteer_tasks_erased_insert BEFORE INSERT ON volunteer_tasks
WHEN EXISTS(SELECT 1 FROM person_keys WHERE id=NEW.person_id AND erased_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT,'volunteer tasks cannot be saved after erasure'); END;
-- Leaving a team or LVBT hands back unfinished work, however the person left.
CREATE TRIGGER volunteer_tasks_team_left AFTER UPDATE OF ended_at ON committee_assignments
WHEN OLD.ended_at IS NULL AND NEW.ended_at IS NOT NULL
BEGIN
UPDATE volunteer_tasks SET state='released',released_at=NEW.ended_at,updated_at=NEW.ended_at,
  release_reason=(CASE WHEN NEW.end_reason='left_lvbt' THEN 'left_lvbt' ELSE 'left_team' END)
WHERE person_id=NEW.person_id AND committee_id=NEW.committee_id AND state='assigned';
END;
CREATE TRIGGER volunteer_tasks_lvbt_left AFTER INSERT ON membership_departures
BEGIN
UPDATE volunteer_tasks SET state='released',released_at=NEW.left_at,updated_at=NEW.left_at,release_reason='left_lvbt'
WHERE person_id=NEW.person_id AND state='assigned';
END;

-- What a member told us they want to help with. Each save adds a row and the newest counts.
CREATE TABLE member_preferences (
  id TEXT PRIMARY KEY,
  person_id TEXT NOT NULL REFERENCES person_keys(id),
  -- Team IDs, as a JSON array.
  team_ids TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(team_ids) AND json_type(team_ids)='array' AND length(team_ids)<=2000),
  available_hours TEXT NOT NULL DEFAULT '' CHECK(length(available_hours)<=1000),
  if_needed_hours TEXT NOT NULL DEFAULT '' CHECK(length(if_needed_hours)<=1000),
  availability TEXT NOT NULL DEFAULT '' CHECK(length(availability)<=500),
  saved_at TEXT NOT NULL
);
CREATE INDEX member_preferences_person ON member_preferences(person_id,saved_at,id);
CREATE TRIGGER member_preferences_erasure AFTER UPDATE OF erased_at ON person_keys
WHEN OLD.erased_at IS NULL AND NEW.erased_at IS NOT NULL
BEGIN DELETE FROM member_preferences WHERE person_id=NEW.id; END;
CREATE TRIGGER member_preferences_erased_insert BEFORE INSERT ON member_preferences
WHEN EXISTS(SELECT 1 FROM person_keys WHERE id=NEW.person_id AND erased_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT,'preferences cannot be saved after erasure'); END;

-- The teams each member is interested in: their own choice, or, until they make one, the teams
-- that match the boxes they ticked when they joined.
CREATE VIEW member_team_interests AS
SELECT p.id AS person_id,chosen.value AS committee_id FROM people p,
  json_each((SELECT team_ids FROM member_preferences m WHERE m.person_id=p.id ORDER BY m.saved_at DESC,m.id DESC LIMIT 1)) chosen
UNION
SELECT p.id,c.id FROM people p JOIN committees c JOIN json_each(c.interest_ids) allowed
  JOIN json_each((SELECT CASE WHEN json_type(e.details,'$.interests')='array' THEN json_extract(e.details,'$.interests') ELSE '[]' END
    FROM engagement_events e WHERE e.person_id=p.id AND e.type='joined' AND NOT EXISTS(SELECT 1 FROM engagement_events correction
      WHERE correction.person_id=p.id AND correction.type='correction' AND correction.reference=e.id)
    ORDER BY e.occurred_at DESC,e.id DESC LIMIT 1)) ticked ON ticked.value=allowed.value
WHERE NOT EXISTS(SELECT 1 FROM member_preferences m WHERE m.person_id=p.id);

-- What a team tells people who join it.
ALTER TABLE committees ADD COLUMN next_meeting_on TEXT
  CHECK(next_meeting_on IS NULL OR (length(next_meeting_on)=10 AND date(next_meeting_on)=next_meeting_on));
ALTER TABLE committees ADD COLUMN next_meeting_details TEXT NOT NULL DEFAULT '' CHECK(length(next_meeting_details)<=200);
-- Members join without waiting for a reply until this day, then the team goes back to replies.
ALTER TABLE committees ADD COLUMN instant_join_until TEXT
  CHECK(instant_join_until IS NULL OR (length(instant_join_until)=10 AND date(instant_join_until)=instant_join_until));

-- One email about something that happened. It is saved with the change it is about, holds record
-- IDs and no private text, and is written when it is sent.
CREATE TABLE member_notices (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK(kind IN ('application_received','application_sent','question_asked','question_answered',
    'application_accepted','application_declined','overdue_summary','task_given','task_submitted',
    'task_confirmed','team_invited','team_joined','team_left','lvbt_left')),
  person_id TEXT NOT NULL REFERENCES person_keys(id),
  application_id TEXT,
  task_id TEXT,
  committee_id TEXT,
  about_person_id TEXT REFERENCES person_keys(id),
  state TEXT NOT NULL DEFAULT 'queued' CHECK(state IN ('queued','sending','sent','failed','skipped')),
  attempts INTEGER NOT NULL DEFAULT 0,
  next_attempt_at TEXT NOT NULL,
  last_error TEXT,
  sent_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  -- The same event never writes to the same person twice.
  dedupe_key TEXT NOT NULL UNIQUE
);
CREATE INDEX member_notices_due ON member_notices(state,next_attempt_at);
CREATE INDEX member_notices_person ON member_notices(person_id,created_at);
CREATE TRIGGER member_notices_erasure AFTER UPDATE OF erased_at ON person_keys
WHEN OLD.erased_at IS NULL AND NEW.erased_at IS NOT NULL
BEGIN DELETE FROM member_notices WHERE person_id=NEW.id OR about_person_id=NEW.id; END;
