// Leaves out the few lines of a posting that never help a resume: tracking tags, job ID lines, "Learn more" labels, the same long
// paragraph twice, and the other places' rows of a pay table. Everything here is a narrow match on purpose. In doubt, a line stays.
const STATES = { AL: 'alabama', AK: 'alaska', AZ: 'arizona', AR: 'arkansas', CA: 'california', CO: 'colorado', CT: 'connecticut', DE: 'delaware', DC: 'district of columbia', FL: 'florida', GA: 'georgia', HI: 'hawaii', ID: 'idaho', IL: 'illinois', IN: 'indiana', IA: 'iowa', KS: 'kansas', KY: 'kentucky', LA: 'louisiana', ME: 'maine', MD: 'maryland', MA: 'massachusetts', MI: 'michigan', MN: 'minnesota', MS: 'mississippi', MO: 'missouri', MT: 'montana', NE: 'nebraska', NV: 'nevada', NH: 'new hampshire', NJ: 'new jersey', NM: 'new mexico', NY: 'new york', NC: 'north carolina', ND: 'north dakota', OH: 'ohio', OK: 'oklahoma', OR: 'oregon', PA: 'pennsylvania', RI: 'rhode island', SC: 'south carolina', SD: 'south dakota', TN: 'tennessee', TX: 'texas', UT: 'utah', VT: 'vermont', VA: 'virginia', WA: 'washington', WV: 'west virginia', WI: 'wisconsin', WY: 'wyoming' };
const TAG = /(^|\s)#(?:LI-(\w+)|(?:LI|IND)\b|(?:IND|ZR)-?\w*\d\w*|J-\d+-\w+|LinkedIn|Indeed|ZipRecruiter|Glassdoor)(?=[\s,;.]|$)/g;
const ID_LABEL = '(?:job|req(?:uisition)?|posting|vacancy|position)\\s*(?:id|number|no\\.?|#|code|ref(?:erence)?(?: number)?)(?: number)?';
const CODE = '#?[A-Z]{0,6}[-_ ]?(?=[\\w/.-]*\\d)[\\w/.-]{2,24}';
const ID_LINE = new RegExp(`^(?:- )?${ID_LABEL}\\s*[:#-]?\\s*${CODE}$`, 'i');
const ID_ALONE = new RegExp(`^(?:- )?${ID_LABEL}:?$`, 'i');
const ID_VALUE = /^#?(?=\S*\d)[\w/-]{3,24}$/;
const LABEL = /^(?:learn more|read more|show (?:more|less)|see (?:more|less))$/i;
const RANGE = /[$\u20ac\u00a3]\s?\d[\d,.]*\s?k?(?:\s?(?:\/|per|an?)\s?\w+)?\s*(?:-|\u2013|\u2014|to)\s*[$\u20ac\u00a3]?\s?\d[\d,.]*\s?k?/i;
const NOT_PLACE = /shift|night|weekend|evening|overtime|bonus|level|grade|senior|junior|lead|certif|licens|experience|degree/i;

const flat = (text) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

function statesIn(text) {
  const words = ' ' + flat(text) + ' ';
  return Object.keys(STATES).filter((code) => new RegExp(`\\b${code}\\b`).test(text) || words.includes(` ${STATES[code]} `));
}

function payRows(lines, place) {
  const here = statesIn(place);
  if (!here.length) return new Set();
  const out = new Set();
  const isRow = (line) => line.length <= 160 && RANGE.test(line) && !NOT_PLACE.test(line) && statesIn(line.replace(RANGE, ' ')).length > 0;
  for (let i = 0; i < lines.length; i++) {
    if (!isRow(lines[i])) continue;
    const rows = [i];
    let next = i + 1;
    for (; next < lines.length && (!lines[next].trim() || isRow(lines[next])); next++) if (lines[next].trim()) rows.push(next);
    const ours = rows.filter((row) => statesIn(lines[row]).some((code) => here.includes(code)));
    // only a real table, near the end, that has a row for this job's own place
    if (rows.length >= 3 && ours.length && i >= lines.length * 0.4) for (const row of rows) if (!ours.includes(row)) out.add(row);
    i = next - 1;
  }
  return out;
}

export function trim({ company = '', place = '', text = '' }) {
  const cut = [];
  const drop = (why, line) => { cut.push({ why, text: line.trim() }); return null; };
  const untagged = flat(text.replace(TAG, ' ') + ' ' + place);
  const lines = text.split('\n');
  const pay = payRows(lines, place);
  const seen = new Set();
  const kept = [];
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    const bare = line.trim();
    if (pay.has(i)) { drop('pay in another place', line); continue; }
    if (ID_LINE.test(bare)) { drop('job ID', line); continue; }
    if (ID_ALONE.test(bare)) {
      const next = lines.findIndex((each, at) => at > i && each.trim());
      if (next > 0 && ID_VALUE.test(lines[next].trim())) { drop('job ID', bare + ' ' + lines[next].trim()); i = next; continue; }
    }
    const about = bare.match(/^(?:learn more|read more|find out more) about (.{2,80})$/i);
    if (LABEL.test(bare) || (about && company && flat(about[1]) === flat(company))) { drop('link label', line); continue; }
    line = line.replace(TAG, (tag, before, word) => {
      // "#LI-Remote" stays when it is the only place that says so
      if (/^(remote|hybrid)/i.test(word || '') && !untagged.includes(word.toLowerCase().slice(0, 6))) return tag;
      drop('tracking tag', tag);
      return '';
    });
    if (bare && !line.trim()) continue;
    const words = flat(line);
    if (words.length >= 120) {
      if (seen.has(words)) { drop('said twice', line); continue; }
      seen.add(words);
    }
    kept.push(line);
  }
  return { text: cut.length ? kept.join('\n').replace(/[^\S\n]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim() : text, cut };
}
