import assert from 'node:assert/strict';
import type { Page } from '@playwright/test';
import { DISCORD_USER } from './discord-runtime';

/** The page after connecting shows the verified account, synced access and the server hand-off. */
export async function confirmConnection(page: Page, screenshot: string): Promise<void> {
  await page.getByRole('heading', { name: 'Discord connected', exact: true }).waitFor();
  await page.getByText(`@${DISCORD_USER.username}`, { exact: true }).waitFor();
  // Channels are listed by their Discord names and open in Discord.
  for (const [name, id] of [
    ['#members', '123000000000000002'],
    ['#civic-tech', '123000000000000003'],
    ['#events', '123000000000000004'],
  ] as const)
    assert.equal(
      await page.getByRole('link', { name, exact: true }).getAttribute('href'),
      `https://discord.com/channels/111111111111111111/${id}`,
    );
  // Each channel shows its Discord topic as plain text; a channel without one shows only its name.
  for (const text of [
    'News and conversation for all LVBT members',
    'Build maps and tools for riders. Ask @Events about rides.',
  ])
    await page.getByText(text, { exact: true }).waitFor();
  assert.equal(await page.getByText('Committees', { exact: true }).count(), 0);
  assert.equal(await page.getByRole('link', { name: '#welcome', exact: true }).count(), 0);
  // The member card says how long they've been a member and labels their committees.
  assert.match(
    (await page.locator('[data-slot="discord-member-since"]').textContent())?.trim() ?? '',
    /^LVBT member since [A-Z][a-z]{2} \d{4}$/,
  );
  assert.deepEqual(await page.locator('[data-slot="discord-labels"] li').allTextContents(), [
    'Civic Tech Team',
    'Events Committee',
  ]);
  // The one action takes them to the first channel to say hi, with a reason to.
  await page
    .getByText('Members there can help you find a committee and your next event.', { exact: true })
    .waitFor();
  assert.equal(
    await page.getByRole('link', { name: 'Say hi in #members', exact: true }).getAttribute('href'),
    'https://discord.com/channels/111111111111111111/123000000000000002',
  );
  assert.equal(await page.getByText('Return to where you left off').count(), 0);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await page.screenshot({ path: screenshot, fullPage: true, animations: 'disabled' });
}
