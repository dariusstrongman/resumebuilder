// link-reader/text.ts: other people's HTML in, plain text out. Nothing from a page is ever returned as HTML, run, or treated as an instruction.
import { DOMParser, type Element, type HTMLDocument, type Node } from "@b-fuze/deno-dom";
import { Readability } from "@mozilla/readability";

export function parse(html: string): HTMLDocument {
  if (weight(html) === "too much") throw new Error("too much");
  return new DOMParser().parseFromString(html, "text/html");
}

// A small file can unfold into a huge or very deep tree (thousands of nested tags, or unclosed <b>s that every later paragraph repeats) and
// keep a parser busy for minutes. This one pass over the tags, before any parsing, says no to those; real pages stay far below.
const INLINE = new Set(["a", "b", "big", "code", "em", "font", "i", "nobr", "s", "small", "strike", "strong", "tt", "u"]);
const ALONE = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr", "p", "li", "dt", "dd", "td", "th", "tr", "tbody", "thead", "tfoot", "option", "optgroup", "colgroup", "path", "circle", "rect", "line", "polygon", "use", "stop", "html", "head", "body"]);
export function weight(html: string): number | "too much" {
  const open = new Map<string, number>(), tag = /<(\/?)([a-z][a-z0-9:-]{0,30})/gi;
  let deep = 0, most = 0, inline = 0, nodes = 0;
  for (let m = tag.exec(html); m; m = tag.exec(html)) {
    const name = m[2].toLowerCase(), shut = !!m[1];
    if (!shut && (name === "script" || name === "style")) {
      const end = html.indexOf("</" + m[2], tag.lastIndex);
      if (end < 0) break;
      tag.lastIndex = end + 2 + name.length; continue;
    }
    if (!shut) nodes += 1 + inline;
    if (nodes > 400_000 || deep > 1500) return "too much";
    if (ALONE.has(name)) continue;
    const n = open.get(name) || 0;
    if (shut) { if (n) { open.set(name, n - 1); deep--; if (INLINE.has(name)) inline--; } }
    else { open.set(name, n + 1); most = Math.max(most, ++deep); if (INLINE.has(name)) inline++; }
  }
  return most;
}

const SKIP = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "SVG", "IFRAME", "OBJECT", "CANVAS", "VIDEO", "AUDIO", "SELECT", "TEXTAREA", "INPUT", "BUTTON", "HEAD", "DIALOG"]);
const BLOCK = new Set(["P", "DIV", "SECTION", "ARTICLE", "MAIN", "HEADER", "FOOTER", "ASIDE", "UL", "OL", "DL", "DT", "DD", "TABLE", "TR", "H1", "H2", "H3", "H4", "H5", "H6", "BLOCKQUOTE", "PRE", "FORM", "FIELDSET", "HR", "ADDRESS", "FIGURE", "DETAILS", "SUMMARY"]);
const ROOMY = new Set(["P", "UL", "OL", "H1", "H2", "H3", "H4", "H5", "H6", "TABLE", "BLOCKQUOTE", "PRE", "SECTION", "ARTICLE"]);

// Text a person cannot see on the page does not belong in what we hand them.
export function unseen(e: Element): boolean {
  if (e.hasAttribute("hidden")) return true;
  const s = (e.getAttribute("style") || "").toLowerCase().replace(/\s+/g, "");
  return !!s && (/display:none|visibility:hidden|opacity:0(?:\.0+)?(?:;|!|$)|font-size:0(?:px|pt|em|rem|%)?(?:;|!|$)/.test(s) || /(?:left|top|text-indent):-\d{3,}/.test(s));
}

export function textOf(root: Node): string {
  let out = "";
  const walk = (n: Node, pre: boolean) => {
    if (n.nodeType === 3) { out += pre ? n.nodeValue || "" : (n.nodeValue || "").replace(/\s+/g, " "); return; }
    if (n.nodeType !== 1 && n.nodeType !== 9 && n.nodeType !== 11) return;
    const e = n as Element, tag = (e.tagName || "").toUpperCase();
    if (SKIP.has(tag) || (n.nodeType === 1 && unseen(e))) return;
    if (tag === "BR") { out += "\n"; return; }
    const edge = tag === "LI" ? "\n" : ROOMY.has(tag) ? "\n\n" : BLOCK.has(tag) ? "\n" : "";
    out += edge;
    if (tag === "LI") out += "- ";
    if (tag === "TD" || tag === "TH") out += " ";
    for (const c of Array.from(n.childNodes) as Node[]) walk(c, pre || tag === "PRE");
    out += edge;
  };
  walk(root, false);
  return tidy(out);
}

// Control, zero-width, direction-changing and "tag" characters can hide words from the person who checks the text.
export function tidy(s: string): string {
  return s.normalize("NFC")
    // deno-lint-ignore no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180b-\u180e\u200b-\u200f\u202a-\u202e\u2060-\u206f\u3164\ufe00-\ufe0f\ufeff\uffa0\ufff0-\ufffd]/g, "")
    .replace(/[\u{e0000}-\u{e0fff}]/gu, "")
    .replace(/\r\n?|\u2028|\u2029/g, "\n").replace(/[\t \u00a0\u2000-\u200a\u202f\u205f\u3000]+/g, " ")
    .split("\n").map((l) => l.trim()).join("\n")
    .replace(/^- *\n+(?=\S)/gm, "- ").replace(/^-$/gm, "").replace(/\n{3,}/g, "\n\n")
    .replace(/(^- .*)\n\n(?=- )/gm, "$1\n").trim();
}
export const line = (s: unknown, max = 200): string => {
  const t = typeof s === "string" || typeof s === "number" ? tidy(String(s)).replace(/\s+/g, " ") : "";
  return t.length > max ? t.slice(0, max).trimEnd() : t;
};

const TAGGED = /<\/?[a-z][a-z0-9]*(?:\s[^<>]*)?\/?>/i;
// A description is HTML, HTML written as entities (once or twice), or plain text. Say which by looking.
export function htmlText(s: unknown): string {
  let t = typeof s === "string" ? s : Array.isArray(s) ? s.filter((x) => typeof x === "string").join("\n") : "";
  for (let i = 0; i < 2 && !TAGGED.test(t) && /&(?:lt|amp|#60|#x3c);/i.test(t); i++) {
    t = t.replace(/&(?:lt|#60|#x3c);/gi, "<").replace(/&(?:gt|#62|#x3e);/gi, ">").replace(/&(?:quot|#34);/gi, '"').replace(/&(?:#39|apos);/gi, "'").replace(/&amp;/gi, "&");
  }
  if (!t) return "";
  if (!TAGGED.test(t)) t = /&[a-z#0-9]+;/i.test(t) ? parse("<pre>" + t.replace(/</g, "&lt;") + "</pre>").body!.textContent : t;
  else return textOf(parse(t).body!);
  return tidy(t);
}

export function meta(doc: HTMLDocument, ...names: string[]): string {
  for (const n of names) {
    const v = line(doc.querySelector(`meta[property="${n}"],meta[name="${n}"]`)?.getAttribute("content"), 300);
    if (v) return v;
  }
  return "";
}

// The words nearly every posting has, whatever the trade. Used only to tell a posting from another kind of page.
const MARKS = [
  /\b(?:responsibilit|duties|what you.ll do|you will|aufgaben|missions|funciones)/, /\b(?:requirement|qualification|what you.ll need|what you bring|skills|profil\b|requisitos|must have)/,
  /\bexperience\b|erfahrung|\bexp[ée]rience\b|\bexperiencia\b/, /\b(?:benefits|401\(?k|paid time off|pto\b|insurance|wir bieten|avantages|beneficios)/,
  /\b(?:equal (?:employment )?opportunity|accommodation|eeo\b|m\/w\/d|w\/m\/d|h\/f\b)/, /\b(?:apply|application|bewerb|postuler|candidat)/,
  /\b(?:full|part)[- ]time\b|\bvollzeit|unbefristet|\btemps plein\b|\bcdi\b/, /\b(?:salary|compensation|per hour|hourly|pay range|gehalt|salaire)/,
  /\b(?:the role|this role|the position|this position|about the job|job description|the team)\b/, /\b(?:degree|diploma|years of|certification|license|dipl[oô]me|titulaci[oó]n)\b|ausbildung|studium/,
];
export const jobness = (text: string): number => { const t = text.slice(0, 40_000).toLowerCase(); return MARKS.reduce((n, m) => n + (m.test(t) ? 1 : 0), 0); };

// The page's main text. Mozilla's Readability (Apache-2.0) first; the biggest marked-up main part when it finds too little.
export function mainText(html: string): string {
  const doc = parse(html);
  for (const e of Array.from(doc.querySelectorAll("script,style,noscript,template,svg,iframe,nav,dialog,[hidden],[style]")) as Element[]) {
    if (e.tagName !== "BODY" && (!e.hasAttribute("style") || unseen(e) || SKIP.has(e.tagName))) e.remove();
  }
  let own = "", exact = false;
  for (const at of ['[itemprop="description"]', "#job-description,#jobDescription", ".job-description,.jobDescription,.job__description,.job-details,.posting", "main", '[role="main"]']) {
    const spot = doc.querySelector(at), t = spot ? textOf(spot) : "";
    if (t.length >= 400 && jobness(t) >= 3) { own = t; exact = !/main/.test(at); break; }
  }
  let read = "";
  const deep = weight(html);
  if (typeof deep === "number" && deep < 250) try {
    // deno-lint-ignore no-explicit-any
    const got = new Readability(doc as any, { maxElemsToParse: 12_000, charThreshold: 300 }).parse();
    if (got?.content) read = textOf(parse(got.content).body!);
  } catch { /* too large or too odd a page: what we have is what we have */ }
  return exact || own.length > read.length * 1.3 && jobness(own) >= jobness(read) ? own : read || own;
}
