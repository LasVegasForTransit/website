import type { AstroIntegrationLogger } from 'astro';
import { fetchFeedText } from './fetch-feed';

/**
 * Downloads the calendar feed. CI builds what we deploy, so an unreachable
 * feed fails there. Elsewhere (offline laptops, sandboxes without Google
 * access) it returns null so the build keeps the events already stored.
 */
export async function fetchCalendarFeed(
  url: string,
  logger: Pick<AstroIntegrationLogger, 'warn'>,
): Promise<string | null> {
  try {
    return await fetchFeedText(url, 'calendar ICS feed');
  } catch (error) {
    if (process.env.CI) throw error;
    const reason = error instanceof Error ? error.message : String(error);
    logger.warn(`Skipping calendar refresh outside CI: ${reason}`);
    return null;
  }
}
