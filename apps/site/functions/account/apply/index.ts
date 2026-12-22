/// <reference types="@cloudflare/workers-types" />

// /account/apply: apply for a posted role or project (?role=<slug>) or ask to join a team that
// is taking members (?team=<committee id>). Only open listings can be applied for.
import { addDays, formatDay, lasVegasDay } from '@lasvegasfortransit/platform-core/las-vegas-day';
import { formatPhone, normalizePhone } from '@lasvegasfortransit/platform-core/join-form';
import { t } from '@lasvegasfortransit/platform-core/messages';
import {
  AVAILABILITY_LIMIT,
  CommitteeApplicationService,
  NOTE_LIMIT,
  RESPONSE_DAYS,
  type ApplicationTarget,
} from '@lasvegasfortransit/platform-storage/committee-applications';
import { memberInterests } from '@lasvegasfortransit/platform-storage/member-preferences';
import { publicOpening } from '@lasvegasfortransit/platform-storage/openings';
import {
  accountView,
  setCallPermission,
  updatePhone,
  type AccountView,
} from '../../../platform/account';
import { applicationContact } from '../../../platform/account-home';
import { checkValues } from '../../../platform/week-picker';
import { redirect, show, showEmailText, showText } from '../../join/_page';
import { setValue, type SignInPagesEnv } from '../../sign-in/_shared';
import {
  accountPage,
  backToAccount,
  field,
  formOf,
  sendNotices,
  signedIn,
  type Signed,
} from '../_account';

interface Resolved {
  target: ApplicationTarget;
  heading: string;
  noteLabel: string;
  submit: string;
}

const SLUG = /^[a-z0-9-]{1,100}$/;

interface Context {
  env: SignInPagesEnv;
  request: Request;
  signed: Signed;
}

async function resolve(
  signed: Signed,
  { role, team }: { role: string; team: string },
): Promise<Resolved | null> {
  const db = signed.env.PLATFORM_DB;
  if (role) {
    const posted = await publicOpening(db, role);
    if (posted?.status !== 'open') return null;
    return {
      target: { committeeId: posted.committeeId, roleSlug: role, roleTitle: posted.title },
      heading: t('applications.applyRoleTitle', { role: posted.title }),
      noteLabel: t('applications.noteRoleLabel'),
      submit: t('applications.submitRole'),
    };
  }
  if (!team || !SLUG.test(team)) return null;
  const committees = await new CommitteeApplicationService(db).openCommittees();
  const committee = committees.find((entry) => entry.id === team);
  if (!committee) return null;
  return {
    target: { committeeId: committee.id, roleSlug: null, roleTitle: null },
    heading: t('applications.askTitle', { committee: committee.name }),
    noteLabel: t('applications.noteTeamLabel'),
    submit: t('applications.submitTeam'),
  };
}

interface Answers {
  role: string;
  team: string;
  note: string;
  hours: string[];
  ifNeeded: string[];
  availability: string;
  phone: string;
  mayCall: boolean;
  error?: string;
}

async function page(
  { env, request, signed }: Context,
  { resolved, view }: { resolved: Resolved; view: AccountView },
  input: Answers,
): Promise<Response> {
  const contact = await applicationContact(signed.env.PLATFORM_DB, resolved.target);
  const date = formatDay(addDays(lasVegasDay(new Date()), RESPONSE_DAYS));
  const name = [view.person.given_name, view.person.family_name].filter(Boolean).join(' ');
  return accountPage(env, request, '/account/apply/', {
    status: input.error ? 400 : 200,
    fill: (rewriter) => {
      let filled = checkValues(rewriter, {
        availableHours: input.hours,
        ifNeededHours: input.ifNeeded,
      })
        .on('title', {
          element(element) {
            element.setInnerContent(`${resolved.heading} | LVBT`);
          },
        })
        .on('h1', showText(resolved.heading))
        .on(
          '[data-slot="intro"]',
          showText(
            contact?.name
              ? t('applications.readBy', { contact: contact.name, date })
              : t('applications.readByTeam', { date }),
          ),
        )
        .on(
          '[data-slot="applying-as"]',
          showEmailText(t('applications.applyingAs', { name, email: view.person.email ?? '' })),
        )
        .on('[data-slot="note-label"]', showText(resolved.noteLabel))
        .on('form[action="/account/apply/"] button[type="submit"]', showText(resolved.submit))
        .on('input[name="role"]', setValue(input.role))
        .on('input[name="team"]', setValue(input.team))
        .on('input[name="availability"]', setValue(input.availability))
        .on('textarea[name="note"]', showText(input.note));
      if (!view.mayCall)
        filled = filled
          .on('[data-slot="calls"]', show())
          .on('input[name="phone"]', setValue(input.phone))
          .on('input[name="may_call"]', {
            element(element) {
              if (input.mayCall) element.setAttribute('checked', '');
            },
          });
      if (input.error) filled = filled.on('[data-slot="notice"]', showText(input.error));
      return filled;
    },
  });
}

/** The listing or team and the member, or where to send them instead. */
async function start(
  signed: Signed,
  { role, team }: { role: string; team: string },
): Promise<{ resolved: Resolved; view: AccountView } | Response> {
  const resolved = await resolve(signed, { role, team });
  if (!resolved)
    return role
      ? redirect(`/join/${encodeURIComponent(role)}/`)
      : backToAccount('application_unknown');
  const view = await accountView(signed.env.PLATFORM_DB, signed.person.id);
  if (view?.person.membership_status !== 'member') return backToAccount('application_not_member');
  return { resolved, view };
}

export const onRequestGet: PagesFunction<SignInPagesEnv> = async ({ env, request }) => {
  const signed = await signedIn(env, request);
  if (signed instanceof Response) return signed;
  const url = new URL(request.url);
  const role = (url.searchParams.get('role') ?? '').slice(0, 100);
  const team = role ? '' : (url.searchParams.get('team') ?? '');
  const started = await start(signed, { role, team });
  if (started instanceof Response) return started;
  const saved = await memberInterests(signed.env.PLATFORM_DB, signed.person.id);
  return page({ env, request, signed }, started, {
    role,
    team,
    note: '',
    hours: saved.availableHours,
    ifNeeded: saved.ifNeededHours,
    availability: saved.availability,
    phone: formatPhone(started.view.person.phone ?? ''),
    mayCall: false,
  });
};

export const onRequestPost: PagesFunction<SignInPagesEnv> = async (context) => {
  const { env, request } = context;
  const signed = await signedIn(env, request);
  if (signed instanceof Response) return signed;
  const db = signed.env.PLATFORM_DB;
  const form = await formOf(request);
  const texts = (name: string) => form.getAll(name).filter((value) => typeof value === 'string');
  const role = field(form, 'role').slice(0, 100);
  const team = role ? '' : field(form, 'team').slice(0, 100);
  const started = await start(signed, { role, team });
  if (started instanceof Response) return started;
  const answers: Answers = {
    role,
    team,
    note: field(form, 'note'),
    hours: texts('hours'),
    ifNeeded: texts('if_needed'),
    availability: field(form, 'availability'),
    phone: field(form, 'phone').trim().slice(0, 40),
    mayCall: field(form, 'may_call') === 'yes',
  };
  const tooLong =
    answers.note.trim().length > NOTE_LIMIT ||
    answers.availability.trim().length > AVAILABILITY_LIMIT;
  const badPhone = answers.mayCall && normalizePhone(answers.phone) === null;
  if (tooLong || badPhone)
    return page({ env, request, signed }, started, {
      ...answers,
      note: answers.note.slice(0, NOTE_LIMIT),
      availability: answers.availability.slice(0, AVAILABILITY_LIMIT),
      error: tooLong ? t('applications.tooLong') : t('account.phoneError'),
    });
  if (answers.mayCall) {
    await updatePhone(db, signed.person.id, answers.phone);
    await setCallPermission(db, signed.person.id, true);
  }
  const outcome = await new CommitteeApplicationService(db).submit(
    signed.person.id,
    started.resolved.target,
    {
      note: answers.note,
      availableHours: answers.hours,
      ifNeededHours: answers.ifNeeded,
      availability: answers.availability,
    },
  );
  switch (outcome.kind) {
    case 'ok':
      sendNotices(context, signed.env);
      return backToAccount('application_sent');
    case 'duplicate':
      return backToAccount('application_duplicate');
    case 'already_on_committee':
      return backToAccount('application_on_team');
    case 'unavailable':
      return backToAccount('application_closed');
    case 'invalid':
      return backToAccount('application_unknown');
  }
};
