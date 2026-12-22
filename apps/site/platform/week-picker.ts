/// <reference types="@cloudflare/workers-types" />

// Marks the saved hours in the week picker (src/components/account/WeekPicker.astro).
export function checkValues(
  rewriter: HTMLRewriter,
  chosen: { availableHours: readonly string[]; ifNeededHours: readonly string[] },
): HTMLRewriter {
  const check = (values: readonly string[]): HTMLRewriterElementContentHandlers => ({
    element(element) {
      if (values.includes(element.getAttribute('value') ?? '')) element.setAttribute('checked', '');
    },
  });
  return rewriter
    .on('input[name="hours"]', check(chosen.availableHours))
    .on('input[name="if_needed"]', check(chosen.ifNeededHours));
}
