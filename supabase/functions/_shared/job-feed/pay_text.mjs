// pay_text.mjs (1-1): the pay a company wrote in its posting but not in the pay field. payIn(text) -> { min, max, unit } or null.
// This is the company's own number and shown as such, so only what is certain counts: an amount with its unit ("$22 - $26 per hour") or with a word for pay before it ("Salary: $80,000 - $90,000").
// Bonuses, differentials, budgets, tips, mileage and "up to" prizes are not pay. Two different pays in one posting (levels, cities): not certain, null.
const N = String.raw`\$ ?(\d{1,3}(?:,\d{3})+|\d+)(\.\d{1,3})? ?(k\b)?`, U = String.raw`(?: ?(?:usd|\+|\*))*(?: ?\(?(?:per|an|a|/|each|-|paid)?[ -]?(hour(?:ly)?|hr|hrs|h\b|year(?:ly)?|yr|annum|annual(?:ly)?|week(?:ly)?|wk|month(?:ly)?|mo\b|day|daily)\b\)?)?`;
const FIND = new RegExp(N + U + String.raw`(?: ?(?:-|–|—|to|and|through|up to) ?(?:up to )?\$? ?(\d{1,3}(?:,\d{3})+|\d+)(\.\d{1,3})? ?(k\b)?(?!\d|,\d|%)` + U + ')?', 'gi');
const UNIT = (w) => (!w ? null : /^h/i.test(w) ? 'hour' : /^(y|a)/i.test(w) ? 'year' : /^w/i.test(w) ? 'week' : /^m/i.test(w) ? 'month' : 'day');
const FAIR = { hour: [7.25, 400], day: [60, 3000], week: [300, 10000], month: [1250, 50000], year: [15080, 900000] };
const LABEL = /\b(salar(y|ies)|pay|paid|paying|wages?|compensation|comp|rate|rates|earn|earnings|hourly|base|hiring range|range)\b/i;
const NOT = /\b(bonus(es)?|sign[- ]?on|signing|referr?al|reimburs\w*|stipends?|differentials?|allowance|incentives?|commissions?|tips|gratuit\w*|ote|on[- ]target|tuition|401|match|budgets?|revenue|sales of|million|billion|deductible|discounts?|gift|award(s|ed)?|prize|grants?|loans?|insurance|coverage|savings|worth|valued?|assets|fees?|fundrais\w*|donat\w*|increase|raise|additional|extra|premium|overtime|ot|mileage|per mile|cpm|relocation|retention|perks?|total (target )?(cash|comp\w*|earnings|rewards)|potential|average[sd]?|minimum wage|visit|per case|per unit|contract value|portfolio|credit|threshold|exempt)\b/i;
const AFTER = /^[ ,.)(]{0,3}(?:in |of |for |as |a |an |per |each )?(?:million|billion|m\b|mm\b|b\b|bonus|sign|referral|differential|extra|more|additional|increase|raise|stipend|off\b|in (?:tuition|revenue|sales|bonus)|worth|mile|visit|case|unit|toward|commission|ote|annual (?:bonus|stipend|allowance)|shift diff|(?:weekly |monthly |annual )?(?:gross|potential)|during (?:the )?training|while (?:in )?training)/i;
const num = (a, b, k) => +(a.replace(/,/g, '') + (b || '')) * (k ? 1000 : 1);
export function payIn(text) {
  const t = String(text || '').replace(/[\s\u00a0]+/g, ' ').replace(/\$ ?(\d{2,3})\.(\d{3})\b(?!\d)/g, '$$$1,$2'), found = []; if (!/\$ ?\d/.test(t) || /\bCAD\b|C\$|A\$|\bAUD\b/.test(t)) return null;
  for (const m of t.matchAll(FIND)) {
    const before = t.slice(Math.max(0, m.index - 100), m.index), near = before.split(/[.!?;•|¦](?=\s)|\s{2}/).pop().slice(-70), after = t.slice(m.index + m[0].length, m.index + m[0].length + 40), range = m[5] !== undefined;
    let a = num(m[1], m[2], m[3]), b = range ? num(m[5], m[6], m[7]) : null; if (range && m[7] && !m[3] && a < 1000) a *= 1000;
    let unit = UNIT(m[8]) || UNIT(m[4]); const label = LABEL.test(near), last = near.match(new RegExp(NOT.source, 'gi'));
    if (AFTER.test(after) || (last && near.lastIndexOf(last[last.length - 1]) > near.search(/\b(salary|pay|hourly|wage|base|compensation|rate)\b[^a-z]*(range|rate|scale)?[^a-z]*$/i))) continue;
    if (!unit) { if (!label) continue; if (a >= 20000 && (b === null || b >= 20000)) unit = /\b(month|week)ly\b/i.test(near) ? null : 'year'; else if (/\bhour(ly)?\b/i.test(near) || (range && a >= 10 && b <= 120 && /\b(pay|rate|wage|compensation|salary)\b/i.test(near))) unit = a <= 400 ? 'hour' : null; else if (!range && a >= 10 && a < 100 && /\b(pay|rate|wage|starting at|starts at|base pay)\b[ :]*(range|rate)?[ :]*(is|of|at)?[ :]*$/i.test(near)) unit = 'hour'; if (!unit) continue; }
    const fair = (v) => v >= FAIR[unit][0] && v <= FAIR[unit][1]; if (!fair(a) || (b !== null && (!fair(b) || b < a || b > a * 3))) continue; if (!range && !label && !/^\s*$|[:\-–]\s*$/.test(near)) { if (!/\b(at|from|up to|for|is|offer\w*|start\w*)\s*$/i.test(near)) continue; }
    const top = !range && /\b(up to|as much as|max(imum)?( of)?)\s*$/i.test(near), from = !range && (/\b(from|start\w*( at| from)?|at least|min(imum)?( of)?( rate| pay| salary| wage)?( is)?)\s*:?\s*$/i.test(near) || /^ ?(\+|and up|or more)/i.test(after)); if (top && !/\b(salary|pay|rate|wages?|compensation|earn|hourly)\b/i.test(near)) continue; found.push({ min: top ? null : a, max: range ? b : top || !from ? a : null, unit });
  }
  if (!found.length) return null; const key = (p) => [p.min, p.max, p.unit].join(), one = [...new Map(found.map((p) => [key(p), p])).values()]; if (one.length === 1) return one[0];
  // said twice, once in another unit or as a part of the range: still one pay
  const Y = { hour: 2080, day: 260, week: 52, month: 12, year: 1 }, wide = one.slice().sort((x, y) => ((y.max ?? y.min) - (y.min ?? y.max)) * Y[y.unit] - ((x.max ?? x.min) - (x.min ?? x.max)) * Y[x.unit])[0]; if (wide.min === null || wide.max === null) return null;
  return one.every((p) => [p.min, p.max].every((v) => v === null || (v * Y[p.unit] >= wide.min * Y[wide.unit] * .98 && v * Y[p.unit] <= wide.max * Y[wide.unit] * 1.02))) ? wide : null;
}
