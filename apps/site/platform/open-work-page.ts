// Volunteer roles and projects on the public website. Shows the team, never a
// person's name: who replies is shown to members once they apply.
import { formatDay } from '@lasvegasfortransit/platform-core/las-vegas-day';
import { t } from '@lasvegasfortransit/platform-core/messages';
import { WORK_TYPES } from '@lasvegasfortransit/platform-core/work-types';
import type { Opening, OpeningKind } from '@lasvegasfortransit/platform-storage/openings';
import { buttonClass, linkClass } from '../src/components/app/styles';
import { listPath } from '../src/lib/volunteer-lists';
import { html, type Html } from './html';

const TITLE_LINK =
  'text-title-lg font-bold underline decoration-primary decoration-2 underline-offset-4 hover:text-primary';
const META = 'text-sm font-bold text-on-surface-variant';
const RULE = 'border-outline-variant/15';

const closes = (opening: Opening) =>
  opening.closesOn && `${t('openWork.closes')} ${formatDay(opening.closesOn)}`;

/** A role: the team and the hours first, then what the person does. */
function roleRow(opening: Opening): Html {
  return html`<li
    class="grid gap-3 border-b ${RULE} py-7 md:grid-cols-[16rem_minmax(0,1fr)] md:gap-10"
  >
    <div>
      <h2 class="text-title-lg">
        <a href="/join/${opening.slug}/" class="${TITLE_LINK}">${opening.title}</a>
      </h2>
      ${[opening.committeeName, opening.timeEstimate, closes(opening)]
        .filter(Boolean)
        .map((fact) => html`<p class="mt-1 ${META}">${fact}</p>`)}
    </div>
    <p class="max-w-prose leading-relaxed">${opening.summary}</p>
  </li>`;
}
/** A project, as a card like the ones on the Projects page. */
function projectCard(opening: Opening): Html {
  return html`<li>
    <a
      href="/join/${opening.slug}/"
      class="lift flex h-full flex-col border border-outline bg-surface-container p-6 no-underline hover:bg-slab hover:text-on-slab focus-visible:bg-slab focus-visible:text-on-slab"
    >
      <h3 class="text-title-lg">${opening.title}</h3>
      <p class="mt-4 leading-snug">${opening.summary}</p>
      <p class="mt-auto pt-6 text-sm font-bold">
        ${[opening.timeEstimate, opening.committeeName, closes(opening)]
          .filter(Boolean)
          .map((fact) => html`<span class="mt-1 block">${fact}</span>`)}
      </p>
    </a>
  </li>`;
}
/** Every word has to appear somewhere in the project, in any order. */
function matches(opening: Opening, query: string): boolean {
  const text = [
    opening.title,
    opening.summary,
    opening.body,
    opening.committeeName,
    opening.timeEstimate,
    opening.workType && t(`openWork.workType.${opening.workType}`),
  ]
    .join(' ')
    .toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
}
/** Projects under the kind of work they are, narrowed by what someone searched for. */
function projectGroups(projects: readonly Opening[], query: string): Html {
  const found = query ? projects.filter((opening) => matches(opening, query)) : projects;
  const all = html`<a href="${listPath('project')}" class="${linkClass}"
    >${t('openWork.seeAll')}</a
  >`;
  if (found.length === 0)
    return html`<p class="text-title-md">${t('openWork.noMatch', { query })}</p>
      <p class="mt-4">${all}</p>`;
  return html`${
      query &&
      html`<p class="mb-10">${t('openWork.matches', { count: found.length, query })} ${all}</p>`
    }
    <div class="space-y-14">
      ${WORK_TYPES.map((type) => {
        const entries = found.filter((opening) => opening.workType === type);
        return (
          entries.length > 0 &&
          html`<section
            class="grid gap-6 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-10"
            aria-labelledby="work-${type}"
          >
            <h2 id="work-${type}" class="text-title-lg">${t(`openWork.workType.${type}`)}</h2>
            <ul class="grid gap-6 md:grid-cols-2">
              ${entries.map(projectCard)}
            </ul>
          </section>`
        );
      })}
    </div>`;
}
export function openingList(kind: OpeningKind, openings: readonly Opening[], query = ''): Html {
  const entries = openings.filter((opening) => opening.kind === kind);
  if (entries.length === 0) return html`<p class="text-title-md">${t(`openWork.none.${kind}`)}</p>`;
  if (kind === 'project') return projectGroups(entries, query);
  return html`<ul class="border-t ${RULE}">
    ${entries.map(roleRow)}
  </ul>`;
}
/** "3 open projects", on the Join page. */
export function openingCount(kind: OpeningKind, openings: readonly Opening[]): string {
  const count = openings.filter((opening) => opening.kind === kind).length;
  return count > 0 ? t(`openWork.count.${kind}`, { count }) : t(`openWork.none.${kind}`);
}

export function openingFactList(opening: Opening): Html {
  const facts = [
    [t(`openWork.time.${opening.kind}`), opening.timeEstimate],
    [t('openWork.team'), opening.committeeName],
    [t('openWork.closes'), opening.closesOn && formatDay(opening.closesOn)],
    [t('openWork.reply'), t('openWork.replyValue')],
  ].filter(([, value]) => value);
  return html`${facts.map(
    ([label, value]) =>
      html`<div>
        <dt class="text-sm font-semibold text-on-surface-variant">${label}</dt>
        <dd class="mt-1 font-bold">${value}</dd>
      </div>`,
  )}`;
}

/** Where a member applies for a role or project. */
export function openingPath(opening: Pick<Opening, 'slug'>): string {
  return `/account/apply/?role=${opening.slug}`;
}

/** Members go straight to it. Everyone else joins first, and keeps what they picked. */
function startPath(opening: Opening, signedIn: boolean): string {
  return signedIn ? openingPath(opening) : `/join/member/?for=${opening.slug}`;
}
export function openingActions(opening: Opening, signedIn: boolean): Html {
  const direct = openingPath(opening);
  return html`<a href="${startPath(opening, signedIn)}" class="${buttonClass.primary}"
      >${t(`openWork.apply.${opening.kind}`)}</a
    >${
      !signedIn &&
      html`<p class="mt-4">
        ${t('openWork.already')}
        <a href="${direct}" class="${linkClass}">${t('openWork.signIn')}</a>
      </p>`
    }`;
}

export function openingSteps(): Html {
  const steps = [
    [t('openWork.applyStep'), t('openWork.applyStepBody')],
    [t('openWork.replyStep'), t('openWork.replyStepBody')],
    [t('openWork.firstStep'), t('openWork.firstStepBody')],
  ];
  return html`${steps.map(
    ([title, body], index) =>
      html`<li class="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3">
        <span class="text-title-lg text-primary-ink" aria-hidden="true">${index + 1}</span>
        <div>
          <p class="font-bold">${title}</p>
          <p class="mt-1 text-on-surface-variant">${body}</p>
        </div>
      </li>`,
  )}`;
}

/** Where the closed notice sends people: the page for the same kind. */
export function openNowLink(kind: OpeningKind): Html {
  return html`<a href="${listPath(kind)}" class="${linkClass}"
    >${t(`openWork.openNow.${kind}`)}</a
  >`;
}

/** Why nobody can apply now, or null when it is open. */
export function openingClosed(opening: Opening): string | null {
  if (opening.status === 'open') return null;
  return [
    t('openWork.closed'),
    opening.closesOn && t('openWork.closedOn', { date: formatDay(opening.closesOn) }),
  ]
    .filter(Boolean)
    .join(' ');
}
