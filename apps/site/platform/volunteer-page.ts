/// <reference types="@cloudflare/workers-types" />

// Writes the volunteering parts of the account page: the next step, the member's teams and
// tasks, ways to help, and how we contact them. Class lists match src/components/app/styles.ts.
import { formatDay } from '@lasvegasfortransit/platform-core/las-vegas-day';
import { memberSteps } from '@lasvegasfortransit/platform-core/journey';
import { formatPhone } from '@lasvegasfortransit/platform-core/join-form';
import { formatDate, t } from '@lasvegasfortransit/platform-core/messages';
import { hourSummary } from '@lasvegasfortransit/platform-storage/availability-hours';
import type { Contact } from '@lasvegasfortransit/platform-storage/member-notices';
import type { Opening } from '@lasvegasfortransit/platform-storage/openings';
import { buttonClass, linkClass } from '../src/components/app/styles';
import { listPath, VOLUNTEER_LISTS } from '../src/lib/volunteer-lists';
import type { AccountHome, MemberTeam, Volunteering } from './account-home';
import { emailLink, html, type Html } from './html';

const META = 'text-sm text-on-surface-variant';
const ROW =
  'grid gap-x-6 gap-y-2 border-t border-on-surface/15 py-4 last:border-b sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center';
const ROW_LINK = `${linkClass} inline-flex min-h-11 items-center`;
export const STAFF_PORTAL = 'https://staff.lasvegasfortransit.org/';

const when = (iso: string) => formatDate(new Date(iso));
export const contactName = (contact: Contact | null | undefined) =>
  (contact?.name ?? '') || t('volunteer.someone');

/** "Questions? Leon Park, Events lead: leon@…" */
export function contactLine(contact: Contact | null, teamName: string | null): Html | null {
  if (!contact?.email || !contact.name) return null;
  const role =
    contact.lead && teamName
      ? t('volunteer.contactLead', { team: teamName })
      : t('volunteer.contactAdmin');
  return html`<p class="mt-5 text-sm">
    ${t('volunteer.contact', { name: contact.name, role })} ${emailLink(contact.email)}
  </p>`;
}

interface Next {
  title: string;
  body: string;
  strong?: string;
  action?: { href: string; label: string };
}
type Step = NonNullable<Volunteering['journey']['step']>;
interface StepFacts {
  data: Volunteering;
  /** Who to ask, by name. */
  name: string;
  /** The day a reply is due, in words. */
  by: string | null;
  /** The role, project or team they applied for. */
  title: string;
  taskTitle: string;
}
const SEE_WORK = () => ({ href: '/join/#team', label: t('volunteer.next.seeWork') });

const NEXT: Record<Step, (facts: StepFacts) => Next> = {
  answer_question: ({ data, name, title }) => ({
    title: t('volunteer.next.questionTitle', { contact: name }),
    body: data.question ? `“${data.question.body}”` : '',
    strong: t('volunteer.next.questionBody', { title }),
    action: {
      href: `/account/applications/?id=${data.journey.applicationId}`,
      label: t('volunteer.next.answer'),
    },
  }),
  reply_application: ({ name, title, by }) => ({
    title: t('volunteer.next.waitingTitle', { contact: name }),
    body: t('volunteer.next.waitingBody', { title, date: by ?? '' }),
  }),
  finish_task: ({ data: { journey, task }, taskTitle }) => ({
    title: taskTitle,
    body: (task?.details ?? '') || t('volunteer.next.taskBody'),
    ...(journey.stepDueOn && {
      strong: t('volunteer.finishBy', { date: formatDay(journey.stepDueOn) }),
    }),
    action: {
      href: `/account/tasks/?id=${journey.taskId}`,
      label: t('volunteer.next.openTask'),
    },
  }),
  confirm_task: ({ name, taskTitle, by }) => ({
    title: t('volunteer.next.checkingTitle', { contact: name }),
    body: t('volunteer.next.checkingBody', { title: taskTitle, date: by ?? '' }),
  }),
  first_task: ({ name, by }) => ({
    title: t('volunteer.next.firstTitle', { contact: name }),
    body: by ? t('volunteer.next.firstBody', { date: by }) : t('volunteer.next.firstBodyNoDate'),
  }),
  next_task: ({ data, name }) => ({
    title: t('volunteer.next.nextTitle', { contact: name }),
    body: t('volunteer.next.againBody', { count: data.journey.tasksDone }),
  }),
  check_in: ({ data }) => ({
    title: t('volunteer.next.againTitle'),
    body: t('volunteer.next.againBody', { count: data.journey.tasksDone }),
    action: SEE_WORK(),
  }),
  suggest_team: () => ({
    title: t('volunteer.next.suggestTitle'),
    body: t('volunteer.next.suggestBody'),
    action: SEE_WORK(),
  }),
  welcome: ({ by }) => ({
    title: t('volunteer.next.welcomeTitle'),
    body: by
      ? t('volunteer.next.welcomeBody', { date: by })
      : t('volunteer.next.welcomeBodyNoDate'),
    action: SEE_WORK(),
  }),
};

/** What the member should do or expect next, in words. */
export function nextStep(data: Volunteering): Next {
  const { journey, contact, task } = data;
  if (journey.step === null)
    return {
      title: data.waiting
        ? t('volunteer.next.leadTitle', { count: data.waiting })
        : t('volunteer.next.leadClear'),
      body: t('volunteer.next.leadBody'),
      action: { href: STAFF_PORTAL, label: t('volunteer.next.leadAction') },
    };
  const application = data.applications.find((entry) => entry.id === journey.applicationId);
  return NEXT[journey.step]({
    data,
    name: contactName(contact),
    by: journey.stepDueAt ? when(journey.stepDueAt) : null,
    title: application?.roleTitle ?? application?.committeeName ?? '',
    taskTitle: task?.title ?? journey.taskTitle ?? '',
  });
}

const CARD = 'bg-primary-container p-6 text-on-primary-container md:p-8';
export function nextStepCard(data: Volunteering): Html {
  const next = nextStep(data);
  const team = data.journey.stepTeamName ?? data.task?.committeeName ?? null;
  return html`<section class="${CARD}" aria-labelledby="next-step">
    <h2 id="next-step" class="text-sm font-bold">${t('volunteer.nextHeading')}</h2>
    <p class="text-headline-sm mt-3 [overflow-wrap:anywhere]">${next.title}</p>
    ${next.body && html`<p class="mt-3 max-w-prose leading-relaxed [overflow-wrap:anywhere]">${next.body}</p>`}
    ${next.strong && html`<p class="mt-3 font-bold">${next.strong}</p>`}
    ${
      next.action &&
      html`<a href="${next.action.href}" class="${buttonClass.primary} mt-6"
        >${next.action.label}</a
      >`
    }
    ${contactLine(data.contact, team)}
  </section>`;
}

/** They are on, or applied to, a project that has no team. */
function onProjectAlone({ journey, applications }: Volunteering): boolean {
  if (journey.projectTitle) return true;
  const applied = applications.find((entry) => entry.id === journey.applicationId);
  return Boolean(applied?.roleTitle && !applied.committeeName);
}

const STEP_CLASS = {
  done: 'border-on-surface font-bold',
  current: 'border-primary font-bold',
  next: 'border-on-surface/20 text-on-surface-variant',
};
const STEP_LABEL = {
  joined: () => t('volunteer.stepJoined'),
  on_team: (data: Volunteering) =>
    t(onProjectAlone(data) ? 'volunteer.stepProject' : 'volunteer.stepTeam'),
  first_task: () => t('volunteer.stepFirstTask'),
  regular: () => t('volunteer.stepRegular'),
};
export function progress(data: Volunteering): Html {
  return html`<ol
    class="mt-8 grid grid-cols-4 gap-2 text-sm"
    aria-label="${t('volunteer.progress')}"
  >
    ${memberSteps(data.journey.stage).map(
      ({ step, state }) =>
        html`<li
          class="border-t-4 pt-2 ${STEP_CLASS[state]}"
          ${state === 'current' && html` aria-current="step"`}
        >
          ${STEP_LABEL[step](data)}${state !== 'next' && html`<span class="sr-only">, ${state === 'done' ? t('volunteer.stepDone') : t('volunteer.stepCurrent')}</span>`}
        </li>`,
    )}
  </ol>`;
}

function fact(label: string, value: Html | string): Html {
  return html`<div>
    <dt class="${META} font-semibold">${label}</dt>
    <dd class="mt-1 font-bold [overflow-wrap:anywhere]">${value}</dd>
  </div>`;
}
function teamCard(team: MemberTeam, discordConnected: boolean): Html {
  const leads = team.details?.contacts.filter((contact) => contact.lead) ?? [];
  const meeting = team.details?.nextMeetingOn
    ? html`${formatDay(team.details.nextMeetingOn)}${team.details.nextMeetingDetails && html`<span class="block font-normal">${team.details.nextMeetingDetails}</span>`}`
    : t('volunteer.noMeeting');
  return html`<div class="bg-surface-container p-6">
    <h3 class="text-title-md">${team.name}</h3>
    <dl class="mt-5 grid gap-5 sm:grid-cols-3">
      ${fact(
        t('volunteer.lead'),
        leads.length > 0
          ? html`${leads.map(
              (lead) =>
                html`<span class="block">${lead.name}</span
                  >${lead.email && html`<span class="block text-sm font-normal">${emailLink(lead.email)}</span>`}`,
            )}`
          : t('volunteer.noLead'),
      )}
      ${fact(t('volunteer.nextMeeting'), meeting)}
      ${fact(
        t('volunteer.chat'),
        discordConnected
          ? t('volunteer.chatConnected')
          : html`<a href="/account/discord/" class="${linkClass}"
              >${t('volunteer.chatConnect')}</a
            >`,
      )}
    </dl>
    <p class="mt-4">
      <a href="/account/leave/team/?team=${team.committeeId}" class="${ROW_LINK} text-sm"
        >${t('volunteer.leaveTeam')}<span class="sr-only">: ${team.name}</span></a
      >
    </p>
  </div>`;
}
export function teamCards(data: Volunteering, discordConnected: boolean): Html {
  return html`<div class="space-y-4">
    ${data.teams.map((team) => teamCard(team, discordConnected))}
  </div>`;
}

export function finishedTasks(data: Volunteering): Html | null {
  const done = data.tasks.filter((task) => task.state === 'done');
  if (done.length === 0) return null;
  return html`<h2 class="text-title-lg">${t('volunteer.tasksHeading')}</h2>
    <ul class="mt-5">
      ${done.map(
        (task) =>
          html`<li class="${ROW}">
            <p class="font-bold">${task.title}</p>
            <p class="${META}">
              ${t('volunteer.taskDone', { date: when(task.doneAt ?? task.assignedAt) })}
            </p>
          </li>`,
      )}
    </ul>`;
}

const LIMIT = 3;
function workRow(opening: Opening): Html {
  const facts = [
    opening.timeEstimate,
    opening.committeeName,
    opening.closesOn && t('volunteer.closes', { date: formatDay(opening.closesOn) }),
  ];
  return html`<li class="${ROW}">
    <div class="min-w-0">
      <p><a href="/join/${opening.slug}/" class="${linkClass}">${opening.title}</a></p>
      <p class="${META} mt-1">${facts.filter(Boolean).join(' · ')}</p>
    </div>
  </li>`;
}
/** Roles and projects, each under its own heading. The member's interests come first. */
export function workLists(data: Volunteering): Html {
  const mine = new Set([...data.interests.teamIds, ...data.teams.map((team) => team.committeeId)]);
  const rank = (opening: Opening) =>
    opening.committeeId !== null && mine.has(opening.committeeId) ? 0 : 1;
  const sorted = [...data.openings].sort((a, b) => rank(a) - rank(b));
  if (sorted.length === 0) return html`<p class="mt-5">${t('volunteer.noWork')}</p>`;
  return html`${VOLUNTEER_LISTS.map(({ kind }) => {
    const entries = sorted.filter((opening) => opening.kind === kind);
    return (
      entries.length > 0 &&
      html`<section class="mt-8" aria-labelledby="work-${kind}">
        <h3 id="work-${kind}" class="text-title-md">${t(`openWork.title.${kind}`)}</h3>
        <p class="${META} mt-1">${t(`openWork.choiceBody.${kind}`)}</p>
        <ul class="mt-4">
          ${entries.slice(0, LIMIT).map(workRow)}
        </ul>
        ${
          entries.length > LIMIT &&
          html`<a href="${listPath(kind)}" class="${ROW_LINK} mt-2"
            >${t(`volunteer.allWork.${kind}`, { count: entries.length })}</a
          >`
        }
      </section>`
    );
  })}`;
}

export function interestSummary(data: Volunteering): Html {
  const { teams, availableHours, ifNeededHours } = data.interests;
  const free = hourSummary(availableHours);
  const maybe = hourSummary(ifNeededHours);
  return html`<p class="mt-5 font-bold">
      ${teams.length > 0 ? teams.map((team) => team.name).join(', ') : t('volunteer.interestsNone')}
    </p>
    ${free && html`<p class="mt-2">${t('volunteer.interestsHours', { hours: free })}</p>`}
    ${maybe && html`<p class="mt-2">${t('volunteer.interestsIfNeeded', { hours: maybe })}</p>`}`;
}

function switchRow(row: { title: string; body: string; action: string; label: string }): Html {
  return html`<li class="${ROW}">
    <div class="min-w-0">
      <p class="font-bold">${row.title}</p>
      <p class="${META} mt-1 [overflow-wrap:anywhere]">
        <!--email_off-->${row.body}<!--/email_off-->
      </p>
    </div>
    <form method="post" action="/account/contact/">
      <input type="hidden" name="action" value="${row.action}" />
      <button type="submit" class="${ROW_LINK} cursor-pointer">
        ${row.label}<span class="sr-only">: ${row.title}</span>
      </button>
    </form>
  </li>`;
}
export function contactRows(home: AccountHome): Html {
  const { person, newsletterOn, mayCall } = home.view;
  const calls = person.phone
    ? switchRow({
        title: t('volunteer.calls'),
        body: mayCall
          ? t('volunteer.callsOn', { phone: formatPhone(person.phone) })
          : t('volunteer.callsOff'),
        action: mayCall ? 'calls_off' : 'calls_on',
        label: mayCall ? t('volunteer.turnOff') : t('volunteer.turnOn'),
      })
    : html`<li class="${ROW}">
        <div class="min-w-0">
          <p class="font-bold">${t('volunteer.calls')}</p>
          <p class="${META} mt-1">${t('volunteer.callsNoPhone')}</p>
        </div>
        <a href="/account/phone/" class="${ROW_LINK}">${t('volunteer.addPhone')}</a>
      </li>`;
  return html`<ul class="mt-5">
    ${switchRow({
      title: t('volunteer.newsletter'),
      body: newsletterOn
        ? t('volunteer.newsletterOn', { email: person.email ?? '' })
        : t('volunteer.newsletterOff'),
      action: newsletterOn ? 'newsletter_off' : 'newsletter_on',
      label: newsletterOn ? t('volunteer.turnOff') : t('volunteer.turnOn'),
    })}
    ${calls}
  </ul>`;
}
