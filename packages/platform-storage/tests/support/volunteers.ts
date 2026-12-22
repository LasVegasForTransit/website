import assert from 'node:assert/strict';
import { PersonService } from '../../src/person-service';
import { bootstrapStaffAdmin, loadActor } from '../../src/staff-roles';
import { CommitteeService } from '../../src/committees';
import { linkWorkspaceIdentity } from '../../src/workspace-link';
import { memoryDb } from './db';

export const NOW = new Date('2026-12-10T20:00:00.000Z');
export const later = (days: number) => new Date(NOW.getTime() + days * 86_400_000);

/** An administrator, an Events lead, and a way to add members who joined at a given time. */
export async function volunteers() {
  const db = memoryDb();
  db.raw
    .prepare('UPDATE membership_rules SET effective_at=? WHERE version=3')
    .run(later(-30).toISOString());
  db.raw
    .prepare("UPDATE committees SET taking_applications=1 WHERE id IN ('events','media')")
    .run();
  const people = new PersonService(db);
  let phone = 0;
  const member = async (name: string, joined = NOW, interests: string[] = []) => {
    phone += 1;
    const { person } = await people.upsertFromSource({
      source: 'join_form',
      fields: {
        given_name: name,
        email: `${name.toLowerCase()}@example.org`,
        phone: `+1702555010${phone}`,
      },
      consent: {
        scope: 'newsletter',
        source: 'join_form',
        method: 'checkbox',
        wordingVersion: 'join-form-v1',
        givenAt: joined.toISOString(),
      },
    });
    await people.recordEngagement(person.id, {
      type: 'joined',
      occurredAt: joined.toISOString(),
      source: 'join_form',
      details: { interests },
    });
    return person.id;
  };
  const admin = await member('Admin', later(-200));
  const lead = await member('Lead', later(-200));
  await linkWorkspaceIdentity(db, {
    workspace: {
      subject: 'google-admin',
      email: 'admin@lasvegasfortransit.org',
      givenName: null,
      familyName: null,
    },
    personId: admin,
    method: 'self_linked',
    operationId: 'link',
  });
  await bootstrapStaffAdmin(db, {
    presidentPersonId: admin,
    workspaceSubject: 'google-admin',
    performedBy: 'fixture',
    operationId: 'bootstrap',
  });
  const committees = new CommitteeService(db);
  const assigned = await committees.assign({
    personId: lead,
    committeeId: 'events',
    role: 'lead',
    actorId: admin,
    operationId: 'lead',
  });
  assert.equal(assigned.kind, 'ok');
  const actor = async (id: string) => {
    const found = await loadActor(db, id);
    assert.ok(found);
    return found;
  };
  db.raw.exec('DELETE FROM member_notices');
  /** Who has been written to about what, in order. */
  const notices = () =>
    (
      db.raw
        .prepare(
          'SELECT n.kind,p.given_name FROM member_notices n JOIN people p ON p.id=n.person_id ORDER BY n.rowid',
        )
        .all() as { kind: string; given_name: string }[]
    ).map((row) => `${row.kind} to ${row.given_name}`);
  return {
    db,
    people,
    member,
    committees,
    admin,
    lead,
    adminActor: await actor(admin),
    leadActor: await actor(lead),
    notices,
  };
}
export const blank = { note: '', availability: '' };
