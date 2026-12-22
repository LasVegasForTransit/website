import type { Page } from '@lasvegasfortransit/platform-core/staff-types';
import type { WelcomeQueueRow } from '@lasvegasfortransit/platform-core/welcome';
import type { Db, SqlValue } from './db';
import { InvalidCursor, validatePersonCursor } from './staff-history';
import { MEMBER_SINCE } from './membership-policy';
import { TEAM_INTERESTS, UNWELCOMED, WELCOME_FROM, WELCOME_SCOPE } from './welcome-scope';
export const DAY = 86_400_000;
function decode(cursor: string): [string, string] {
  try {
    if (cursor.length > 300 || !/^[\w-]+$/.test(cursor)) throw new InvalidCursor();
    const parsed: unknown = JSON.parse(atob(cursor.replaceAll('-', '+').replaceAll('_', '/')));
    if (
      !Array.isArray(parsed) ||
      parsed.length !== 2 ||
      typeof parsed[0] !== 'string' ||
      typeof parsed[1] !== 'string' ||
      !Number.isFinite(Date.parse(parsed[0]))
    )
      throw new InvalidCursor();
    validatePersonCursor(parsed[1]);
    return [parsed[0], parsed[1]];
  } catch {
    throw new InvalidCursor();
  }
}
interface QueueRow extends Omit<WelcomeQueueRow, 'overdue' | 'interests' | 'waitingDays'> {
  overdue: number;
  interests: string;
}
export async function welcomeQueue(
  db: Db,
  actorId: string,
  input: { now: Date; cursor?: string; limit?: number; personId?: string },
): Promise<Page<WelcomeQueueRow>> {
  const { now } = input;
  const limit = Math.max(1, Math.min(100, Math.floor(input.limit ?? 25)));
  if (!Number.isFinite(now.getTime()) || !Number.isFinite(limit)) throw new InvalidCursor();
  const where = [`julianday(joinedAt)>=${WELCOME_FROM}`, 'julianday(joinedAt)<=julianday(?)'];
  const values: SqlValue[] = [
    new Date(now.getTime() - 7 * DAY).toISOString(),
    now.toISOString(),
    actorId,
    now.toISOString(),
  ];
  if (input.personId) {
    where.splice(
      0,
      where.length,
      `((julianday(joinedAt)>=${WELCOME_FROM} AND julianday(joinedAt)<=julianday(?)) OR (claimedBy=? AND claimExpiresAt>?) OR joinedAt IS NULL)`,
      'personId=?',
    );
    values.push(actorId, now.toISOString(), input.personId);
  }
  if (input.cursor) {
    const [date, id] = decode(input.cursor);
    where.push('(joinedAt>? OR (joinedAt=? AND personId>?))');
    values.push(date, date, id);
  }
  const { results } = await db
    .prepare(
      `WITH queue AS (
    SELECT p.id AS personId,p.given_name AS givenName,p.family_name AS familyName,${MEMBER_SINCE} AS joinedAt,
    coalesce((SELECT source FROM consent_records WHERE person_id=p.id AND scope='newsletter' AND withdrawn_at IS NULL ORDER BY given_at,id LIMIT 1),(SELECT 'beehiiv' FROM membership_roll WHERE person_id=p.id AND entitled=1 LIMIT 1)) AS source,
    ${TEAM_INTERESTS} AS interests,
    c.actor_id AS claimedBy,NULLIF(trim(coalesce(claimant.given_name,'') || ' ' || coalesce(claimant.family_name,'')),'') AS claimedByName,c.expires_at AS claimExpiresAt,
    julianday(${MEMBER_SINCE})<julianday(?) AS overdue FROM people p
    LEFT JOIN welcome_claims c ON c.person_id=p.id AND c.expires_at>?
    LEFT JOIN people claimant ON claimant.id=c.actor_id AND claimant.deleted_at IS NULL
    WHERE p.deleted_at IS NULL AND p.membership_status='member' AND ${WELCOME_SCOPE} AND ${UNWELCOMED})
    SELECT * FROM queue WHERE ${where.join(' AND ')} ORDER BY joinedAt,personId LIMIT ?`,
    )
    .bind(...values, limit + 1)
    .all<QueueRow>();
  const items = results.slice(0, limit).map((row) => {
    return {
      ...row,
      overdue: Boolean(row.overdue),
      waitingDays:
        row.joinedAt === null
          ? null
          : Math.max(0, Math.floor((now.getTime() - Date.parse(row.joinedAt)) / DAY)),
      interests: JSON.parse(row.interests) as string[],
    };
  });
  const last = items.at(-1);
  return {
    items,
    nextCursor:
      results.length > limit && last
        ? btoa(JSON.stringify([last.joinedAt, last.personId]))
            .replaceAll('+', '-')
            .replaceAll('/', '_')
            .replace(/=+$/, '')
        : null,
  };
}
