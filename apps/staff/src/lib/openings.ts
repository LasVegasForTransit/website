import { t } from '@lasvegasfortransit/platform-core/messages';
import { formatDay } from '@lasvegasfortransit/platform-core/las-vegas-day';
import { consumeFormToken } from '@lasvegasfortransit/platform-storage/form-tokens';
import {
  OPENING_KINDS,
  OPENING_LIMITS,
  OpeningService,
  type OpeningField,
  type OpeningInput,
  type OpeningKind,
  type StaffOpening,
} from '@lasvegasfortransit/platform-storage/openings';
import type { StaffContext } from './context';
import { field } from './forms';
import { messageResponse } from './responses';
import type { Deadline } from './volunteers';

export const PUBLIC_ORIGIN = 'https://lasvegasfortransit.org';

/** Each kind has its own page. */
const SECTIONS = { role: 'roles', project: 'projects' } as const;
export const openingSection = (kind: OpeningKind) => `/openings/${SECTIONS[kind]}/`;
export const openingHref = (entry: Pick<StaffOpening, 'kind' | 'id'>) =>
  `${openingSection(entry.kind)}${entry.id}/`;
export function sectionKind(section: string | undefined): OpeningKind | null {
  return OPENING_KINDS.find((kind) => SECTIONS[kind] === section) ?? null;
}
export const OPENING_VIEWS = ['open', 'draft', 'closed'] as const;
export type OpeningView = (typeof OPENING_VIEWS)[number];

/** Every word has to appear somewhere in the listing, in any order. */
export function openingMatches(entry: StaffOpening, query: string): boolean {
  const text = [
    entry.title,
    entry.summary,
    entry.body,
    entry.committeeName,
    openingOwner(entry),
    entry.workType && t(`openWork.workType.${entry.workType}`),
  ]
    .join(' ')
    .toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
}

export function openingStatus(entry: StaffOpening): Deadline {
  if (entry.status === 'draft') return { label: t('staff.openings.draft'), tone: 'neutral' };
  if (entry.status === 'closed') return { label: t('staff.openings.closed'), tone: 'neutral' };
  return {
    label: entry.closesOn
      ? t('staff.openings.openUntil', { date: formatDay(entry.closesOn) })
      : t('staff.openings.openNoDate'),
    tone: 'plain',
  };
}
/** The listing's contact, or null when it has none. */
export function openingOwner(entry: StaffOpening): string | null {
  return entry.ownerName ?? (entry.leadNames.length > 0 ? entry.leadNames.join(', ') : null);
}

export interface OpeningFeedback {
  input: OpeningInput;
  message: string;
  fields: OpeningField[];
}
export function readOpening(
  form: FormData,
  kind: OpeningKind,
  current: StaffOpening | null,
): OpeningInput {
  return {
    ...(current ? { id: current.id, revision: Number(field(form, 'revision', 10)) } : {}),
    kind,
    title: field(form, 'title', OPENING_LIMITS.title + 1),
    summary: field(form, 'summary', OPENING_LIMITS.summary + 1),
    // Browsers send form line breaks as CRLF.
    body: field(form, 'body', OPENING_LIMITS.body + 1).replaceAll('\r\n', '\n'),
    committeeId: field(form, 'committee_id', 50),
    ownerId: field(form, 'owner_id', 50),
    timeEstimate: field(form, 'time_estimate', OPENING_LIMITS.timeEstimate + 1),
    workType: field(form, 'work_type', 20),
    closesOn: field(form, 'closes_on', 10),
    publish: field(form, 'action', 10) === 'publish',
  };
}

const and = new Intl.ListFormat('en', { type: 'conjunction' });
/** Save a new or changed listing. Returns the form's problems, or a finished response. */
export async function submitOpening(
  request: Request,
  staff: StaffContext,
  kind: OpeningKind,
  current: StaffOpening | null,
): Promise<Response | OpeningFeedback> {
  const form = await request.formData();
  if (
    !(await consumeFormToken(staff.db, staff.actor, {
      action: `opening:${current?.id ?? `new-${kind}`}`,
      token: field(form, 'token', 43),
    }))
  )
    return messageResponse(t('staff.common.formExpired'), 409);
  const service = new OpeningService(staff.db);
  const saved = (id: string, done: string) =>
    new Response(null, {
      status: 303,
      headers: { Location: `${openingHref({ kind, id })}?done=${done}` },
    });
  if (current && field(form, 'action', 10) === 'close')
    return (await service.close(staff.actor, current.id))
      ? saved(current.id, 'closed')
      : messageResponse(t('staff.openings.conflict'), 409);
  const input = readOpening(form, kind, current);
  const outcome = await service.save(staff.actor, input);
  switch (outcome.kind) {
    case 'ok':
      return saved(outcome.id, input.publish ? 'published' : 'saved');
    case 'invalid':
      return {
        input,
        fields: outcome.fields,
        message: t('staff.openings.problem', {
          fields: and.format(outcome.fields.map((name) => t(`staff.openings.fields.${name}`))),
        }),
      };
    case 'conflict':
      return { input, fields: [], message: t('staff.openings.conflict') };
    default:
      return messageResponse(t('staff.common.accessDenied'), 403);
  }
}
