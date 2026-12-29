const LINK_PATTERN =
  /(\b(?:https?|ftp):\/\/[-A-Z0-9+&@#/%?=~_|!:,.;]*[-A-Z0-9+&@#/%=~_|])|(\bwww\.[^\s<>"'`]*[^\s<>"'`.,;:!?)])|(\b[\w.+-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)*\.[A-Z]{2,})/gi;

// `&` is left alone: the backend stores messages containing tags already escaped,
// and an entity cannot close an attribute or open a tag.
function escapeMarkup(text: string): string {
  return text
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/\n/g, '<br>');
}

/**
 * Escape a message and turn its URLs and email addresses into links.
 *
 * Links are found in a single pass over the raw text. Running one replacement
 * after another would match again inside the href attributes already produced.
 */
export function linkify(text: string): string {
  let html = '';
  let position = 0;
  for (const match of text.matchAll(LINK_PATTERN)) {
    const [link, url, www] = match;
    const label = escapeMarkup(link);
    html += escapeMarkup(text.slice(position, match.index));
    if (url || www) {
      const href = url ? label : `http://${label}`;
      html += `<a href="${href}" class="bubble-link" target="_blank" rel="noopener noreferrer">${label}</a>`;
    } else {
      html += `<a href="mailto:${label}" class="bubble-link">${label}</a>`;
    }
    position = match.index + link.length;
  }
  return html + escapeMarkup(text.slice(position));
}
