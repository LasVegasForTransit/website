import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { fetchFeedText } from '../src/lib/fetch-feed';

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

function respondWith(...outcomes: Array<Response | Error>) {
  const calls: string[] = [];
  globalThis.fetch = (input) => {
    calls.push(String(input));
    const next = outcomes.shift();
    if (!next) throw new Error('Unexpected extra request');
    return next instanceof Error ? Promise.reject(next) : Promise.resolve(next);
  };
  return calls;
}

void test('a dropped connection or provider outage is retried before the feed is read', async () => {
  const calls = respondWith(
    new TypeError('fetch failed'),
    new Response('busy', { status: 503 }),
    new Response('<rss/>'),
  );
  assert.equal(await fetchFeedText('https://feed.test/rss', 'feed', { delayMs: 0 }), '<rss/>');
  assert.equal(calls.length, 3);
});

void test('a feed that stays unreachable still fails the build', async () => {
  respondWith(
    new TypeError('fetch failed'),
    new TypeError('fetch failed'),
    new TypeError('fetch failed'),
  );
  await assert.rejects(fetchFeedText('https://feed.test/rss', 'feed', { delayMs: 0 }), {
    message: 'fetch failed',
  });
});

void test('a missing or forbidden feed fails at once without retrying', async () => {
  const calls = respondWith(new Response('gone', { status: 404, statusText: 'Not Found' }));
  await assert.rejects(
    fetchFeedText('https://feed.test/rss', 'newsletter RSS feed', { delayMs: 0 }),
    {
      message: 'Failed to fetch newsletter RSS feed: 404 Not Found',
    },
  );
  assert.equal(calls.length, 1);
});
