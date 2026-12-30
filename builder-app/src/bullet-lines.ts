const lead = /^\s*(?:[-*\u2022\u25aa\u25e6\u2023\u00b7\u2013\u2014]|\d{1,2}[.)])\s+/;

/** What one bullet box holds after a key or a paste. Every line is its own bullet: Enter starts the next one, pasted lines lose their own
 * dots, dashes and numbers. `row` and `at` say where the cursor belongs. Read from the text, not from the Enter key, so phone keyboards,
 * voice typing and pasting work the same way. */
export function splitBullet(value: string, cursor = value.length) {
  if (!/[\r\n]/.test(value)) return { lines: [value], row: 0, at: cursor };
  const before = value.slice(0, cursor).split(/\r\n?|\n/).length - 1;
  const raw = value.split(/\r\n?|\n/);
  // one Enter keeps the empty line it makes; empty lines inside a longer paste are only space
  const rows = raw
    .map((line, i) => ({ line: raw.length > 1 ? line.replace(lead, "") : line, i }))
    .filter(({ line, i }) => raw.length === 2 || line.trim() || i === before);
  if (rows.every(({ line }) => !line.trim())) return { lines: [""], row: 0, at: 0 };
  const row = Math.max(0, rows.findIndex(({ i }) => i === before));
  const start = value.slice(0, cursor).split(/\r\n?|\n/).at(-1)!.length;
  const lost = raw[before].length - rows[row].line.length;
  return {
    lines: rows.map(({ line }) => line),
    row,
    at: Math.min(rows[row].line.length, Math.max(0, start - lost)),
  };
}

const onlyList = /^<ul>(?:<li><p>[^<]*<\/p><\/li>)+<\/ul>(?:<ul>(?:<li><p>[^<]*<\/p><\/li>)+<\/ul>|<p>[^<]*<\/p>)+$/;

/** Until 12-30, Enter inside a bullet saved the next lines as plain text under the list. This makes each of them a bullet again.
 * Anything else (a list with an introduction, bold words, links) is left exactly as it is. */
export function mendBullets(html: string): string {
  if (!onlyList.test(html)) return html;
  const lines = [...html.matchAll(/<p>([^<]*)<\/p>/g)].map((match) => match[1].trim()).filter(Boolean);
  return `<ul>${lines.map((line) => `<li><p>${line}</p></li>`).join("")}</ul>`;
}
