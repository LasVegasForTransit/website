/**
 * Downloads a build-time feed (calendar ICS, newsletter RSS). A dropped
 * connection or a brief 5xx/429 from the provider is retried, so one network
 * blip on a CI runner doesn't fail the build. A feed that stays unreachable,
 * or answers with any other error status, still throws.
 */
export async function fetchFeedText(
  url: string,
  label: string,
  { attempts = 3, delayMs = 1000 }: { attempts?: number; delayMs?: number } = {},
): Promise<string> {
  for (let attempt = 1; ; attempt += 1) {
    const last = attempt >= attempts;
    let res: Response;
    try {
      res = await fetch(url);
    } catch (error) {
      if (last) throw error;
      await new Promise((resolve) => setTimeout(resolve, delayMs * attempt));
      continue;
    }
    if (res.ok) return await res.text();
    const transient = res.status === 429 || res.status >= 500;
    if (last || !transient) {
      throw new Error(`Failed to fetch ${label}: ${res.status} ${res.statusText}`);
    }
    await new Promise((resolve) => setTimeout(resolve, delayMs * attempt));
  }
}
