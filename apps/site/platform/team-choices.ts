// The checkboxes for teams a member would like to help, used when joining and in the account.
import { html, type Html } from './html';

const CARD =
  'flex cursor-pointer items-start gap-3 border border-outline bg-surface-container p-4 has-[:checked]:border-primary-ink has-[:checked]:bg-primary-container has-[:checked]:text-on-primary-container';

export function teamChoices(
  teams: readonly { id: string; name: string; description: string }[],
  chosen: readonly string[],
): Html {
  return html`${teams.map(
    (team) =>
      html`<label class="${CARD}">
        <input
          type="checkbox"
          name="teams"
          value="${team.id}"
          class="mt-1 size-5 shrink-0 accent-primary"
          ${chosen.includes(team.id) && html` checked`}
        />
        <span
          ><span class="block font-bold">${team.name}</span
          >${team.description && html`<span class="mt-1 block text-sm">${team.description}</span>`}</span
        >
      </label>`,
  )}`;
}
