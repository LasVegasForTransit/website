import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizePhone, readJoinForm, validateJoin } from '../src/join-form';
import { membershipStatus, MEMBERSHIP_RULES_V2 } from '../src/membership';
import { mayReplaceRegion, regionForPlaces, REGIONS } from '../src/regions';
import { signToken, verifyToken } from '../src/signing';
import { ulid } from '../src/ids';
import { createTranslator, formatDate, formatTime, t } from '../src/messages/index';

void test('a signed token verifies only for its purpose and until it expires', async () => {
  const token = await signToken('secret', {
    purpose: 'remove_email',
    subject: 'person-1',
    expiresAt: Date.now() + 60_000,
  });
  assert.equal((await verifyToken('secret', token, 'remove_email'))?.subject, 'person-1');
  assert.equal(await verifyToken('secret', token, 'join_step'), null);
  assert.equal(await verifyToken('other-secret', token, 'remove_email'), null);
  assert.equal(await verifyToken('secret', token, 'remove_email', Date.now() + 120_000), null);
  const [body, signature] = token.split('.');
  assert.equal(await verifyToken('secret', `${body}x.${signature}`, 'remove_email'), null);
});

void test('ULIDs are 26 characters and sort by creation time', () => {
  const earlier = ulid(1_700_000_000_000);
  const later = ulid(1_800_000_000_000);
  assert.equal(earlier.length, 26);
  assert.ok(earlier < later);
});

void test('places map to LVBT regions, and Las Vegas city is left to the member', () => {
  assert.equal(regionForPlaces('320030041011000', ['Sunrise Manor CDP']), 'east_las_vegas');
  assert.equal(regionForPlaces('320030041011000', ['Summerlin South CDP']), 'summerlin');
  assert.equal(regionForPlaces('320030041011000', ['Henderson city']), 'henderson_boulder_city');
  assert.equal(regionForPlaces('320030041011000', ['Las Vegas city']), null);
  assert.equal(regionForPlaces('320030041011000', ['Laughlin CDP']), 'outside_valley');
  assert.equal(regionForPlaces('060370001001000', []), null);
  assert.equal(REGIONS.length, 10);
});

void test('region sources rank staff, address, member choice, then ZIP code', () => {
  assert.equal(mayReplaceRegion(null, 'zip'), true);
  assert.equal(mayReplaceRegion('member_choice', 'zip'), false);
  assert.equal(mayReplaceRegion('zip', 'member_choice'), true);
  assert.equal(mayReplaceRegion('member_choice', 'address'), true);
  assert.equal(mayReplaceRegion('staff', 'address'), true);
  assert.equal(mayReplaceRegion('staff', 'zip'), false);
});

void test('membership status follows the newsletter consent', () => {
  assert.equal(membershipStatus([]), 'not_member');
  assert.equal(membershipStatus([{ scope: 'newsletter', withdrawnAt: null }]), 'member');
  assert.equal(
    membershipStatus([{ scope: 'newsletter', withdrawnAt: '2026-01-01' }], MEMBERSHIP_RULES_V2),
    'former_member',
  );
  const unsubscribed = [
    { scope: 'newsletter' as const, givenAt: '2026-01-01', withdrawnAt: '2026-02-01' },
  ];
  assert.equal(membershipStatus(unsubscribed), 'member', 'turning off the newsletter');
  assert.equal(
    membershipStatus(unsubscribed, undefined, undefined, '2026-03-01'),
    'former_member',
    'leaving LVBT',
  );
  assert.equal(membershipStatus([{ scope: 'event_reminders', withdrawnAt: null }]), 'not_member');
});

void test('the join form reads and checks its fields', () => {
  const data = new FormData();
  data.append('email', ' Ana@Example.org ');
  data.append('given_name', ' Ana ');
  data.append('interests', 'events');
  data.append('interests', 'not-a-real-interest');
  data.append('consent', 'yes');
  data.append('phone', '(702) 555-0123');
  const input = readJoinForm(data);
  assert.equal(input.email, 'ana@example.org');
  assert.equal(input.givenName, 'Ana');
  assert.deepEqual(input.interests, ['events']);
  assert.equal(input.origin, 'join_form');
  assert.deepEqual(validateJoin(input), {});
  assert.equal(normalizePhone('(702) 555-0123'), '+17025550123');
  assert.equal(normalizePhone('555-0123'), null);
});

void test('the member join form requires a first name, while the newsletter box does not', () => {
  const data = new FormData();
  data.set('email', 'ana@example.org');
  data.set('consent', 'yes');
  data.set('given_name', '   ');
  assert.deepEqual(validateJoin(readJoinForm(data)), { given_name: 'required' });
  data.set('origin', 'newsletter_box');
  assert.deepEqual(validateJoin(readJoinForm(data)), {});
});

void test('messages fill values, choose plurals and pseudo-localize', () => {
  assert.equal(t('welcome.headingNamed', { name: 'Ana' }), 'Welcome to LVBT, Ana!');
  const catalog = { tries: { one: '{count} try left', other: '{count} tries left' } };
  const english = createTranslator(catalog);
  assert.equal(english('tries', { count: 1 }), '1 try left');
  assert.equal(english('tries', { count: 4 }), '4 tries left');
  const pseudo = createTranslator(catalog, 'en-XA')('tries', { count: 2 });
  assert.ok(pseudo.startsWith('['));
  assert.ok(pseudo.length > '2 tries left'.length * 1.3);
  assert.throws(() => english('missing.key'), /Missing message: missing.key/);
});

void test('dates and times read in Pacific Time across a daylight saving change', () => {
  assert.equal(formatDate(new Date('2026-10-03T19:00:00Z')), 'Sat, Oct 3');
  assert.equal(formatTime(new Date('2026-10-03T01:30:00Z')), '6:30 pm');
  assert.equal(formatTime(new Date('2026-11-07T02:30:00Z')), '6:30 pm');
});
