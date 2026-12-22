// People, a lead and an applicant for tests about applying to a team, role or project.
import assert from 'node:assert/strict';
import { PersonService } from '../../src/person-service';
import { linkWorkspaceIdentity } from '../../src/workspace-link';
import { bootstrapStaffAdmin, loadActor } from '../../src/staff-roles';
import { CommitteeService } from '../../src/committees';
import { CommitteeApplicationService } from '../../src/committee-applications';
import { memoryDb } from './db';

export const now = new Date('2026-11-20T12:00:00.000Z');
export async function fixture() {
  const db = memoryDb();
  const people = new PersonService(db);
  const join = async (email: string, givenName: string) =>
    (
      await people.upsertFromSource({
        source: 'join_form',
        fields: { email, given_name: givenName },
        consent: {
          scope: 'newsletter',
          source: 'join_form',
          method: 'checkbox',
          wordingVersion: 'join-form-v1',
        },
      })
    ).person;
  const admin = await join('admin@example.org', 'Admin');
  const lead = await join('lead@example.org', 'Lead');
  const applicant = await join('applicant@example.org', 'Applicant');
  await linkWorkspaceIdentity(db, {
    workspace: {
      subject: 'admin-subject',
      email: 'admin@lasvegasfortransit.org',
      givenName: null,
      familyName: null,
    },
    personId: admin.id,
    method: 'self_linked',
    operationId: 'link-admin',
  });
  await bootstrapStaffAdmin(db, {
    presidentPersonId: admin.id,
    workspaceSubject: 'admin-subject',
    performedBy: 'maintainer-fixture',
    operationId: 'bootstrap',
  });
  // Committees start closed to member asks; an administrator opens Events and Media.
  await db
    .prepare(`UPDATE committees SET taking_applications=1 WHERE id IN ('events','media')`)
    .run();
  const committees = new CommitteeService(db);
  assert.equal(
    (
      await committees.assign({
        personId: lead.id,
        committeeId: 'events',
        role: 'lead',
        actorId: admin.id,
        operationId: 'lead-events',
      })
    ).kind,
    'ok',
  );
  const actor = async (id: string) => {
    const loaded = await loadActor(db, id);
    assert.ok(loaded);
    return loaded;
  };
  return {
    db,
    admin,
    lead,
    applicant,
    actor,
    service: new CommitteeApplicationService(db),
  };
}
export const role = {
  committeeId: 'events',
  roleSlug: 'events-coordinator',
  roleTitle: 'Events Coordinator',
};
export const input = {
  note: 'I run a book club.',
  availableHours: ['sat-9', 'mon-19', 'mon-18', 'mon-18', 'sat-10', 'mon-21'],
  ifNeededHours: ['mon-20', 'mon-21', 'sun-12'],
  availability: 'Not the first week of the month',
};
