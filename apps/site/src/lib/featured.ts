// Cards in the home page's "Take part" panel, from src/content/features/.
// Each card can set showFrom and showUntil, so a time-bound campaign appears
// and disappears without anyone editing the page. The site rebuilds at 6 AM
// and 6 PM Pacific, so a card changes within 12 hours of its dates.

export interface FeatureWindow {
  order: number;
  showFrom?: Date | undefined;
  showUntil?: Date | undefined;
}

export const FEATURE_LIMIT = 2;

export function isFeatureLive(feature: FeatureWindow, now: Date): boolean {
  const t = now.getTime();
  if (feature.showFrom && t < feature.showFrom.getTime()) return false;
  if (feature.showUntil && t >= feature.showUntil.getTime()) return false;
  return true;
}

export function selectFeatures<T extends { data: FeatureWindow }>(
  entries: readonly T[],
  now: Date = new Date(),
): T[] {
  return entries
    .filter((entry) => isFeatureLive(entry.data, now))
    .sort((a, b) => a.data.order - b.data.order)
    .slice(0, FEATURE_LIMIT);
}
