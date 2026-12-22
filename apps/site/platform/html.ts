// HTML written on request. Everything put into the template is escaped unless it is HTML that
// was itself made here, so a name or a note can never become markup.
import { escapeHtml } from '@lasvegasfortransit/platform-integrations/email';

export class Html {
  constructor(readonly text: string) {}
  toString(): string {
    return this.text;
  }
}
type Part = Html | string | number | null | undefined | false | Part[];

function render(part: Part): string {
  if (part === null || part === undefined || part === false) return '';
  if (Array.isArray(part)) return part.map(render).join('');
  return part instanceof Html ? part.text : escapeHtml(String(part));
}
export function html(strings: TemplateStringsArray, ...parts: Part[]): Html {
  return new Html(
    strings.reduce(
      (text, piece, index) => text + piece + (index < parts.length ? render(parts[index]) : ''),
      '',
    ),
  );
}

/** An email address Cloudflare must not hide from people without JavaScript. */
export function emailLink(email: string): Html {
  return html`<!--email_off--><a
      href="mailto:${email}"
      class="font-bold underline underline-offset-4 decoration-2 decoration-primary [overflow-wrap:anywhere]"
      >${email}</a
    ><!--/email_off-->`;
}

/** Put HTML into a slot and show it. */
export function showHtml(content: Html): HTMLRewriterElementContentHandlers {
  return {
    element(element) {
      element.setInnerContent(content.text, { html: true });
      element.removeAttribute('hidden');
    },
  };
}
