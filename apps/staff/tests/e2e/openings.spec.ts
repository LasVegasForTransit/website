// Roles and projects each have their own page and form, and never mix.
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { ORIGIN, startRuntime } from '../support/runtime';

const fixture = await startRuntime();
const browser = await chromium.launch({
  args: [
    `--host-resolver-rules=MAP staff.lasvegasfortransit.org 127.0.0.1:${fixture.port},MAP * ~NOTFOUND`,
    '--no-proxy-server',
  ],
});
const KINDS = [
  { section: 'roles', add: 'Add a role', name: 'Newsletter Editor' },
  { section: 'projects', add: 'Add a project', name: 'Shade map' },
];
try {
  const context = await browser.newContext({
    ignoreHTTPSErrors: true,
    // The pages have to work without scripts.
    javaScriptEnabled: false,
    extraHTTPHeaders: { 'Cf-Access-Jwt-Assertion': fixture.admin.assertion },
  });
  await context.addCookies([
    {
      name: '__Host-lvbt_session',
      value: fixture.admin.session.token,
      url: ORIGIN,
      httpOnly: true,
      secure: true,
      sameSite: 'Lax',
    },
  ]);
  const page = await context.newPage();
  const addresses: string[] = [];
  for (const { section, add, name } of KINDS) {
    await page.goto(`${ORIGIN}/openings/${section}/`);
    await page.getByRole('link', { name: add }).click();
    const work = page.getByLabel('Kind of work', { exact: true });
    assert.equal(await work.count(), section === 'projects' ? 1 : 0);
    await page.locator('#title').fill(name);
    await page.locator('#summary').fill('What it is.');
    await page.locator('#time_estimate').fill('About 1 hour');
    if (section === 'projects') await work.selectOption('design');
    await page.locator('#committee_id').selectOption('events');
    await page.getByRole('button', { name: 'Put it on the website' }).click();
    await page.getByRole('status').getByText('It is on the website.').waitFor();
    addresses.push(new URL(page.url()).pathname);
  }
  for (const { section, name } of KINDS) {
    await page.goto(`${ORIGIN}/openings/${section}/`);
    for (const other of KINDS)
      assert.equal(
        await page.getByRole('link', { name: other.name, exact: true }).count(),
        other.name === name ? 1 : 0,
        `${other.name} on ${section}`,
      );
  }
  // The search looks at the kind of work too, and says when nothing matches.
  const found = page.getByRole('link', { name: 'Shade map', exact: true });
  await page.goto(`${ORIGIN}/openings/projects/`);
  await page.getByLabel('Search projects').fill('design shade');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  assert.equal(await found.count(), 1);
  await page.getByLabel('Search projects').fill('tram');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await page.getByText('Nothing matches “tram”').waitFor();
  assert.equal(await found.count(), 0);
  // An address with the wrong kind goes to the right page. An unknown kind does not exist.
  const [role] = addresses;
  assert.ok(role);
  assert.ok(role.startsWith('/openings/roles/'));
  await page.goto(`${ORIGIN}${role.replace('/roles/', '/projects/')}`);
  assert.equal(new URL(page.url()).pathname, role);
  for (const unknown of ['everything', 'tasks'])
    assert.equal((await page.goto(`${ORIGIN}/openings/${unknown}/`))?.status(), 404);
} finally {
  await browser.close();
  await fixture.dispose();
}
