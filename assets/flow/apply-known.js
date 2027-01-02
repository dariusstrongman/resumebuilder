/* assets/flow/apply-known.js (01-01): what we already know for a question of a company's form, and where we know it from. Plain logic, no calls and no AI; assets/flow/apply.js draws it.
 *   town(text)                    city, state and ZIP on top of a resume, also with the state written out
 *   worked(company, texts, read)  did they work there? -> { is: 'no' | 'yes' | 'maybe', now, at: "Company, 2021" }   read: applyPerson.read. 'maybe': the name stands somewhere, but not as an employer
 *   topic(ask)                    what a question is about, or ''. Strict: a question that also asks something else is ''
 *   prefill(q, known)             -> { value, from, topic } or null. known: { me, kept, profile, town, townFrom, worked, pay }
 *   learn(what)                   an answer, kept as what it means: { facts, profile } (either may be missing)
 *   link(text), guess(first, last)   the LinkedIn link, written one way, and a guess to tap. Words only, nothing is looked up
 *   private_(ask)                 gender, race, veteran and disability questions: never filled in from anything but their own choice
 * LEGAL (18 or older, permit, sponsor) is never guessed: only an answer they gave before is shown again. */
(function (root) {
  'use strict';
  var NAMES = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming' };
  var PRIVATE = /\b(gender|sex|sexual|transgender|pronouns?|race|racial|ethnic\w*|hispanic|latin[oax]|veterans?|disab\w*|orientation|lgbt\S*)\b/i;
  var LEGAL = ['adult', 'workUS', 'sponsor'], LAST = 'Your answer from last time', RESUME = 'From your resume';
  function flat(t) { return String(t || '').replace(/\([^)]*\)/g, ' ').replace(/[\u2018\u2019]/g, "'").replace(/[*?:.!"]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase(); }
  function stateOf(t) { t = String(t || '').trim(); if (NAMES[t]) return t; return Object.keys(NAMES).filter(function (k) { return NAMES[k].toLowerCase() === t.toLowerCase(); })[0] || ''; }
  function town(top) {      // top: only the lines over the first part of the resume
    var m, re = /(?:^|[|\u2022\u00b7,\n]\s*)(\p{Lu}[\p{L}.' -]{1,40}?), ?([A-Z]{2}|[A-Z][a-z]+(?: (?:of )?[A-Z][a-z]+){0,2})(?!\p{L})(?:,? (\d{5}))?/gu, out = [];
    while ((m = re.exec(top))) { var s = stateOf(m[2]); if (s && !out.some(function (o) { return o.city === m[1].trim() && o.state === s; })) out.push({ city: m[1].trim(), state: s, zip: m[3] || '' }); } return out.length === 1 ? out[0] : null;      // two towns: nobody can tell which one is home
  }

  // ---- "Have you worked here before?" ----
  var LEGALNAME = /\b(incorporated|inc|llc|l l c|ltd|limited|corporation|corp|company|co|plc|lp|llp|holdings?|group|usa|us|the)\b/g;
  function bare(t) { return String(t || '').toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/&/g, ' and ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); }
  function core(name) { var b = bare(name), c = b.replace(LEGALNAME, ' ').replace(/\s+/g, ' ').trim(); return c.length > 1 ? c : b; }
  function has(text, name) { return !!name && (' ' + text + ' ').indexOf(' ' + name + ' ') >= 0; }
  function worked(company, texts, read) {
    var name = core(company), best = null, seen = false; texts = (texts || []).filter(function (t) { return String(t || '').trim().length > 50; }); if (!name || !texts.length) return null;
    texts.forEach(function (t) {
      if (!has(bare(t), name)) return; var one = name.indexOf(' ') < 0; seen = seen || !one || new RegExp('(^|[^\\p{L}\\p{N}])' + name.charAt(0).toUpperCase() + '(' + name.slice(1) + '|' + name.slice(1).toUpperCase() + ')(?![\\p{L}\\p{N}])', 'u').test(String(t).normalize('NFKD').replace(/\p{M}/gu, ''));      // "met every target" is not Target
      var jobs = []; try { jobs = read ? read(t).jobs || [] : []; } catch (e) {}
      jobs.forEach(function (j) { var org = bare(j.company); if (!org || !has(org, name)) return; var end = j.end && j.end.year || 0; if (!best || j.current && !best.now || !best.now && end > best.end) best = { now: !!j.current, end: end, org: String(j.company).trim() }; });
    });
    if (best) return { is: 'yes', now: best.now, at: (best.org + (best.now ? ', still there' : best.end ? ', ' + best.end : '')).slice(0, 100) };
    return { is: seen ? 'maybe' : 'no' };      // the name alone ("Sold Target gift cards") is neither a yes nor a no
  }

  // ---- what a question is about ----
  // ---- the LinkedIn link. Only the words of it: nobody opens or looks it up here ----
  var START = 'https://www.linkedin.com/in/';
  /* link(what they typed or pasted) -> { url } the one way we write it, or { why } what to say. why '' : nothing was typed after the start */
  function link(t) {
    var s = String(t || '').replace(/[\u200b-\u200f\ufeff]/g, '').trim().replace(/^[<("'\u201c]+|[>)"'\u201d,;]+$/g, ''), OURS = /^(?:https?:\/*)?(?:[a-z]{1,3}\.)?linkedin\.com\/in(?:\/+|$)/i, was;
    do { was = s; s = s.replace(OURS, '').replace(/^\s+/, ''); } while (s !== was);      // the start, also pasted twice
    s = s.replace(/^\/+/, '').replace(/^in\/+/i, '').replace(/^@+/, ''); if (!s) return { why: '' }; if (/^(n\.?\/?a\.?|none|no|nope|nothing|-+)$/i.test(s)) return { none: 'N/A', why: '' };      // they have none: said so to this one form, never kept
    if (/^(?:https?:\/*)?(?:[a-z]{1,3}\.)?linkedin\.com\b/i.test(s)) { var p = s.replace(/^.*?linkedin\.com\/?/i, ''); return { why: /^(company|school|showcase)\//i.test(p) ? 'That is the page of a company or school. We need your own profile, it has /in/ in it.' : 'That is LinkedIn, but not your profile. Open your profile there and copy its link, it has /in/ in it.' }; }
    if (/^(?:https?:\/*)?lnkd\.in\b/i.test(s)) return { why: 'That is a short link. Open your profile on LinkedIn and copy the long one, it has /in/ in it.' };
    if (/^[a-z][a-z+.-]*:\/|^www\.|@|^[\w-]+(\.[\w-]+)*\.(com|org|net|io|me|dev|co|ai|app|us|uk|in|edu|gov|info|biz)(\/|$)/i.test(s)) return { why: 'That is not a LinkedIn link. Yours starts with linkedin.com/in/.' };
    s = s.split(/[\/?#]/)[0]; if (/\s/.test(s)) return { why: 'There is a space in it. The end of the link is one piece, like first-last.' };
    try { s = decodeURIComponent(s); } catch (e) { /* as it is */ } if (!/^[\p{L}\p{M}\p{N}\p{Extended_Pictographic}_\u2019'.~-]{2,120}$/u.test(s)) return { why: s.length < 2 ? 'The end of the link looks too short.' : 'The end of the link looks wrong. Copy it from your profile once more.' };
    return { url: START + encodeURIComponent(s) };
  }
  /* a guess from their name, to look at and to tap. Never an answer by itself */
  function guess(first, last) { var s = [first, last].join(' ').replace(/\u00df/g, 'ss').replace(/[\u00f8\u00d8]/g, 'o').replace(/[\u0142\u0141]/g, 'l').replace(/[\u00e6\u00c6]/g, 'ae').replace(/[\u0111\u0110]/g, 'd').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[\u2018\u2019'.]/g, ''); if (!String(first || '').trim() || !String(last || '').trim() || /[^\x00-\x7f]/.test(s)) return ''; s = s.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); return s.length > 2 ? START + s : ''; }
  function topic(ask) {
    var t = flat(ask); if (!t || t.length > 400 || PRIVATE.test(t)) return '';
    if (/^(if (yes|so)\b|if you (answered|said|selected) yes)/.test(t)) return 'follow'; if (/^if\b/.test(t)) return '';
    if (/^(your )?(preferred (first )?name|preferred name)$/.test(t)) return 'preferred';
    if (/^(your |my )?linked ?in(( |\/)(profile|url|link|page|address|account))*$/.test(t) || /^(please )?(share|provide|add|include|paste|enter|post|what is) (a |the |your )?((link|url)( to| of| for)? )?(your )?linked ?in( profile| page| account)?( url| link| address)?( here| below)?$/.test(t)) return 'linkedin';
    if (/^(your )?(current )?(location|city|city and state|city, ?state|location city|home city|city of residence)$/.test(t) || /^(where|what city|which city|what city and state) (do|are) you (currently |presently )?(live|living|located|based|reside|residing)( in)?$/.test(t)) return /\b(state|location|where)\b/.test(t) ? 'place' : 'city';
    if (/^(your )?(home |current )?state( of residence)?$/.test(t)) return 'state'; if (/^(your )?(home )?(zip|zip code|postal code)$/.test(t)) return 'zip';
    if (/\b(18|eighteen)\b/.test(t) && /\b(age|old|older|years?)\b/.test(t) && !/\b(21|19|16|experience|employ\w*|permit|drive|licen[sc]e|under 18|younger)\b/.test(t)) return 'adult';
    if (/\bsponsor\w*\b/.test(t) && /\b(need|require|requires|requiring)\b/.test(t) && /^(do|will|would|are) you\b/.test(t) && !/\bwithout\b|\bnot\b|\bauthorized to\b.*\band\b/.test(t)) return 'sponsor';
    if (/\b(authori[sz]ed|eligible|allowed|permitted)\b.*\b(work|employment)\b/.test(t) && /\b(u\s?s\s?a?|united states)\b/.test(t) && !/sponsor|without|\bnot\b|\bany employer\b|visa|citizen/.test(t)) return 'workUS';
    if (/\b(desired|expected|target|preferred|required)\b.*\b(pay|salary|compensation|wage|rate)\b|\b(pay|salary|compensation|wage)\b.*\b(expect\w*|desired?|require\w*|looking for|want|target|range)\b/.test(t) && !/\b(current|previous|last|history|agree|comfortable|ok|acceptable|within|is this|does this|why)\b/.test(t)) return 'pay';
    if (/\b(know|related to|relatives?|friends?|family)\b/.test(t) && /\b(work\w*|employ\w*|organi[sz]ation|company)\b/.test(t) && /^(do|are|does|is|have)\b/.test(t) && !/\b(names?|who (is|are|do)|list|which|know (how|why|what)|conflict)\b/.test(t)) return 'knows';
    if (/^(have|did|were|are) you\b/.test(t) && /\b(previously|ever|before|formerly|former|past)\b/.test(t) && /\b(worked|employed|employee|work)\b/.test(t) && !/\b(how|why|when|where|experience|with (a|an)|in (a|an)|remote\w*|interview\w*|applied|agreement|know|relative|contractor|government|similar|shift|customer)\b/.test(t)) return 'worked';
    return '';
  }
  function choice(q, yes) { var o = (q.options || []).length ? q.options : q.kind === 'yesno' ? ['Yes', 'No'] : null, re = yes ? /^yes\b/i : /^no\b/i; if (!o) return yes ? 'Yes' : 'No'; var hit = o.filter(function (x) { return re.test(x); }); return hit.length === 1 ? hit[0] : ''; }
  function money(v) { return '$' + (+v).toLocaleString('en-US', v % 1 ? { minimumFractionDigits: 2 } : {}); }
  function payWords(p) { return money(p.amount) + (p.unit === 'hour' ? ' an hour' : ' a year'); }

  function prefill(q, known) {
    var t = topic(q.ask), me = known.me || {}, f = me.facts || {}, p = Object.assign({}, known.profile), own = me.profile || {}, v = '', from = '', o = q.options || [], num = q.input === 'number'; if (!t || t === 'follow' || q.kind === 'many') return null;
    function kept() { var hits = (known.kept || []).filter(function (k) { return topic(k.ask) === t && (!o.length || o.indexOf(k.answer) >= 0); }), all = hits.filter(function (k, i) { return hits.findIndex(function (z) { return z.answer === k.answer; }) === i; }); return all.length === 1 ? all[0].answer : ''; }      // two different ones: neither
    function yesno(yes) { return choice(q, yes); }
    if (t === 'linkedin') { if (q.refused) return null; v = link(own.linkedin || p.linkedin).url || ''; from = own.linkedin ? LAST : RESUME; }      // refused: their form did not take it, so the person says how
    else if (t === 'preferred') { v = own.preferredName || p.preferredName; from = LAST; if (!v) { v = own.firstName || p.firstName || ''; from = 'Your first name'; } }
    else if (t === 'place' || t === 'city' || t === 'state' || t === 'zip') {
      var at = p.city ? p : own.city ? own : known.town || {}; from = own.city && own.city === at.city ? LAST : known.townFrom || RESUME;
      if (t === 'zip') v = at.zip || ''; else if (t === 'state') { v = at.state || ''; if (o.length && v) v = o.filter(function (x) { return stateOf(x) === v; })[0] || ''; } else v = !at.city ? '' : t === 'city' || !at.state ? at.city : at.city + ', ' + at.state;
    }
    else if (t === 'adult') { v = /^(18to20|21plus)$/.test(f.age) ? yesno(true) : f.age === 'under18' ? yesno(false) : kept(); from = LAST; }
    else if (t === 'workUS') { v = /^(yes|no)$/.test(f.workUS) ? yesno(f.workUS === 'yes') : kept(); from = LAST; }
    else if (t === 'sponsor') { v = f.sponsor === 'never' ? yesno(false) : f.sponsor === 'now' ? yesno(true) : kept(); from = LAST; }
    else if (t === 'pay') {
      if (f.pay && f.pay.amount) { v = num ? String(f.pay.amount) : payWords(f.pay); from = 'Your usual pay'; }
      else if (known.pay) { var a = known.pay; v = num ? String(a.mid) : a.low === a.high ? payWords({ amount: a.low, unit: a.unit }) : money(a.low) + ' to ' + payWords({ amount: a.high, unit: a.unit }); from = 'From the job post'; }
      else if (!num && f.payWords) { v = f.payWords; from = LAST; }
    }
    else if (t === 'knows') { v = yesno(false); from = 'We put No. Change it if you do'; }
    else if (t === 'worked' && known.worked) { if (known.worked.is === 'no') { v = yesno(false); from = 'Not on any of your resumes'; } else if (known.worked.is === 'yes') { v = yesno(true); from = 'From your resume: ' + known.worked.at; } }
    if (!v || o.length && o.indexOf(v) < 0 || q.max && v.length > q.max) return null; return { value: v, from: from, topic: t };
  }

  // "$45,000", "$22 an hour", "60k". A bare number only where its size leaves no doubt
  function payIn(text) {
    var m = /^\$?\s?(\d[\d,]*(?:\.\d+)?)\s?(k)?\s?(?:(?:per|an?|\/)\s?(hour|hr|h|year|yr|annum)|(hourly|annually|yearly))?\.?$/i.exec(String(text || '').trim()); if (!m) return null; var n = +m[1].replace(/,/g, '') * (m[2] ? 1000 : 1), u = (m[3] || m[4] || '').toLowerCase(); u = /^h/.test(u) ? 'hour' : u ? 'year' : n >= 10000 ? 'year' : n >= 7 && n <= 200 ? 'hour' : ''; return u && n > 0 ? { amount: n, unit: u } : null;
  }
  function learn(what) {
    var t = topic(what.ask), a = String(what.answer === undefined ? '' : what.answer).trim(), yes = /^yes\b/i.test(a), no = /^no\b/i.test(a), m; if (!a || Array.isArray(what.answer)) return null;
    if (t === 'pay') { m = payIn(a); return { facts: m ? { pay: m } : { payWords: a.slice(0, 100) } }; }
    if (t === 'linkedin') return !what.refused && link(a).url ? { profile: { linkedin: link(a).url } } : null;
    if (t === 'preferred') return { profile: { preferredName: a.slice(0, 100) } };
    if (t === 'workUS' && (yes || no)) return { facts: { workUS: yes ? 'yes' : 'no' } };
    if (t === 'sponsor' && no && /\bfuture\b/i.test(what.ask)) return { facts: { sponsor: 'never' } };      // a yes does not say if it is now or later: kept as their answer
    if (t === 'place' && (m = /^(.{2,}?),\s*([A-Za-z ]{2,20})$/.exec(a)) && stateOf(m[2].trim())) return { profile: { city: m[1].trim(), state: stateOf(m[2].trim()) } };
    return null;
  }
  /* One list for each private question, for the small screen before the first application, the setup and My answers. settings: applyQuestionData.SETTINGS, facts: changed in place. ids: which ones.
   * empty: also "Leave it empty" and "Ask me each time". Nothing is ever chosen here but what stands in facts; the caller puts "decline" there first when that is the start. */
  var ASK = { gender: 'Gender', race: 'Race or ethnicity', veteran: 'Military service', disability: 'Disability', orientation: 'Sexual orientation', pronouns: 'Pronouns', trans: 'Transgender' }, FOUR = ['gender', 'race', 'veteran', 'disability'];
  function privateBox(settings, facts, touched, ids, empty) {
    var box = document.createElement('div'); box.className = 'ap-priv'; (ids || FOUR).forEach(function (id) {
      var q = settings.filter(function (s) { return s.id === id; })[0]; if (!q) return; var l = document.createElement('label'), w = document.createElement('span'), s = document.createElement('select'), v = facts[id], many = Array.isArray(v); w.textContent = ASK[id]; s.dataset.k = id;
      function put(key, words) { s.append(new Option(words, key)); } if (empty) put('', 'Leave it empty'); put('decline', 'Prefer not to say'); Object.keys(q.options).forEach(function (k) { put(k, q.options[k]); }); if (many && v.length > 1) put('mine', v.map(function (k) { return q.options[k]; }).join(', ')); if (empty) put('ask', 'Ask me each time');
      s.value = many ? v.length > 1 ? 'mine' : v[0] || '' : v || ''; if (s.selectedIndex < 0) s.selectedIndex = 0;
      s.addEventListener('change', function () { var k = s.value; if (k === 'mine') facts[id] = v; else if (!k) delete facts[id]; else facts[id] = q.many && q.options[k] ? [k] : k; if (id === 'race') { if (k === 'decline' || k === 'ask') facts.hispanic = k; else delete facts.hispanic; } if (touched) touched(); });
      l.append(w, s); box.append(l);
    }); return box;
  }
  root.ATSApplyKnown = { START: START, link: link, guess: guess, FOUR: FOUR, privateBox: privateBox,  town: town, worked: worked, topic: topic, prefill: prefill, learn: learn, payIn: payIn, stateOf: stateOf, LEGAL: LEGAL, private_: function (ask) { return PRIVATE.test(String(ask)); } };
})(typeof window === 'undefined' ? globalThis : window);
