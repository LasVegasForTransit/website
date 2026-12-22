import assert from 'node:assert/strict';
import test from 'node:test';
import type { Opening, OpeningKind } from '@lasvegasfortransit/platform-storage/openings';
import { openingCount, openingFactList, openingList } from '../platform/open-work-page';
import { listPath } from '../src/lib/volunteer-lists';

const opening = (kind: OpeningKind, title: string, more: Partial<Opening> = {}): Opening => ({
  id: title,
  slug: title.toLowerCase().replaceAll(' ', '-'),
  kind,
  title,
  summary: `About ${title}`,
  body: '',
  committeeId: 'events',
  committeeName: 'Events Committee',
  timeEstimate: 'About 1 hour',
  workType: kind === 'project' ? 'writing' : null,
  status: 'open',
  closesOn: kind === 'role' ? null : '2027-01-21',
  publishedAt: null,
  ...more,
});
const all = [
  opening('role', 'Events Coordinator'),
  opening('project', 'Rider stories'),
  opening('project', 'Shade map', {
    workType: 'design',
    committeeId: null,
    committeeName: null,
  }),
];

void test('each volunteer page lists its own kind and nothing else', () => {
  const roles = openingList('role', all).text;
  const projects = openingList('project', all).text;
  assert.match(roles, /Events Coordinator/);
  assert.doesNotMatch(roles, /Rider stories|Shade map/);
  assert.match(projects, /Rider stories/);
  assert.doesNotMatch(projects, /Events Coordinator/);
  assert.equal(listPath('role'), '/join/roles/');
});

void test('projects sit under their kind of work, and only some have a team', () => {
  const page = openingList('project', all).text;
  assert.match(page, /Writing and media[\s\S]*Rider stories/);
  assert.doesNotMatch(page, /Technology/, 'a kind with no projects is left out');
  const [design] = [...page.matchAll(/<section[\s\S]*?<\/section>/g)]
    .map(([section]) => section)
    .filter((section) => section.includes('Shade map'));
  assert.doesNotMatch(design ?? '', /Committee/);
});

void test('a search finds every word, in any part of a project, and says when nothing fits', () => {
  const found = openingList('project', all, 'MEDIA rider').text;
  assert.match(found, /1 project matches “MEDIA rider”/);
  assert.match(found, /Rider stories/);
  assert.doesNotMatch(found, /Shade map/);
  const none = openingList('project', all, '<b>tram</b>').text;
  assert.match(none, /No projects match “&lt;b&gt;tram&lt;\/b&gt;”/);
  assert.match(none, /See all projects/);
});

void test('an empty page says so in the words for that kind', () => {
  assert.match(openingList('role', []).text, /No roles are open right now/);
  assert.equal(openingCount('project', all), '2 open projects');
  assert.equal(openingCount('project', []), 'No projects need people right now.');
});

void test('a listing says when to expect a reply', () => {
  assert.match(openingFactList(opening('role', 'Role')).text, /Within 3 days/);
});
