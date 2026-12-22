// Where volunteers are and what should happen next, for the member account, the staff pipeline
// and the "Needs you" list. The stages and steps come from the volunteer_journeys view, so the
// person and their lead always see the same answer.
import {
  STAGES,
  type NeedKind,
  type Stage,
  type Step,
} from '@lasvegasfortransit/platform-core/journey';
import { lasVegasDay } from '@lasvegasfortransit/platform-core/las-vegas-day';
import { leadCommitteeIds } from '@lasvegasfortransit/platform-core/permissions';
import type { Actor, Page } from '@lasvegasfortransit/platform-core/staff-types';
import type { Db, SqlValue } from './db';
import { failedAlerts } from './application-alerts';
import { failedNotices } from './member-notices';
import { InvalidCursor, validatePersonCursor } from './staff-history';
import { OpeningService, type OpeningKind } from './openings';
import { teamsWithoutLead } from './team-details';
import { WELCOME_SCOPE } from './welcome-scope';

export interface Journey {
  personId: string;
  stage: Stage;
  step: Step | null;
  since: string | null;
  welcomedAt: string | null;
  welcomedByName: string | null;
  teamId: string | null;
  teamName: string | null;
  teamRole: 'member' | 'lead' | null;
  teamSince: string | null;
  /** The project they were accepted onto, when it has no team. */
  projectTitle: string | null;
  applicationId: string | null;
  taskId: string | null;
  taskTitle: string | null;
  tasksDone: number;
  lastActiveAt: string | null;
  lastCheckInAt: string | null;
  /** The team the next step belongs to. */
  stepTeamId: string | null;
  stepTeamName: string | null;
  /** When staff should have done it, as a time. Null when there is no deadline. */
  stepDueAt: string | null;
  /** The day a task is due, for "Finish your task". */
  stepDueOn: string | null;
}
interface JourneyRow {
  person_id: string;
  stage: Stage;
  step: Step | null;
  since: string | null;
  welcomed_at: string | null;
  welcomed_by: string | null;
  team_id: string | null;
  team_name: string | null;
  team_role: 'member' | 'lead' | null;
  team_since: string | null;
  project_title: string | null;
  application_id: string | null;
  task_id: string | null;
  task_title: string | null;
  tasks_done: number;
  last_active_at: string | null;
  last_check_in_at: string | null;
  step_team_id: string | null;
  step_team_name: string | null;
  step_due_at: string | null;
  step_due_on: string | null;
}
const SELECT = `SELECT j.*,c.name AS team_name,s.name AS step_team_name,k.title AS task_title,
  (SELECT nullif(trim(coalesce(w.given_name,'')||' '||coalesce(w.family_name,'')),'') FROM engagement_events e JOIN people w ON w.id=json_extract(e.details,'$.actorId')
    WHERE e.person_id=j.person_id AND e.type='welcomed' AND e.occurred_at=j.welcomed_at LIMIT 1) AS welcomed_by`;
const FROM = `FROM volunteer_journeys j LEFT JOIN committees c ON c.id=j.team_id LEFT JOIN committees s ON s.id=j.step_team_id LEFT JOIN volunteer_tasks k ON k.id=j.task_id`;
function journey(row: JourneyRow): Journey {
  return {
    personId: row.person_id,
    stage: row.stage,
    step: row.step,
    since: row.since,
    welcomedAt: row.welcomed_at,
    welcomedByName: row.welcomed_by,
    teamId: row.team_id,
    teamName: row.team_name,
    teamRole: row.team_role,
    teamSince: row.team_since,
    projectTitle: row.project_title,
    applicationId: row.application_id,
    taskId: row.task_id,
    taskTitle: row.task_title,
    tasksDone: row.tasks_done,
    lastActiveAt: row.last_active_at,
    lastCheckInAt: row.last_check_in_at,
    stepTeamId: row.step_team_id,
    stepTeamName: row.step_team_name,
    stepDueAt: row.step_due_at,
    stepDueOn: row.step_due_on,
  };
}

/** One person's stage and next step. Check who may see it first. */
export async function journeyFor(db: Db, personId: string): Promise<Journey | null> {
  const row = await db
    .prepare(`${SELECT} ${FROM} WHERE j.person_id=?`)
    .bind(personId)
    .first<JourneyRow>();
  return row ? journey(row) : null;
}

/** Steps a staff member does. The others wait for the volunteer. */
export function staffStep(step: Step | null): boolean {
  return step !== null && step !== 'finish_task' && step !== 'answer_question';
}
/** Late, for whoever the step belongs to. */
export function stepOverdue(
  entry: Pick<Journey, 'step' | 'stepDueAt' | 'stepDueOn'>,
  now: Date,
): boolean {
  if (entry.step === 'finish_task')
    return entry.stepDueOn !== null && entry.stepDueOn < lasVegasDay(now);
  return entry.stepDueAt !== null && Date.parse(entry.stepDueAt) <= now.getTime();
}

export interface PipelinePerson extends Journey {
  givenName: string | null;
  familyName: string | null;
  overdue: boolean;
}
export interface Pipeline extends Page<PipelinePerson> {
  counts: Record<Stage, number>;
}

/** Volunteers (alias `j`) a lead works with: on their team, applying to it, or doing its tasks. */
function pipelineScope(actor: Actor, teamId?: string): { sql: string; values: SqlValue[] } {
  if (actor.membershipStatus !== 'member') return { sql: '0', values: [] };
  const teams = teamId ? [teamId] : leadCommitteeIds(actor);
  if (actor.staffAdmin && !teamId) return { sql: '1', values: [] };
  if (!actor.staffAdmin && teamId && !leadCommitteeIds(actor).includes(teamId))
    return { sql: '0', values: [] };
  const list = JSON.stringify(teams);
  return {
    sql: `(EXISTS(SELECT 1 FROM committee_assignments x WHERE x.person_id=j.person_id AND x.committee_id IN (SELECT value FROM json_each(?)))
      OR EXISTS(SELECT 1 FROM committee_applications x WHERE x.person_id=j.person_id AND x.state='submitted' AND x.committee_id IN (SELECT value FROM json_each(?)))
      OR EXISTS(SELECT 1 FROM volunteer_tasks x WHERE x.person_id=j.person_id AND x.state<>'released' AND x.committee_id IN (SELECT value FROM json_each(?))))`,
    values: [list, list, list],
  };
}

/** One thing waiting for a staff member. */
export interface Need {
  kind: NeedKind;
  /** The application, task, person, team or listing it is about. */
  id: string;
  personId: string | null;
  name: string;
  teamId: string | null;
  teamName: string | null;
  /** The role, task or team it is about. */
  subject: string | null;
  /** The applicant wrote back to a question. */
  answered: boolean;
  dueAt: string | null;
  overdue: boolean;
  count: number;
  /** For a listing with no contact. */
  openingKind?: OpeningKind;
}
export interface NeedsYou {
  items: Need[];
  overdue: number;
  tasksInProgress: number;
}

const NAME = `coalesce(nullif(trim(coalesce(p.given_name,'')||' '||coalesce(p.family_name,'')),''),p.email,'')`;
interface NeedRow {
  kind: NeedKind;
  id: string;
  person_id: string;
  name: string;
  team_id: string | null;
  team_name: string | null;
  subject: string | null;
  answered: number;
  due_at: string | null;
}

export class JourneyService {
  constructor(private readonly db: Db) {}

  /** Everyone the actor works with, by stage. The person who has waited longest is first. */
  async pipeline(
    actor: Actor,
    input: { stage: Stage; teamId?: string; cursor?: string; limit?: number },
    now = new Date(),
  ): Promise<Pipeline> {
    const scope = pipelineScope(actor, input.teamId);
    const limit = Math.max(1, Math.min(100, Math.floor(input.limit ?? 50)));
    const counted = await this.db
      .prepare(
        `SELECT j.stage,count(*) AS n FROM volunteer_journeys j WHERE ${scope.sql} GROUP BY j.stage`,
      )
      .bind(...scope.values)
      .all<{ stage: Stage; n: number }>();
    const counts = Object.fromEntries(STAGES.map((stage) => [stage, 0])) as Record<Stage, number>;
    for (const row of counted.results) counts[row.stage] = row.n;
    // No deadline sorts last, then the order people joined.
    const order = `coalesce(j.step_due_at,j.step_due_on,'9'||coalesce(j.since,'999'))`;
    const [after, afterId] = input.cursor ? cursorParts(input.cursor) : [null, null];
    const { results } = await this.db
      .prepare(
        `${SELECT},${order} AS sort_key,p.given_name,p.family_name ${FROM} JOIN people p ON p.id=j.person_id
         WHERE j.stage=? AND ${scope.sql} ${after === null ? '' : `AND (${order},j.person_id)>(?,?)`} ORDER BY sort_key,j.person_id LIMIT ?`,
      )
      .bind(input.stage, ...scope.values, ...(after === null ? [] : [after, afterId]), limit + 1)
      .all<
        JourneyRow & { sort_key: string; given_name: string | null; family_name: string | null }
      >();
    const items = results.slice(0, limit);
    const last = items.at(-1);
    return {
      counts,
      items: items.map((row) => {
        const entry = journey(row);
        return {
          ...entry,
          givenName: row.given_name,
          familyName: row.family_name,
          overdue: stepOverdue(entry, now),
        };
      }),
      nextCursor: results.length > limit && last ? `${last.sort_key}~${last.person_id}` : null,
    };
  }

  /** Everything waiting for this staff member, the most overdue first. */
  async needsYou(actor: Actor, now = new Date()): Promise<NeedsYou> {
    if (actor.membershipStatus !== 'member') return { items: [], overdue: 0, tasksInProgress: 0 };
    const teams = JSON.stringify(leadCommitteeIds(actor));
    const all = actor.staffAdmin ? 1 : 0;
    const mine = (column: string) => `(?1=1 OR ${column} IN (SELECT value FROM json_each(?2)))`;
    const people = await this.db
      .prepare(
        `SELECT 'reply_application' AS kind,a.id,a.person_id,${NAME} AS name,c.id AS team_id,c.name AS team_name,coalesce(a.role_title,c.name) AS subject,
           coalesce(m.from_applicant,0) AS answered,strftime('%Y-%m-%dT%H:%M:%fZ',julianday(coalesce(m.sent_at,a.submitted_at))+3) AS due_at
         FROM committee_applications a JOIN people p ON p.id=a.person_id AND p.deleted_at IS NULL LEFT JOIN committees c ON c.id=a.committee_id
         LEFT JOIN application_messages m ON m.id=(SELECT id FROM application_messages WHERE application_id=a.id ORDER BY sent_at DESC,id DESC LIMIT 1)
         WHERE a.state='submitted' AND coalesce(m.from_applicant,1)=1 AND ${mine('a.committee_id')}
         UNION ALL
         SELECT CASE t.state WHEN 'submitted' THEN 'confirm_task' ELSE 'late_task' END,t.id,t.person_id,${NAME},c.id,c.name,t.title,0,
           CASE t.state WHEN 'submitted' THEN strftime('%Y-%m-%dT%H:%M:%fZ',julianday(t.submitted_at)+3) ELSE t.due_on||'T20:00:00.000Z' END
         FROM volunteer_tasks t JOIN people p ON p.id=t.person_id AND p.deleted_at IS NULL LEFT JOIN committees c ON c.id=t.committee_id
         WHERE (t.state='submitted' OR (t.state='assigned' AND t.due_on<?3)) AND ${mine('t.committee_id')}
         UNION ALL
         SELECT j.step,j.person_id,j.person_id,${NAME},c.id,c.name,coalesce(c.name,j.project_title),0,j.step_due_at
         FROM volunteer_journeys j JOIN people p ON p.id=j.person_id LEFT JOIN committees c ON c.id=j.team_id
         WHERE j.step_due_at IS NOT NULL AND ((j.step IN ('first_task','next_task') AND ${mine('j.team_id')})
           OR (j.step='check_in' AND j.step_due_at<=?4 AND ${mine('j.team_id')})
           OR (j.step IN ('welcome','suggest_team') AND ${WELCOME_SCOPE.replaceAll('?', '?5')}))
         ORDER BY due_at,name LIMIT 200`,
      )
      .bind(all, teams, lasVegasDay(now), now.toISOString(), actor.personId)
      .all<NeedRow>();
    const items: Need[] = people.results.map((row) => ({
      kind: row.kind,
      id: row.id,
      personId: row.person_id,
      name: row.name,
      teamId: row.team_id,
      teamName: row.team_name,
      subject: row.subject,
      answered: Boolean(row.answered),
      dueAt: row.due_at,
      overdue: row.due_at !== null && Date.parse(row.due_at) <= now.getTime(),
      count: 1,
    }));
    const working = await this.db
      .prepare(
        `SELECT count(*) AS n FROM volunteer_tasks t WHERE t.state='assigned' AND t.due_on>=?3 AND ${mine('t.committee_id')}`,
      )
      .bind(all, teams, lasVegasDay(now))
      .first<{ n: number }>();
    if (actor.staffAdmin) items.push(...(await this.forAdministrators(actor, now)));
    return {
      items,
      overdue: items.filter((item) => item.overdue).length,
      tasksInProgress: working?.n ?? 0,
    };
  }

  /** Gaps only an administrator can fill. */
  private async forAdministrators(actor: Actor, now: Date): Promise<Need[]> {
    const blank = {
      personId: null,
      teamId: null,
      teamName: null,
      subject: null,
      answered: false,
      dueAt: null,
      overdue: false,
      count: 1,
    };
    const [teams, listings, failed, alerts] = await Promise.all([
      teamsWithoutLead(this.db),
      new OpeningService(this.db).list(actor, now),
      failedNotices(this.db, actor),
      failedAlerts(this.db, actor),
    ]);
    return [
      ...(failed.length > 0
        ? [
            {
              ...blank,
              kind: 'failed_emails' as const,
              id: 'emails',
              name: '',
              count: failed.length,
            },
          ]
        : []),
      ...(alerts > 0
        ? [
            {
              ...blank,
              kind: 'failed_alerts' as const,
              id: 'alerts',
              name: '',
              count: alerts,
            },
          ]
        : []),
      ...teams.map((team) => ({
        ...blank,
        kind: 'choose_lead' as const,
        id: team.id,
        name: team.name,
      })),
      ...listings
        .filter((entry) => entry.status === 'open' && entry.needsOwner && !entry.committeeId)
        .map((entry) => ({
          ...blank,
          kind: 'listing_owner' as const,
          id: entry.id,
          name: entry.title,
          openingKind: entry.kind,
        })),
    ];
  }

  /** Members interested in a team who are not on it. Names and interest only, never contact details. */
  async interestedIn(
    actor: Actor,
    teamId: string,
  ): Promise<{ personId: string; name: string; since: string | null; applied: boolean }[]> {
    if (!actor.staffAdmin && !leadCommitteeIds(actor).includes(teamId)) return [];
    const { results } = await this.db
      .prepare(
        `SELECT p.id AS personId,coalesce(nullif(trim(coalesce(p.given_name,'')||' '||coalesce(p.family_name,'')),''),'') AS name,
           (SELECT since FROM membership_standing WHERE person_id=p.id) AS since,
           EXISTS(SELECT 1 FROM committee_applications a WHERE a.person_id=p.id AND a.committee_id=i.committee_id AND a.state='submitted') AS applied
         FROM member_team_interests i JOIN people p ON p.id=i.person_id WHERE i.committee_id=? AND p.deleted_at IS NULL AND p.membership_status='member'
           AND NOT EXISTS(SELECT 1 FROM committee_assignments a WHERE a.person_id=p.id AND a.committee_id=i.committee_id AND a.ended_at IS NULL)
         ORDER BY since DESC,p.id LIMIT 50`,
      )
      .bind(teamId)
      .all<{ personId: string; name: string; since: string | null; applied: number }>();
    return results.map((row) => ({ ...row, applied: Boolean(row.applied) }));
  }

  /** Members and newsletter subscribers are different numbers, so both are reported. */
  async totals(): Promise<{ members: number; subscribers: number }> {
    const row = await this.db
      .prepare(
        `SELECT (SELECT count(*) FROM people WHERE deleted_at IS NULL AND membership_status='member') AS members,
         (SELECT count(*) FROM people p WHERE p.deleted_at IS NULL AND (EXISTS(SELECT 1 FROM consent_records c WHERE c.person_id=p.id AND c.scope='newsletter' AND c.withdrawn_at IS NULL)
           OR EXISTS(SELECT 1 FROM membership_roll r WHERE r.person_id=p.id AND r.entitled=1 AND r.recognized_at IS NOT NULL))) AS subscribers`,
      )
      .bind()
      .first<{ members: number; subscribers: number }>();
    return { members: row?.members ?? 0, subscribers: row?.subscribers ?? 0 };
  }
}

function cursorParts(cursor: string): [string, string] {
  const at = cursor.lastIndexOf('~');
  const key = cursor.slice(0, at);
  const id = cursor.slice(at + 1);
  if (at < 1 || key.length > 60) throw new InvalidCursor();
  validatePersonCursor(id);
  return [key, id];
}
