/// <reference types="@cloudflare/workers-types" />

// Fills the account page's applications (one row each, with Withdraw for waiting ones) and the
// teams taking new members. Values from the database are escaped; class lists match
// src/components/app/styles.ts.

import { formatDate, t } from '@lasvegasfortransit/platform-core/messages';
import { escapeHtml } from '@lasvegasfortransit/platform-integrations/email';
import type {
  MemberApplication,
  OpenCommittee,
} from '@lasvegasfortransit/platform-storage/committee-applications';

const ROW =
  'grid gap-x-6 gap-y-2 border-t border-on-surface/15 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center';
const META = 'text-sm';
const LINK = 'font-bold underline underline-offset-4 decoration-2 decoration-primary';
// Withdraw reads like the row's other actions ("Ask to join"): a text button
// with the full 44px target, not a boxed button competing with the row.
const TEXT_BUTTON = `${LINK} inline-flex min-h-11 items-center text-sm cursor-pointer`;

export interface GetInvolved {
  applications: MemberApplication[];
  committees: OpenCommittee[];
  onCommittees: Set<string>;
  /** Teams that members join right away, without a reply first. */
  instant: Set<string>;
}

function day(iso: string): string {
  return formatDate(new Date(iso));
}

interface Step {
  label: string;
  detail: string;
  state: 'done' | 'current' | 'next';
}

// Sent, then the lead's review, then the decision. A withdrawn application
// keeps its one-line status instead.
function applicationSteps(application: MemberApplication): Step[] {
  const sent: Step = {
    label: t('applications.stepSent'),
    detail: day(application.submittedAt),
    state: 'done',
  };
  if (application.state === 'submitted')
    return [
      sent,
      {
        label: t('applications.stepReview'),
        detail: application.waitingOnApplicant
          ? t('applications.answerNow')
          : t('applications.replyBy', { date: day(application.replyBy) }),
        state: 'current',
      },
      { label: t('applications.stepDecision'), detail: '', state: 'next' },
    ];
  const decided = day(application.decidedAt ?? application.submittedAt);
  return [
    sent,
    { label: t('applications.stepReview'), detail: '', state: 'done' },
    {
      label:
        application.state === 'accepted'
          ? t('applications.stepAccepted')
          : t('applications.stepDeclined'),
      detail: decided,
      state: 'done',
    },
  ];
}

const STEP_CLASS: Record<Step['state'], string> = {
  done: 'border-on-surface',
  current: 'border-primary',
  next: 'border-on-surface/20 text-on-surface-variant',
};

export function stepper(application: MemberApplication): string {
  const items = applicationSteps(application).map((step) => {
    const status =
      step.state === 'next'
        ? ''
        : step.state === 'done'
          ? t('applications.stepDone')
          : t('applications.stepCurrent');
    return `<li class="border-t-4 pt-2 ${STEP_CLASS[step.state]}"${step.state === 'current' ? ' aria-current="step"' : ''}><span class="block font-bold">${escapeHtml(step.label)}</span>${
      step.detail ? `<span class="block">${escapeHtml(step.detail)}</span>` : ''
    }${status ? `<span class="sr-only">, ${escapeHtml(status)}</span>` : ''}</li>`;
  });
  return `<ol class="${META} mt-3 grid max-w-md grid-cols-3 gap-2" aria-label="${escapeHtml(t('applications.progress'))}">${items.join('')}</ol>`;
}

/** What the application is for: the role, or the team for an ask to join. */
export function applicationTitle(application: MemberApplication): string {
  return application.roleTitle ?? application.committeeName ?? '';
}

function applicationRow(application: MemberApplication): string {
  const title = escapeHtml(applicationTitle(application));
  const team =
    application.roleTitle && application.committeeName
      ? ` <span class="font-normal">· ${escapeHtml(application.committeeName)}</span>`
      : '';
  const note =
    application.decisionNote && application.state !== 'withdrawn'
      ? `<p class="${META} mt-1">“${escapeHtml(application.decisionNote)}”</p>`
      : '';
  const target = { title: applicationTitle(application) };
  const conversation = `<a href="/account/applications/?id=${encodeURIComponent(application.id)}" class="${TEXT_BUTTON}">${escapeHtml(
    application.waitingOnApplicant ? t('applications.answerNow') : t('applications.conversation'),
  )}<span class="sr-only"> ${escapeHtml(t('applications.conversationFor', target))}</span></a>`;
  const withdraw =
    application.state === 'submitted'
      ? `<form method="post" action="/account/applications/withdraw/"><input type="hidden" name="id" value="${escapeHtml(application.id)}" /><button type="submit" class="${TEXT_BUTTON}">${escapeHtml(t('applications.withdraw'))}<span class="sr-only"> ${escapeHtml(t('applications.withdrawFor', target))}</span></button></form>`
      : '';
  const closed = application.decidedAt ?? application.submittedAt;
  const status =
    application.state === 'withdrawn'
      ? `<p class="${META}">${escapeHtml(
          application.closedReason === 'left_lvbt'
            ? t('applications.closedLeft', { date: day(closed) })
            : t('applications.withdrawn', { date: day(closed) }),
        )}</p>`
      : stepper(application);
  const ended = application.endedAt
    ? `<p class="${META} mt-3">${escapeHtml(t('applications.ended', { date: day(application.endedAt) }))}</p>`
    : '';
  return `<li class="${ROW}"><div class="min-w-0"><p class="font-bold">${title}${team}</p>${status}${ended}${note}</div><div class="flex flex-wrap gap-x-6 sm:flex-col sm:items-end sm:self-start">${conversation}${withdraw}</div></li>`;
}

function teamRow(committee: OpenCommittee, data: GetInvolved): string {
  const details = [committee.timeCommitment, committee.description].filter(Boolean).join(' · ');
  const pending = data.applications.find(
    (application) =>
      application.state === 'submitted' &&
      application.roleSlug === null &&
      application.committeeId === committee.id,
  );
  const action = data.onCommittees.has(committee.id)
    ? `<p class="${META}">${escapeHtml(t('applications.onTeam'))}</p>`
    : pending
      ? `<p class="${META}">${escapeHtml(
          t('applications.pendingTeam', {
            date: day(pending.submittedAt),
            due: day(pending.replyBy),
          }),
        )}</p>`
      : data.instant.has(committee.id)
        ? `<form method="post" action="/account/teams/join/"><input type="hidden" name="team" value="${escapeHtml(committee.id)}" /><button type="submit" class="${TEXT_BUTTON}">${escapeHtml(t('volunteer.joinNow'))}<span class="sr-only">: ${escapeHtml(committee.name)}</span></button></form>`
        : `<a href="/account/apply/?team=${encodeURIComponent(committee.id)}" class="${TEXT_BUTTON}">${escapeHtml(t('applications.askToJoin'))}<span class="sr-only">: ${escapeHtml(committee.name)}</span></a>`;
  return `<li class="${ROW}"><div class="min-w-0"><p class="font-bold">${escapeHtml(committee.name)}</p>${
    details ? `<p class="${META}">${escapeHtml(details)}</p>` : ''
  }</div>${action}</li>`;
}

function fillList(html: string): HTMLRewriterElementContentHandlers {
  return {
    element(element) {
      element.setInnerContent(html, { html: true });
    },
  };
}

export function fillGetInvolved(rewriter: HTMLRewriter, data: GetInvolved): HTMLRewriter {
  let filled = rewriter;
  if (data.applications.length > 0)
    filled = filled.on(
      '[data-slot="applications-list"]',
      fillList(data.applications.map(applicationRow).join('')),
    );
  if (data.committees.length > 0)
    filled = filled.on(
      '[data-slot="teams-list"]',
      fillList(data.committees.map((committee) => teamRow(committee, data)).join('')),
    );
  return filled;
}
