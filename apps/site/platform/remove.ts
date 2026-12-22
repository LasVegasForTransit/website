// The unsubscribe link in our emails. Unsubscribing only turns off the newsletter. The same page
// also lets someone who never joined remove their details.

import { nowIso } from '@lasvegasfortransit/platform-core/ids';
import { verifyToken } from '@lasvegasfortransit/platform-core/signing';
import type { PlatformEnv } from './join';
import { leaveLvbt } from '@lasvegasfortransit/platform-storage/departures';
import { PersonService } from '@lasvegasfortransit/platform-storage/person-service';

export type RemovalCheck = { kind: 'valid'; personId: string; email: string } | { kind: 'invalid' };

export async function checkRemovalToken(env: PlatformEnv, token: string): Promise<RemovalCheck> {
  const payload = await verifyToken(env.LVBT_LINK_SIGNING_SECRET, token, 'remove_email');
  if (!payload) return { kind: 'invalid' };
  const person = await new PersonService(env.PLATFORM_DB).getExactPerson(payload.subject);
  if (!person?.email) return { kind: 'invalid' };
  return { kind: 'valid', personId: payload.subject, email: person.email };
}

/** Turn off the newsletter. Used by the button and by one-click unsubscribe in mail apps. */
export async function unsubscribe(
  env: PlatformEnv,
  token: string,
): Promise<'unsubscribed' | 'invalid' | 'unavailable'> {
  const check = await checkRemovalToken(env, token);
  if (check.kind === 'invalid') return (await wasErased(env, token)) ? 'unsubscribed' : 'invalid';
  const person = await new PersonService(env.PLATFORM_DB).withdrawConsent(check.personId, {
    scope: 'newsletter',
    source: 'removal_link',
    withdrawnAt: nowIso(),
  });
  return person ? 'unsubscribed' : 'invalid';
}

/** Mail apps can repeat a request, so a link for someone already deleted still answers yes. */
async function wasErased(env: PlatformEnv, token: string): Promise<boolean> {
  const payload = await verifyToken(env.LVBT_LINK_SIGNING_SECRET, token, 'remove_email');
  if (!payload) return false;
  const erased = await env.PLATFORM_DB.prepare(
    'SELECT 1 FROM person_keys WHERE id=? AND erased_at IS NOT NULL',
  )
    .bind(payload.subject)
    .first();
  return erased !== null;
}

/**
 * "This wasn't me": end the membership, then delete the record when joining was all there was.
 * Someone with teams or events on record stays on file as a person who left.
 */
export async function removeEmail(
  env: PlatformEnv,
  token: string,
): Promise<'removed' | 'invalid' | 'unavailable'> {
  const check = await checkRemovalToken(env, token);
  if (check.kind === 'invalid') return (await wasErased(env, token)) ? 'removed' : 'invalid';
  const people = new PersonService(env.PLATFORM_DB);
  const left = await leaveLvbt(env.PLATFORM_DB, check.personId);
  if (left === 'only_administrator') return 'unavailable';
  if (!(await people.getExactPerson(check.personId))) return 'invalid';

  if (!(await people.hasOtherHistory(check.personId))) {
    await people.deletePerson(check.personId, { requireActiveSubject: true });
    const erased = await env.PLATFORM_DB.prepare(
      'SELECT 1 FROM person_keys WHERE id=? AND erased_at IS NOT NULL',
    )
      .bind(check.personId)
      .first();
    if (!erased) return 'invalid';
  }
  return 'removed';
}
