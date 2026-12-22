import assert from 'node:assert/strict';
import type { Db } from '../../src/db';

/** End someone's membership the way a member does. Turning off the newsletter does not. */
export async function endMembership(db: Db, personId: string, at = new Date()): Promise<void> {
  const stamp = at.toISOString();
  await db
    .prepare(
      `INSERT INTO membership_departures(id,person_id,left_at,source,created_at) VALUES(lower(hex(randomblob(8))),?,?,'account',?)`,
    )
    .bind(personId, stamp, stamp)
    .run();
  await db
    .prepare(
      `UPDATE consent_records SET withdrawn_at=?,withdrawn_source='account',updated_at=? WHERE person_id=? AND withdrawn_at IS NULL`,
    )
    .bind(stamp, stamp, personId)
    .run();
  const row = await db
    .prepare('SELECT membership_status FROM people WHERE id=?')
    .bind(personId)
    .first<{ membership_status: string }>();
  assert.equal(row?.membership_status, 'former_member');
}
