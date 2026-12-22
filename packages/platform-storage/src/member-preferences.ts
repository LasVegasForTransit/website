// What a member told us they want to help with: teams, free hours and a schedule note. Every
// save adds a row and the newest counts, so merging duplicate records keeps the latest choice.
import { ulid } from '@lasvegasfortransit/platform-core/ids';
import { AVAILABLE_SLOTS, isHourSlot } from './availability-hours';
import type { Db, SqlValue, Statement } from './db';

export interface MemberPreferences {
  teamIds: string[];
  availableHours: string[];
  ifNeededHours: string[];
  availability: string;
}
export interface MemberInterests extends MemberPreferences {
  /** Names of the teams, in order. */
  teams: { id: string; name: string }[];
  /** False when the teams come from the boxes they ticked when they joined. */
  chosen: boolean;
}
const NOTE_LIMIT = 500;

/** Free hours in week order. An hour marked both ways counts as free. */
export function hourLists(free: readonly string[], ifNeeded: readonly string[]) {
  return {
    available: AVAILABLE_SLOTS.filter((slot) => free.includes(slot)).join(' '),
    ifNeeded: AVAILABLE_SLOTS.filter(
      (slot) => ifNeeded.includes(slot) && !free.includes(slot),
    ).join(' '),
  };
}

export async function memberInterests(db: Db, personId: string): Promise<MemberInterests> {
  const teams = await db
    .prepare(
      `SELECT c.id,c.name FROM member_team_interests i JOIN committees c ON c.id=i.committee_id WHERE i.person_id=? ORDER BY c.name`,
    )
    .bind(personId)
    .all<{ id: string; name: string }>();
  const latest = await db
    .prepare(
      `SELECT available_hours,if_needed_hours,availability FROM member_preferences WHERE person_id=? ORDER BY saved_at DESC,id DESC LIMIT 1`,
    )
    .bind(personId)
    .first<{ available_hours: string; if_needed_hours: string; availability: string }>();
  return {
    teams: teams.results,
    teamIds: teams.results.map((team) => team.id),
    chosen: latest !== null,
    availableHours: latest?.available_hours.split(' ').filter(isHourSlot) ?? [],
    ifNeededHours: latest?.if_needed_hours.split(' ').filter(isHourSlot) ?? [],
    availability: latest?.availability ?? '',
  };
}

/** Save, on its own or in another change's batch. Unknown teams and hours are left out. */
export function savePreferences(
  db: Db,
  personId: string,
  input: MemberPreferences,
  stamp: string,
  when: { sql: string; values: SqlValue[] } = { sql: '1', values: [] },
): Statement {
  const hours = hourLists(input.availableHours, input.ifNeededHours);
  return db
    .prepare(
      `INSERT INTO member_preferences(id,person_id,team_ids,available_hours,if_needed_hours,availability,saved_at)
       SELECT ?,p.id,(SELECT json_group_array(id) FROM (SELECT id FROM committees WHERE id IN (SELECT value FROM json_each(?)) ORDER BY id)),?,?,?,?
       FROM people p WHERE p.id=? AND p.deleted_at IS NULL AND ${when.sql}`,
    )
    .bind(
      ulid(),
      JSON.stringify(input.teamIds.slice(0, 50)),
      hours.available,
      hours.ifNeeded,
      input.availability.trim().slice(0, NOTE_LIMIT),
      stamp,
      personId,
      ...when.values,
    );
}
export async function updatePreferences(
  db: Db,
  personId: string,
  input: MemberPreferences,
  now = new Date(),
): Promise<void> {
  await savePreferences(db, personId, input, now.toISOString()).run();
}

/** Teams a member can choose as an interest, by name. */
export async function interestTeams(
  db: Db,
): Promise<{ id: string; name: string; description: string }[]> {
  const { results } = await db
    .prepare(
      `SELECT id,name,description FROM committees WHERE accepting_members=1 AND id<>'board' ORDER BY name`,
    )
    .bind()
    .all<{ id: string; name: string; description: string }>();
  return results;
}
