import assert from 'node:assert/strict';
import { chromium, type Page } from '@playwright/test';
import { Response as RuntimeResponse } from 'miniflare';
import { ORIGIN, startRuntime } from '../support/runtime';

const guild = '111111111111111111',
  bot = '222222222222222222',
  president = '666666666666666666',
  category = '100000000000000001',
  leadership = '100000000000000002',
  board = '777777777777777777';
const role = (id: string, name: string, permissions = '0', mentionable = false) => ({
  id,
  name,
  position: 1,
  managed: false,
  permissions,
  mentionable,
});
const channel = (id: string, name: string, type: number, parent: string | null = null) => ({
  id,
  name,
  type,
  position: 1,
  parent_id: parent,
  permission_overwrites: [],
});
const posts: { allowed_mentions: unknown; components: unknown[] }[] = [];
let down = false;
async function discord(request: Request) {
  assert.equal(request.headers.get('Authorization'), 'Bot fixture-token-jobs-only');
  const path = new URL(request.url).pathname;
  const reply = (value: unknown, status = 200) =>
    new RuntimeResponse(JSON.stringify(value), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  if (down) return reply({}, 503);
  if (request.method === 'POST') {
    assert.ok(path.endsWith(`/channels/${leadership}/messages`));
    posts.push((await request.json()) as (typeof posts)[number]);
    return reply({ id: '121212121212121212', channel_id: leadership });
  }
  if (path.endsWith('/users/@me')) return reply({ id: bot, bot: true });
  if (path.endsWith(`/members/${bot}`)) return reply({ user: { id: bot, bot: true }, roles: [] });
  if (path.endsWith(`/members/${president}`)) return reply({ user: { id: president }, roles: [] });
  if (path.endsWith('/roles'))
    return reply([role(guild, '@everyone', '3072'), role(board, 'Board', '0', true)]);
  assert.ok(path.endsWith('/channels'), `unexpected Discord request ${path}`);
  return reply([channel(category, 'Staff', 4), channel(leadership, 'leadership', 0, category)]);
}

const fixture = await startRuntime({ discordRoles: { enabled: true, fetch: discord } });
const browser = await chromium.launch({
  args: [
    `--host-resolver-rules=MAP staff.lasvegasfortransit.org 127.0.0.1:${fixture.port},MAP * ~NOTFOUND`,
    '--no-proxy-server',
  ],
});
async function open(who: 'admin' | 'lead'): Promise<Page> {
  const context = await browser.newContext({
    ignoreHTTPSErrors: true,
    // The page has to work without scripts.
    javaScriptEnabled: false,
    extraHTTPHeaders: { 'Cf-Access-Jwt-Assertion': fixture[who].assertion },
  });
  await context.addCookies([
    {
      name: '__Host-lvbt_session',
      value: fixture[who].session.token,
      url: ORIGIN,
      httpOnly: true,
      secure: true,
      sameSite: 'Lax',
    },
  ]);
  return await context.newPage();
}
try {
  const stamp = new Date().toISOString();
  await fixture.db
    .prepare(
      `INSERT INTO identities(id,person_id,platform,external_id,link_method,linked_at,created_at,updated_at)
       VALUES('alert-president',?,'discord',?,'self_linked',?,?,?)`,
    )
    .bind(fixture.admin.person.id, president, stamp, stamp, stamp)
    .run();

  const lead = await open('lead');
  assert.equal((await lead.goto(`${ORIGIN}/applications/alerts/`))?.status(), 403);
  await lead.goto(`${ORIGIN}/applications/`);
  assert.equal(await lead.getByRole('link', { name: 'Discord alerts' }).count(), 0);

  const admin = await open('admin');
  await admin.goto(`${ORIGIN}/applications/`);
  await admin.getByRole('link', { name: 'Discord alerts' }).click();
  const main = admin.locator('main');
  await main.getByText('Off', { exact: true }).waitFor();
  await admin.getByLabel('Channel').selectOption({ label: '#leadership' });
  await admin.getByLabel('Who to ping').selectOption(`person:${fixture.admin.person.id}`);
  await admin.getByRole('button', { name: 'Save', exact: true }).click();
  await main.getByRole('status').getByText('Saved.').waitFor();
  await main.getByText(/^On\. New applications post in #leadership and ping /).waitFor();

  await admin.getByRole('button', { name: 'Send a test alert' }).click();
  await main.getByText('Test alert sent to #leadership.').waitFor();
  assert.deepEqual(posts[0]?.allowed_mentions, { parse: [], users: [president] });

  // While Discord is down the choice stays, and alerts can still be turned off.
  down = true;
  await admin.goto(`${ORIGIN}/applications/alerts/`);
  await main.getByText('Discord did not respond.').waitFor();
  assert.equal(await admin.getByLabel('Channel').inputValue(), leadership);
  await admin.getByRole('button', { name: 'Save', exact: true }).click();
  await main.getByRole('alert').getByText('Discord did not respond.').waitFor();
  await admin.getByLabel('Channel').selectOption('');
  await admin.getByRole('button', { name: 'Save', exact: true }).click();
  await main.getByText('Off', { exact: true }).waitFor();
  assert.equal(posts.length, 1);
  console.log('Discord alerts: choose a channel, ping, test, outage and off passed');
} finally {
  await browser.close();
  await fixture.dispose();
}
