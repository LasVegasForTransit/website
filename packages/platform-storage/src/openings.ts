// The roles and projects LVBT needs help with. They share one table so that applications and
// dates work the same way. Every page shows one kind at a time. See person-service.md, "Open work".
import { ulid } from '@lasvegasfortransit/platform-core/ids';
import { isDay, lasVegasDay } from '@lasvegasfortransit/platform-core/las-vegas-day';
import { leadCommitteeIds } from '@lasvegasfortransit/platform-core/permissions';
import type { Actor } from '@lasvegasfortransit/platform-core/staff-types';
import { isWorkType, type WorkType } from '@lasvegasfortransit/platform-core/work-types';
import type { Db, SqlValue } from './db';

export const OPENING_KINDS = ['role', 'project'] as const;
export type OpeningKind = (typeof OPENING_KINDS)[number];
export type OpeningStatus = 'draft' | 'open' | 'closed';
export const OPENING_LIMITS = {
  title: 200,
  summary: 500,
  body: 12_000,
  timeEstimate: 100,
} as const;

export interface Opening {
  id: string;
  slug: string;
  kind: OpeningKind;
  title: string;
  summary: string;
  body: string;
  committeeId: string | null;
  committeeName: string | null;
  timeEstimate: string;
  /** The kind of work, for a project. */
  workType: WorkType | null;
  /** Closed also covers an open listing whose last day has passed. */
  status: OpeningStatus;
  closesOn: string | null;
  publishedAt: string | null;
}
export interface StaffOpening extends Opening {
  ownerId: string | null;
  ownerName: string | null;
  /** Leads of its team, who answer when nobody is named. */
  leadNames: string[];
  /** Nobody answers for it: no owner who can, and no lead on its team. */
  needsOwner: boolean;
  waitingApplications: number;
  revision: number;
}
interface OpeningRow {
  id: string;
  slug: string;
  kind: OpeningKind;
  title: string;
  summary: string;
  body: string;
  committee_id: string | null;
  committee_name: string | null;
  time_estimate: string;
  work_type: WorkType | null;
  status: OpeningStatus;
  closes_on: string | null;
  published_at: string | null;
  owner_id: string | null;
  owner_name: string | null;
  lead_names: string;
  waiting: number;
  revision: number;
}

/** For the person aliased `owner`: still an administrator or a lead of the listing's team. */
const OWNER_ANSWERS = `owner.deleted_at IS NULL AND owner.membership_status='member' AND (EXISTS(SELECT 1 FROM staff_administrators WHERE person_id=owner.id)
  OR EXISTS(SELECT 1 FROM committee_assignments l WHERE l.person_id=owner.id AND l.committee_id=o.committee_id AND l.role='lead' AND l.ended_at IS NULL))`;
const SELECT = `SELECT o.*,c.name AS committee_name,
  (SELECT trim(coalesce(owner.given_name,'')||' '||coalesce(owner.family_name,'')) FROM people owner WHERE owner.id=o.owner_id AND ${OWNER_ANSWERS}) AS owner_name,
  (SELECT json_group_array(name) FROM (SELECT trim(coalesce(p.given_name,'')||' '||coalesce(p.family_name,'')) AS name FROM committee_assignments l
    JOIN people p ON p.id=l.person_id AND p.deleted_at IS NULL AND p.membership_status='member'
    WHERE l.committee_id=o.committee_id AND l.role='lead' AND l.ended_at IS NULL ORDER BY name)) AS lead_names,
  (SELECT count(*) FROM committee_applications a WHERE a.role_slug=o.slug AND a.state='submitted') AS waiting
  FROM openings o LEFT JOIN committees c ON c.id=o.committee_id`;

function opening(row: OpeningRow, today: string): Opening {
  const read: Opening = {
    id: row.id,
    slug: row.slug,
    kind: row.kind,
    title: row.title,
    summary: row.summary,
    body: row.body,
    committeeId: row.committee_id,
    committeeName: row.committee_name,
    timeEstimate: row.time_estimate,
    workType: row.work_type,
    status: row.status,
    closesOn: row.closes_on,
    publishedAt: row.published_at,
  };
  return openingOn(read, today);
}
function staffOpening(row: OpeningRow, today: string): StaffOpening {
  const leadNames = JSON.parse(row.lead_names) as string[];
  return {
    ...opening(row, today),
    ownerId: row.owner_id,
    ownerName: row.owner_name,
    leadNames,
    needsOwner: row.owner_name === null && leadNames.length === 0,
    waitingApplications: row.waiting,
    revision: row.revision,
  };
}

/** A listing read earlier, as it stands on this day: its last day may have passed since. */
export function openingOn(opening: Opening, today: string): Opening {
  const past = opening.closesOn !== null && opening.closesOn < today;
  return past && opening.status === 'open' ? { ...opening, status: 'closed' } : opening;
}

/** What the website lists: open and not past its last day. */
export async function publicOpenings(db: Db, now = new Date()): Promise<Opening[]> {
  const today = lasVegasDay(now);
  const { results } = await db
    .prepare(
      `${SELECT} WHERE o.status='open' AND (o.closes_on IS NULL OR o.closes_on>=?) ORDER BY o.position,o.published_at DESC,o.id LIMIT 200`,
    )
    .bind(today)
    .all<OpeningRow>();
  return results.map((row) => opening(row, today));
}
/** One listing by its web address, open or closed. Drafts do not exist to the public. */
export async function publicOpening(
  db: Db,
  slug: string,
  now = new Date(),
): Promise<Opening | null> {
  if (!/^[a-z0-9-]{1,100}$/.test(slug)) return null;
  const today = lasVegasDay(now);
  const row = await db
    .prepare(`${SELECT} WHERE o.slug=? AND o.status<>'draft'`)
    .bind(slug)
    .first<OpeningRow>();
  return row ? opening(row, today) : null;
}

export interface OpeningInput {
  /** Missing for a new listing. */
  id?: string;
  revision?: number;
  kind: string;
  title: string;
  summary: string;
  body: string;
  committeeId: string;
  ownerId: string;
  timeEstimate: string;
  /** Empty when none is chosen. */
  workType: string;
  closesOn: string;
  /** Save it on the website, or keep it as a draft. */
  publish: boolean;
}
export type OpeningField =
  | 'kind'
  | 'title'
  | 'summary'
  | 'body'
  | 'committeeId'
  | 'ownerId'
  | 'timeEstimate'
  | 'workType'
  | 'closesOn';
export type SaveOutcome =
  | { kind: 'ok'; id: string; slug: string }
  | { kind: 'invalid'; fields: OpeningField[] }
  | { kind: 'forbidden' | 'conflict' | 'not_found' };

const TEXT_FIELDS = ['title', 'summary', 'body', 'timeEstimate'] as const;

/** What a listing needs before it goes on the website. */
function publishProblems(input: OpeningInput, today: string): OpeningField[] {
  const project = input.kind !== 'role';
  const missing: [OpeningField, boolean][] = [
    ['summary', !input.summary.trim()],
    ['timeEstimate', !input.timeEstimate.trim()],
    ['workType', project && !input.workType],
    // Someone has to answer the person who offers to help.
    ['committeeId', !input.committeeId && !input.ownerId],
    ['closesOn', input.closesOn ? input.closesOn < today : project],
  ];
  return missing.filter(([, problem]) => problem).map(([field]) => field);
}

/** What stops this listing being saved, or published. */
export function openingProblems(input: OpeningInput, today: string): OpeningField[] {
  const problems = new Set<OpeningField>();
  if (!OPENING_KINDS.includes(input.kind as OpeningKind)) problems.add('kind');
  for (const field of TEXT_FIELDS)
    if (input[field].trim().length > OPENING_LIMITS[field]) problems.add(field);
  if (!input.title.trim()) problems.add('title');
  if (input.workType && !isWorkType(input.workType)) problems.add('workType');
  if (input.closesOn && !isDay(input.closesOn)) problems.add('closesOn');
  if (input.publish) for (const field of publishProblems(input, today)) problems.add(field);
  return [...problems];
}

function slugFrom(title: string): string {
  return (
    title
      .normalize('NFKD')
      .replaceAll(/[\u0300-\u036F]/g, '')
      .toLowerCase()
      .replaceAll(/[^a-z0-9]+/g, '-')
      .replaceAll(/^-+|-+$/g, '')
      .slice(0, 80)
      .replace(/-+$/, '') || 'listing'
  );
}
/** Addresses under /join/ that are pages of their own. */
const RESERVED = new Set([
  'member',
  'remove',
  'print',
  'welcome',
  'roles',
  'projects',
  'opening',
  'listing',
]);

function scope(actor: Actor): { sql: string; values: SqlValue[] } {
  if (actor.membershipStatus !== 'member') return { sql: '0', values: [] };
  if (actor.staffAdmin) return { sql: '1', values: [] };
  return {
    sql: 'o.committee_id IN (SELECT value FROM json_each(?))',
    values: [JSON.stringify(leadCommitteeIds(actor))],
  };
}
/** Checked again from current records when something is saved. Bind the editor, then the team. */
const MAY_EDIT = `EXISTS(SELECT 1 FROM people s WHERE s.id=? AND s.deleted_at IS NULL AND s.membership_status='member' AND
  (EXISTS(SELECT 1 FROM staff_administrators WHERE person_id=s.id) OR
   EXISTS(SELECT 1 FROM committee_assignments l WHERE l.person_id=s.id AND l.committee_id=? AND l.role='lead' AND l.ended_at IS NULL)))`;
const MAY_EDIT_ROW = MAY_EDIT.replace('l.committee_id=?', 'l.committee_id=openings.committee_id');

/** The columns a form sets, from `kind` to `closes_on`. */
function savedValues(input: OpeningInput): SqlValue[] {
  const status: OpeningStatus = input.publish ? 'open' : 'draft';
  return [
    input.kind,
    input.title.trim(),
    input.summary.trim(),
    input.body.trim(),
    input.committeeId || null,
    input.ownerId || null,
    input.timeEstimate.trim(),
    input.workType || null,
    status,
    input.closesOn || null,
  ];
}

export class OpeningService {
  constructor(private readonly db: Db) {}

  /** The staff list: every listing for administrators, their teams' for leads. */
  async list(actor: Actor, now = new Date()): Promise<StaffOpening[]> {
    const today = lasVegasDay(now);
    const allowed = scope(actor);
    const { results } = await this.db
      .prepare(
        `${SELECT} WHERE ${allowed.sql} ORDER BY o.position,o.published_at DESC,o.created_at DESC,o.id LIMIT 300`,
      )
      .bind(...allowed.values)
      .all<OpeningRow>();
    return results.map((row) => staffOpening(row, today));
  }

  async entry(actor: Actor, id: string, now = new Date()): Promise<StaffOpening | null> {
    const today = lasVegasDay(now);
    const allowed = scope(actor);
    const row = await this.db
      .prepare(`${SELECT} WHERE o.id=? AND ${allowed.sql}`)
      .bind(id, ...allowed.values)
      .first<OpeningRow>();
    return row ? staffOpening(row, today) : null;
  }

  /** People who can answer for a listing: administrators, and leads of any team. */
  async owners(): Promise<{ personId: string; name: string; teams: string | null }[]> {
    const { results } = await this.db
      .prepare(
        `SELECT p.id AS personId,coalesce(nullif(trim(coalesce(p.given_name,'')||' '||coalesce(p.family_name,'')),''),p.email,'') AS name,
         (SELECT group_concat(c.name,', ') FROM committee_assignments a JOIN committees c ON c.id=a.committee_id WHERE a.person_id=p.id AND a.role='lead' AND a.ended_at IS NULL) AS teams
         FROM people p WHERE p.deleted_at IS NULL AND p.membership_status='member' AND (EXISTS(SELECT 1 FROM staff_administrators WHERE person_id=p.id)
           OR EXISTS(SELECT 1 FROM committee_assignments a WHERE a.person_id=p.id AND a.role='lead' AND a.ended_at IS NULL)) ORDER BY name,p.id LIMIT 200`,
      )
      .bind()
      .all<{ personId: string; name: string; teams: string | null }>();
    return results;
  }

  private async ownerProblem(input: OpeningInput): Promise<boolean> {
    if (!input.ownerId) return false;
    const ok = await this.db
      .prepare(
        `SELECT 1 AS ok FROM (SELECT ? AS committee_id) o JOIN people owner ON owner.id=? WHERE ${OWNER_ANSWERS}`,
      )
      .bind(input.committeeId || null, input.ownerId)
      .first<{ ok: number }>();
    return !ok;
  }

  private async freeSlug(title: string): Promise<string> {
    const base = slugFrom(title);
    const { results } = await this.db
      // D1 refuses GLOB patterns over 50 bytes, and titles are often longer.
      .prepare(`SELECT slug FROM openings WHERE slug=? OR substr(slug,1,length(?)+1)=? || '-'`)
      .bind(base, base, base)
      .all<{ slug: string }>();
    const taken = new Set(results.map((row) => row.slug));
    if (!taken.has(base) && !RESERVED.has(base)) return base;
    let count = 2;
    while (taken.has(`${base}-${count}`)) count += 1;
    return `${base}-${count}`;
  }

  private async problems(input: OpeningInput, today: string): Promise<OpeningField[]> {
    const problems = new Set(openingProblems(input, today));
    if (await this.ownerProblem(input)) problems.add('ownerId');
    const team = input.committeeId
      ? await this.db
          .prepare('SELECT 1 AS ok FROM committees WHERE id=?')
          .bind(input.committeeId)
          .first()
      : true;
    if (!team) problems.add('committeeId');
    return [...problems];
  }

  async save(actor: Actor, input: OpeningInput, now = new Date()): Promise<SaveOutcome> {
    const fields = await this.problems(input, lasVegasDay(now));
    if (fields.length > 0) return { kind: 'invalid', fields };
    if (!input.id) return await this.add(actor, input, now);
    const current = await this.entry(actor, input.id, now);
    if (!current) return { kind: 'not_found' };
    // The kind stays: people may already have applied for it.
    if (current.kind !== input.kind) return { kind: 'invalid', fields: ['kind'] };
    const stamp = now.toISOString();
    const saved = await this.db
      .prepare(
        `UPDATE openings SET kind=?,title=?,summary=?,body=?,committee_id=?,owner_id=?,time_estimate=?,work_type=?,status=?,closes_on=?,
         published_at=CASE WHEN ? THEN coalesce(published_at,?) ELSE published_at END,closed_at=NULL,updated_at=?,revision=revision+1
         WHERE id=? AND revision=? AND ${MAY_EDIT_ROW} AND ${MAY_EDIT}`,
      )
      .bind(
        ...savedValues(input),
        input.publish ? 1 : 0,
        stamp,
        stamp,
        input.id,
        input.revision ?? current.revision,
        actor.personId,
        actor.personId,
        input.committeeId || null,
      )
      .run();
    return saved.meta.changes > 0
      ? { kind: 'ok', id: input.id, slug: current.slug }
      : { kind: 'conflict' };
  }

  private async add(actor: Actor, input: OpeningInput, now: Date): Promise<SaveOutcome> {
    const id = ulid();
    const stamp = now.toISOString();
    const slug = await this.freeSlug(input.title);
    const saved = await this.db
      .prepare(
        `INSERT INTO openings(id,slug,kind,title,summary,body,committee_id,owner_id,time_estimate,work_type,status,closes_on,published_at,created_by,created_at,updated_at)
         SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,? WHERE ${MAY_EDIT} ON CONFLICT(slug) DO NOTHING`,
      )
      .bind(
        id,
        slug,
        ...savedValues(input),
        input.publish ? stamp : null,
        actor.personId,
        stamp,
        stamp,
        actor.personId,
        input.committeeId || null,
      )
      .run();
    return saved.meta.changes > 0 ? { kind: 'ok', id, slug } : { kind: 'forbidden' };
  }

  /** Take it off the website. People who already applied still get an answer. */
  async close(actor: Actor, id: string, now = new Date()): Promise<boolean> {
    const stamp = now.toISOString();
    const closed = await this.db
      .prepare(
        `UPDATE openings SET status='closed',closed_at=?,updated_at=?,revision=revision+1 WHERE id=? AND status<>'closed' AND ${MAY_EDIT_ROW}`,
      )
      .bind(stamp, stamp, id, actor.personId)
      .run();
    return closed.meta.changes > 0;
  }
}
