// The text of a listing: paragraphs, "## " headings, "- " lists, **bold** and
// [links](https://…). Anything else is shown as it was typed, never as markup.
import { html, type Html } from './html';

const LINK_CLASS = 'font-bold underline underline-offset-4 decoration-2 decoration-primary';
const INLINE = /\*\*([^*]+)\*\*|\[([^\]]+)\]\((https:\/\/[^\s)]+|\/[^\s)]*)\)/g;

function inline(text: string): Html {
  const parts: (Html | string)[] = [];
  let at = 0;
  for (const match of text.matchAll(INLINE)) {
    parts.push(text.slice(at, match.index));
    parts.push(
      match[1]
        ? html`<strong>${match[1]}</strong>`
        : html`<a href="${match[3]}" class="${LINK_CLASS}">${match[2]}</a>`,
    );
    at = match.index + match[0].length;
  }
  parts.push(text.slice(at));
  return html`${parts}`;
}

export function openingMarkdown(source: string): Html {
  const blocks = source.replaceAll('\r\n', '\n').split(/\n{2,}/);
  return html`${blocks.map((block) => {
    const lines = block.split('\n').filter((line) => line.trim());
    if (lines.length === 0) return null;
    const heading = /^## (.+)$/.exec(lines[0] ?? '');
    const rest = heading ? lines.slice(1) : lines;
    const list = rest.length > 0 && rest.every((line) => line.startsWith('- '));
    return html`${heading?.[1] && html`<h2>${inline(heading[1])}</h2>`}${
      list
        ? html`<ul>
            ${rest.map((line) => html`<li>${inline(line.slice(2))}</li>`)}
          </ul>`
        : rest.length > 0 && html`<p>${inline(rest.join(' '))}</p>`
    }`;
  })}`;
}
