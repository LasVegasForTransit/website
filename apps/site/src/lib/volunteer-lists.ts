import type { OpeningKind } from '@lasvegasfortransit/platform-storage/openings';

/** The two volunteer pages. */
export const VOLUNTEER_LISTS = [
  { kind: 'role', slug: 'roles' },
  { kind: 'project', slug: 'projects' },
] as const satisfies readonly { kind: OpeningKind; slug: string }[];

export function listPath(kind: OpeningKind): string {
  return `/join/${VOLUNTEER_LISTS.find((list) => list.kind === kind)?.slug ?? ''}/`;
}
