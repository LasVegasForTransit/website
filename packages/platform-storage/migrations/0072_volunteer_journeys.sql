-- Where each member is, and the one thing that should happen next.
--
-- Nobody sets a stage. This view works it out from what is recorded: joining, a welcome, a team,
-- finished tasks. The member account and the staff portal both read it, so they always agree.
-- platform-core/src/journey.ts has the words for each stage and step.
--
-- step_due_at is NULL when a step has no deadline. Steps that began before this went live have
-- none, so leads do not start with a list of overdue work.
CREATE VIEW volunteer_journeys AS
WITH started(at) AS (SELECT effective_at FROM membership_rules WHERE version=3),
facts AS MATERIALIZED (
  SELECT p.id AS person_id,p.membership_status,
    (SELECT since FROM membership_standing WHERE person_id=p.id) AS since,
    (SELECT max(e.occurred_at) FROM engagement_events e WHERE e.person_id=p.id AND e.type='welcomed') AS last_welcome_at,
    (SELECT max(e.occurred_at) FROM engagement_events e WHERE e.person_id=p.id AND e.type='check_in_held') AS last_check_in_at,
    (SELECT max(e.occurred_at) FROM engagement_events e WHERE e.person_id=p.id AND e.type IN
      ('rsvp','attended','volunteer_shift','role_changed','check_in_held','task_checkin_response','task_finished')) AS last_active_at,
    (SELECT a.id FROM committee_assignments a WHERE a.person_id=p.id AND a.ended_at IS NULL ORDER BY a.role='lead' DESC,a.started_at,a.id LIMIT 1) AS assignment_id,
    (SELECT q.id FROM committee_applications q WHERE q.person_id=p.id AND q.state='submitted' ORDER BY q.submitted_at,q.id LIMIT 1) AS application_id,
    (SELECT q.id FROM committee_applications q WHERE q.person_id=p.id AND q.state='accepted' AND q.assignment_id IS NULL
      AND julianday(q.decided_at)>=coalesce((SELECT julianday(since) FROM membership_standing WHERE person_id=p.id),0) ORDER BY q.decided_at DESC,q.id LIMIT 1) AS project_id,
    (SELECT t.id FROM volunteer_tasks t WHERE t.person_id=p.id AND t.state IN ('submitted','assigned') ORDER BY t.state='submitted' DESC,t.due_on,t.id LIMIT 1) AS task_id,
    (SELECT count(*) FROM volunteer_tasks t WHERE t.person_id=p.id AND t.state='done') AS tasks_done,
    (SELECT max(t.done_at) FROM volunteer_tasks t WHERE t.person_id=p.id AND t.state='done') AS last_done_at,
    EXISTS(SELECT 1 FROM staff_administrators WHERE person_id=p.id) AS administers
  FROM people p WHERE p.deleted_at IS NULL AND p.membership_status<>'not_member'
),
placed AS (
  SELECT f.*,CASE WHEN f.last_welcome_at IS NOT NULL AND (f.since IS NULL OR julianday(f.last_welcome_at)>=julianday(f.since)) THEN f.last_welcome_at END AS welcomed_at,
    a.committee_id AS team_id,a.role AS team_role,a.started_at AS team_since,
    q.committee_id AS application_team_id,q.submitted_at AS application_at,
    (SELECT m.from_applicant FROM application_messages m WHERE m.application_id=q.id ORDER BY m.sent_at DESC,m.id DESC LIMIT 1) AS last_message_from_applicant,
    (SELECT max(m.sent_at) FROM application_messages m WHERE m.application_id=q.id) AS last_message_at,
    r.role_title AS project_title,r.decided_at AS project_since,
    t.committee_id AS task_team_id,t.state AS task_state,t.due_on AS task_due_on,t.submitted_at AS task_submitted_at
  FROM facts f LEFT JOIN committee_assignments a ON a.id=f.assignment_id
    LEFT JOIN committee_applications q ON q.id=f.application_id
    LEFT JOIN committee_applications r ON r.id=f.project_id
    LEFT JOIN volunteer_tasks t ON t.id=f.task_id
),
staged AS (
  SELECT placed.*,
    CASE WHEN membership_status<>'member' THEN 'left'
      WHEN tasks_done>=2 OR team_role='lead' OR administers THEN 'regular'
      WHEN tasks_done=1 THEN 'first_task_done'
      WHEN team_id IS NOT NULL THEN 'on_team'
      WHEN welcomed_at IS NOT NULL THEN 'welcomed'
      ELSE 'joined' END AS stage,
    CASE WHEN membership_status<>'member' THEN NULL
      WHEN application_id IS NOT NULL AND last_message_from_applicant=0 THEN 'answer_question'
      WHEN application_id IS NOT NULL THEN 'reply_application'
      WHEN task_state='submitted' THEN 'confirm_task'
      WHEN task_state='assigned' THEN 'finish_task'
      WHEN team_role='lead' OR administers THEN NULL
      WHEN team_id IS NOT NULL AND tasks_done=0 THEN 'first_task'
      WHEN team_id IS NOT NULL AND tasks_done=1 THEN 'next_task'
      WHEN team_id IS NOT NULL THEN 'check_in'
      -- On a project that has no team.
      WHEN project_id IS NOT NULL AND tasks_done=0 THEN 'first_task'
      WHEN project_id IS NOT NULL THEN 'check_in'
      WHEN tasks_done>0 OR welcomed_at IS NOT NULL THEN 'suggest_team'
      ELSE 'welcome' END AS step
  FROM placed
)
SELECT person_id,stage,step,since,welcomed_at,team_id,team_role,team_since,project_title,application_id,task_id,tasks_done,last_done_at,last_active_at,last_check_in_at,
  CASE step WHEN 'answer_question' THEN application_team_id WHEN 'reply_application' THEN application_team_id
    WHEN 'confirm_task' THEN coalesce(task_team_id,team_id) WHEN 'finish_task' THEN coalesce(task_team_id,team_id) ELSE team_id END AS step_team_id,
  strftime('%Y-%m-%dT%H:%M:%fZ',CASE step
    WHEN 'reply_application' THEN julianday(CASE WHEN last_message_from_applicant=1 THEN last_message_at ELSE application_at END)+3
    WHEN 'confirm_task' THEN julianday(task_submitted_at)+3
    WHEN 'first_task' THEN CASE WHEN julianday(coalesce(team_since,project_since))>=julianday((SELECT at FROM started)) THEN julianday(coalesce(team_since,project_since))+3 END
    WHEN 'next_task' THEN julianday(last_done_at)+7
    WHEN 'check_in' THEN julianday(max(coalesce(last_active_at,last_done_at),last_done_at))+45
    WHEN 'welcome' THEN CASE WHEN julianday(since)>=julianday((SELECT at FROM started))-60 THEN julianday(since)+7 END
    WHEN 'suggest_team' THEN CASE WHEN last_check_in_at IS NULL OR julianday(last_check_in_at)<julianday(coalesce(last_done_at,welcomed_at))
      THEN CASE WHEN julianday(coalesce(last_done_at,welcomed_at))>=julianday((SELECT at FROM started)) THEN julianday(coalesce(last_done_at,welcomed_at))+7 END END
  END) AS step_due_at,
  CASE WHEN step='finish_task' THEN task_due_on END AS step_due_on
FROM staged;
