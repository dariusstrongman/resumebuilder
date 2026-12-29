/* grade_fix.js (12-28): one of the person's own weak lines, fixed, inside the free grade answer.
   Adds an optional field to the grader's JSON:  fix: { before, after, why }
   Runs in the grader's code node (plain script, no imports) and in Node (tests, preview). NOT live until the grader workflow is changed.

   How it stays honest (all of this is code, the prompt only asks):
   - the CODE finds the weak experience lines and numbers them; the model answers with a line number, so "before" is always the real line, word for word;
   - "after" may only use words already in that line, plus small joining words and a short list of plain verbs (PLAIN_VERBS). So no new
     number, tool, employer, title, date or result can get in. Numbers, hedges ("about", "usually") and "helped" must survive;
   - "why" may explain or ask for a number, never state one;
   - anything that fails is dropped; if no line is left there is no fix field and the page shows what it shows today.

   The second half of the file corrects the grade itself: today's date, a pasted job posting, and no claims about layout.
   patchBranch(source) puts it into the live grade branch and throws if the branch no longer looks as expected.
   Test: node scripts/test-grade-fix.mjs */
var GradeFix = (function () {
  'use strict';
  function set(s) { var o = Object.create(null); s.split(/\s+/).forEach(function (w) { if (w) o[w] = 1; }); return o; }

  var MAX_LINE = 420, MIN_WORDS = 5, MAX_CANDIDATES = 5;
  var BULLET = /^\s*(?:[-*\u2022\u25CF\u25AA\u25E6\u2023\u00B7\u2013\u2014\u25A0\u27A2\uF0B7]|o\s)\s*/;
  var GOOD_HEAD = /^(?:(?:work|professional|relevant|other|additional|clinical|teaching|paid|related|volunteer|leadership|project|recent)\s+)*(?:experience|employment(?: history)?|work history|career history|internships?|volunteer(?:ing)?(?: work)?|projects?|activities|extracurriculars?)(?:\s*(?:and|&)\s*[a-z ]{3,25})?$/i;
  var OTHER_HEAD = /^(?:education.*|academic.*|qualifications?|(?:technical |key |core |other |computer |language )?(?:skills?|competenc(?:y|ies)|strengths)(?:\s*(?:and|&)\s*[a-z ]{3,25})?|summary|professional summary|career summary|objective|career objective|profile|personal profile|about me|certifications?.*|licen[sc]es?.*|awards?.*|honou?rs?.*|languages?|interests?|hobbies.*|references?|courses?|coursework|publications?|training|personal (?:details|information)|contact.*|tools|technologies)$/i;
  var CONTACT = /@|https?:|www\.|linkedin|\b\d{3}[)\s.-]+\d{3}[\s.-]\d{4}\b|\+\d{1,3}[\s\d()-]{7,}/i;
  var SCHOOL = /\b(?:university|college|high school|secondary school|diploma|degree|bachelor|master'?s|b\.?sc|b\.?tech|gpa|ged|coursework|dean'?s list|graduated|certificate|certified|licen[sc]ed?)\b/i;
  // Inside an experience section "licenses" or "college" can be the work itself; only a real degree line is left out there.
  var DEGREE = /\b(?:high school|diploma|bachelor|master'?s degree|b\.?sc|b\.?tech|gpa|ged|coursework|dean'?s list|graduated)\b/i;
  var DATES = /\b(?:19|20)\d\d\s*(?:-|\u2013|\u2014|to)\s*(?:present|current|now|(?:19|20)\d\d|\d\d?\/|[A-Z][a-z]{2})|\b\d\d?\/(?:19|20)\d\d\b|\b(?:present|current)\s*$/i;
  var WEAK_OPEN = /^(?:was |were |i was |also )?(?:responsible for|responsibilit|duties|in charge of|tasked with|accountable for|worked (?:on|with|in|as)|involved in|participated in|did\b|dealt with|general\b|various\b)/i;
  // A line that opens with a thing ("Data entry of...") or an -ing word ("Handling...") instead of what the person did.
  var THING_OPEN = /^(?:(?:data|cycle|petty|cash|bank|customers?|inventory|phones?|patients?|food|sales|safety|quality|clients?|payroll|vendors?|accounts?|administrative|maintenance|preparation|management|communication|day-to-day|daily)\b|(?!(?:bring|during|spring|string)\b)[a-z]{3,}ing\b)/i;
  var HELP = /\b(?:help(?:ed|ing|s)?|assist(?:ed|ing|s|ance)?|support(?:ed|ing|s)?|contribut(?:ed|ing|es)?|shadow(?:ed|ing|s)?|participat(?:ed|ing|es)?|involved)\b/i;
  var OWNS = /\b(?:responsible|in charge|accountable|manag\w*|supervis\w*|oversee\w*|oversaw)\b/i;

  var JOIN = set('a an the and or of to for in on at with from by per each as while during across through including plus both into between that which who their them it its his her our also when where after before via using such one');
  // Words of the line that carry no fact, so a rewrite may drop them.
  var EMPTY = set('responsible responsibility responsibilities duties duty include included includes tasked charge accountable worked work working was were am is are be been being i my me we did do doing dealt deal various general etc other things stuff job daily-task involved participated variety different needed any some them there');
  // Plain verbs that say no more than "this was my work". Nothing here claims a result, a promotion or a new skill.
  var PLAIN_VERBS = set('handled completed performed provided delivered served processed prepared maintained kept carried worked used covered supported assisted helped took gave made cared');
  var HEDGES = [['about', 'around', 'approximately', 'approx', 'roughly', 'nearly', 'almost'], ['usually', 'typically', 'often', 'generally'],
    ['sometimes', 'occasionally', 'occasional'], ['up to'], ['over', 'more than'], ['at least'], ['under', 'less than'], ['part-time', 'part time'], ['some'],
    ['daily', 'every day', 'each day', 'per day'], ['weekly', 'every week', 'each week', 'per week'], ['monthly', 'every month', 'each month', 'per month']];
  var SHORT = { hr: 'hour', hrs: 'hour', wk: 'week', wks: 'week', yr: 'year', yrs: 'year', dept: 'department', meds: 'medication', med: 'medical', approx: 'approximately',
    info: 'information', docs: 'document', pts: 'patient', rep: 'representative', reps: 'representative', mgr: 'manager', min: 'minute', mins: 'minute', w: 'with',
    lbs: 'pound', lb: 'pound', ppl: 'people', admin: 'administrative', grad: 'graduate', specs: 'specification', ran: 'run', kept: 'keep', took: 'take', gave: 'give', made: 'make', sold: 'sell',
    taught: 'teach', wrote: 'write', written: 'write', built: 'build', led: 'lead', drove: 'drive', held: 'hold', dealt: 'deal', sent: 'send', brought: 'bring', spoke: 'speak', found: 'find', bought: 'buy', did: 'do', served: 'serve', service: 'serve', services: 'serve',
    sales: 'sell', sale: 'sell', won: 'win', grew: 'grow', oversaw: 'oversee', chose: 'choose', paid: 'pay', payment: 'pay', payments: 'pay', understood: 'understand', entry: 'enter', entries: 'enter', choice: 'choose' };
  var NUMBERS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, hundred: 100, thousand: 1000, million: 1000000, dozen: 12, dozens: 12, hundreds: 100, thousands: 1000, double: 2, doubled: 2, twice: 2, half: 0.5 };

  function clean(s) { return String(s == null ? '' : s).replace(/[\u200B\uFEFF]/g, '').replace(/\s+/g, ' ').trim(); }
  function noDash(s) { return clean(s).replace(/(\d)\s*[\u2013\u2014]\s*(?=\d)/g, '$1-').replace(/\s*[\u2013\u2014]\s*|\s+--?\s+/g, ', '); }
  function words(s) { return String(s).toLowerCase().replace(/[\u2019']/g, '').match(/[a-z\u00C0-\u024F]+|\d[\d,.]*\d|\d/g) || []; }
  function stem(w) {
    w = SHORT[w] || w;
    w = w.replace(/is(e|ed|es|ing|ation|ations|er|ers)$/, 'iz$1').replace(/our(s|ed|ing)?$/, 'or$1').replace(/ys(e|ed|es|ing)$/, 'yz$1').replace(/tre$/, 'ter').replace(/mme$/, 'm');
    if (w.length > 4) w = w.replace(/ies$|ied$/, 'y');
    if (w.length > 5) w = w.replace(/(?:izations?|ations?|ments?)$/, '');
    if (w.length > 4) w = w.replace(/(?:ings?|ed|ers?|ors?|es|ly|ions?)$/, '');
    if (w.length > 5) w = w.replace(/at$|ate$/, '');
    if (w.length > 3) w = w.replace(/s$/, '').replace(/[eyi]$/, '').replace(/s$/, '');
    return w.replace(/([b-df-hj-np-tv-z])\1$/, '$1');
  }
  var PLAIN_STEMS = Object.create(null);
  Object.keys(PLAIN_VERBS).forEach(function (w) { PLAIN_STEMS[stem(w)] = 1; });
  function numbersIn(s) {
    var out = [];
    words(s).forEach(function (w) {
      if (/^\d/.test(w)) out.push(String(parseFloat(w.replace(/,/g, ''))));
      else if (w in NUMBERS && w !== 'one') out.push(String(NUMBERS[w]));
    });
    return out.sort();
  }
  function hasNumber(s) { return numbersIn(s).length > 0; }

  // ---- the person's own lines, in order: [{ text, section: 'exp'|'other'|'', bullet }]
  function readLines(resume) {
    var raw = String(resume || '').replace(/\r\n?/g, '\n').replace(/\s+[\u2022\u25CF\u25AA]\s+/g, '\n\u2022 ').split('\n');
    var out = [], section = '', last = null;
    raw.forEach(function (line) {
      var t = clean(line);
      if (!t) return;
      var bullet = BULLET.test(line) && !/^\s*-?\d/.test(line);
      var text = bullet ? clean(line.replace(BULLET, '')) : t;
      var head = text.replace(/[:\s]+$/, '').replace(/^[#=*\s]+/, '');
      if (!bullet && head.length < 45 && (GOOD_HEAD.test(head) || OTHER_HEAD.test(head))) {
        section = GOOD_HEAD.test(head) ? 'exp' : 'other'; last = null; return;
      }
      if (!text) return;
      // a bullet that wrapped onto the next line of a PDF
      if (!bullet && last && last.bullet && !DATES.test(text) && last.text.length > 45 && !/[.!?:]$/.test(last.text) && (/^[a-z(&\d]/.test(text) || /[,&(]$|\b(?:and|or|of|to|for|in|on|with|the|a)$/.test(last.text))) {
        last.text += ' ' + text; return;
      }
      last = { text: text, section: section, bullet: bullet };
      out.push(last);
    });
    return out;
  }
  // 0 = opens with what the person did: wording alone cannot make it better, so it is never offered.
  function weakness(t) {
    var n = WEAK_OPEN.test(t) ? 4 : THING_OPEN.test(t) ? 1 : 0;
    return n && !hasNumber(t) ? n + 2 : n;
  }
  function verbFirst(t) {
    var w = words(t)[0] || '';
    return WEAK_OPEN.test(t) || HELP.test(w) || w in PLAIN_VERBS || w in SHORT || /(?:ed|ing)$/.test(w);
  }
  function findWeakLines(resume) {
    var lines = readLines(resume), found = [], seen = {};
    lines.forEach(function (l, i) {
      var t = l.text, n = t.split(' ').length;
      if (l.section === 'other' || (!l.section && !l.bullet)) return;
      if (n < MIN_WORDS || t.length > MAX_LINE || CONTACT.test(t) || (l.section === 'exp' ? DEGREE : SCHOOL).test(t) || DATES.test(t)) return;
      if (!l.bullet && !verbFirst(t)) return;                      // a title, a company or a paragraph, not a duty line
      if (words(t).length < MIN_WORDS || seen[t]) return;
      var w = weakness(t);
      if (!w) return;
      seen[t] = 1;
      found.push({ text: t, weak: w, order: i });
    });
    return found.sort(function (a, b) { return b.weak - a.weak || a.order - b.order; }).slice(0, MAX_CANDIDATES);
  }

  // ---- what the model is asked, in its own small call beside the grade (measured 12-28: the same request inside the grade prompt
  // pushed the scores up by 3 to 13 points and added about a second). '' when there is no usable line, and then no call is made.
  var SYSTEM = 'You rewrite weak resume lines so they are stronger and still exactly true. You never add a fact. Return ONLY valid JSON, no markdown, no code fences, no commentary.';
  function promptFor(resume) {
    var c = findWeakLines(resume);
    if (!c.length || looksLikePosting(resume)) return '';
    return 'Rewrite the weak resume lines below. Return JSON in this exact shape and nothing else:\n'
      + '{"fix_options": [{"line": <number from the list>, "after": "<the line rewritten>", "why": "<max 130 chars>"}]}\n'
      + 'Give up to 3 options, for the lines you can improve the most, best first. The lines:\n'
      + c.map(function (l, i) { return (i + 1) + '. ' + l.text; }).join('\n')
      + '\n\nRules for "after":\n'
      + '- Use ONLY facts and words from that same line. Never add a number, tool, skill, employer, title, date, purpose or result, No endings such as "ensuring accuracy" or "to improve service".\n'
      + '- Keep every fact, every number and every word like "about", "over" or "usually". If the line says helped or assisted, keep that word: do not turn help into sole credit.\n'
      + '- Make it stronger with wording and order only: start with the exact past-tense verb for the work (turn "Responsible for stocking shelves" into "Stocked shelves"; use present tense if the line does), put the most important fact or the number first, cut filler, fix grammar and spelling.\n'
      + '- Do not swap a plain word for a fancy one. Never use Managed, Led or Oversaw unless the line says so. One sentence, no dashes as punctuation, plain English. Keep their own spelling (organised stays organised).\n'
      + '- Skip a line you can only make different, not better.\n'
      + 'Rules for "why": plain words. First say in a few words what is better about the new line. We wrote it, so start with "It": never "You put", "You lead with" or "You start with". If the line has no number, then ask for the one number that would help most, for example "It starts with what you did. How many customers per shift? Add it if you know it." If the line already has a number, ask nothing. Never state a number yourself and never praise.';
  }

  // ---- the gate. Returns '' when the rewrite is allowed, or the reason it is not.
  function problem(before, after) {
    var b = words(before), a = words(after);
    if (a.length < 4) return 'too short';
    if (clean(before).toLowerCase().replace(/[^a-z0-9]/g, '') === clean(after).toLowerCase().replace(/[^a-z0-9]/g, '')) return 'nothing changed';
    if (after.length > before.length * 1.25 + 25) return 'much longer than the line';
    if (WEAK_OPEN.test(after) || THING_OPEN.test(after) || /\b(?:responsible for|in charge of|duties)\b/i.test(after)) return 'still weak wording';
    if (/\bwith\b/i.test(before) && !/\bwith\b/i.test(after) && !HELP.test(after)) return 'shared work turned into sole credit';
    if (numbersIn(before).join() !== numbersIn(after).join()) return 'numbers differ';
    var signs = function (s) { return (s.match(/[%$\u00A3\u20AC\u20B9]/g) || []).sort().join(''); };
    if (signs(before) !== signs(after)) return 'a % or money sign differs';
    var have = Object.create(null);
    b.forEach(function (w) { have[w] = 1; have[stem(w)] = 1; });
    var owns = OWNS.test(before), i, w;
    for (i = 0; i < a.length; i++) {
      w = a[i];
      if (/^\d/.test(w) || w in JOIN || have[w] || have[stem(w)] || w in PLAIN_VERBS || PLAIN_STEMS[stem(w)]) continue;
      if (/^manag(?:e|ed|es|ing)$/.test(w) && owns) continue;
      return 'new word: ' + w;
    }
    if (HELP.test(before) && !HELP.test(after)) return 'help turned into sole credit';
    for (i = 0; i < HEDGES.length; i++) {
      var has = function (s) { return HEDGES[i].some(function (h) { return new RegExp('\\b' + h + '\\b', 'i').test(s); }); };
      if (has(before) && !has(after)) return 'lost: ' + HEDGES[i][0];
    }
    // names and abbreviations keep their spelling
    var kept = Object.create(null);
    a.forEach(function (x) { kept[x] = 1; kept[stem(x)] = 1; });
    var facts = b.filter(function (x) { return !(x in JOIN) && !(x in EMPTY) && !/^\d/.test(x); });
    var lost = facts.filter(function (x) { return !kept[x] && !kept[stem(x)]; });
    if (lost.length > Math.max(1, Math.floor(facts.length * 0.15))) return 'lost facts: ' + lost.join(' ');
    return '';
  }
  function goodWhy(why, before) {
    // One reason. A question only when the line has no number.
    var parts = noDash(why).match(/[^.!?]+[.!?]+/g) || [], open = !hasNumber(before);
    var reason = clean(parts.filter(function (p) { return !/\?/.test(p) && !/^\s*add it/i.test(p); })[0]);
    var ask = clean(parts.filter(function (p) { return /\?/.test(p); })[0]);
    var bad = function (p) { return !p || p.length > 110 || /[<>{}]/.test(p) || hasNumber(p); };
    // The line is ours, so the reason never credits the person with writing it ("You put...").
    if (bad(reason) || /^(?:you|your|you['\u2019]re|you['\u2019]ve)\b/i.test(reason) || /\byou (?:now |have |also )?(?:put|lead|start|open|begin|turn|clarif|cut|drop|make|made|move|name|show|say|use|add|remove|replace|keep|kept|focus|highlight|emphasi|tighten)/i.test(reason)) reason = open ? 'It starts with what you did.' : 'It starts with what you did and keeps every fact.';
    if (!open) return reason;
    return reason + ' ' + (bad(ask) || !/^how (?:many|much|often|long|big)\b/i.test(ask) ? 'How many, or how often?' : ask) + ' Add it if you know it.';
  }
  // Takes the model's options, returns { before, after, why } or null. log (optional) gets every refusal.
  function choose(resume, options, log) {
    var lines = findWeakLines(resume), best = null;
    if (typeof options === 'string') {
      try { options = JSON.parse(options.slice(options.indexOf('{'), options.lastIndexOf('}') + 1)).fix_options; } catch (e) { return null; }
    }
    (Array.isArray(options) ? options : []).slice(0, 4).forEach(function (o, rank) {
      var line = o && lines[Number(o.line) - 1];
      if (!line || typeof o.after !== 'string') return;
      var after = noDash(o.after).replace(BULLET, '').replace(/^["\u201C]|["\u201D]$/g, '');
      after = after.charAt(0).toUpperCase() + after.slice(1);
      // same ending as their own line, so the change they see is a real one
      after = after.replace(/\s*\.$/, '') + (/\.$/.test(line.text) ? '.' : '');
      var bad = problem(line.text, after);
      if (bad) { if (log) log.push({ before: line.text, after: after, refused: bad }); return; }
      var points = line.weak * 10 - rank;
      if (!best || points > best.points) best = { points: points, fix: { before: line.text, after: after, why: goodWhy(o.why, line.text) } };
    });
    return best && best.fix;
  }

  // ==== The grade itself: date, not a resume, what the text can and cannot show (12-28) ====
  var MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  function central(now) {
    var p = {};
    new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(now || new Date()).forEach(function (x) { p[x.type] = Number(x.value); });
    return p;
  }
  function dateRule(now) {
    var d = central(now), name = MONTHS[d.month - 1]; name = name.charAt(0).toUpperCase() + name.slice(1);
    return 'Today is ' + name + ' ' + d.day + ', ' + d.year + ' (US Central). Every month up to and including ' + name + ' ' + d.year + ' has already happened: a job that ends in or before it is finished, not ongoing and not in the future.';
  }
  // every date in a text as year * 12 + month; a year alone counts as its January
  function datesIn(text) {
    var out = [], m, re = /\b(?:(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?,?\s+(\d{4})|(\d{1,2})[\/.-](\d{4})|(\d{4})-(\d{2})\b|((?:19|20)\d\d))\b/gi;
    while ((m = re.exec(text))) {
      if (m[1]) out.push(m[2] * 12 + MONTHS.findIndex(function (x) { return x.indexOf(m[1].toLowerCase()) === 0; }));
      else if (m[3]) out.push(m[4] * 12 + (m[3] - 1));
      else if (m[5]) out.push(m[5] * 12 + (m[6] - 1));
      else out.push(m[7] * 12);
    }
    return out;
  }
  var CLAIMS_FUTURE = /\bfuture\b|\bupcoming\b|\bongoing\b|\bin progress\b|\b(?:not|n['\u2019]t|never|yet to)\b[^.]{0,25}\b(?:conclude|end|finish|happen|occur|pass|arrive|complete)|\bnot yet\b|\bbeyond (?:today|the current)|\bafter (?:today|the current)|\bimpossible\b/i;
  function wrongAboutDate(text, resume, now) {
    text = String(text || '');
    // "January 2020 - Present: verify it is accurate" is not a problem with the resume
    if (/(?:-|\u2013|\u2014|\bto)\s*present\b/i.test(text) && /\b(?:verify|confirm|clarif|check that|make sure|indicates? current|still)/i.test(text)) return true;
    if (!CLAIMS_FUTURE.test(text) || !/\bdates?\b|\bjob\b|\brole\b|\bposition\b|\bemploy|\b(?:19|20)\d\d\b/i.test(text)) return false;
    var d = central(now), limit = d.year * 12 + d.month - 1, past = function (x) { return x <= limit; };
    // "today" itself may be quoted in the complaint; it is never later than the limit, so it does no harm
    var named = datesIn(text);
    return named.length ? named.every(past) : datesIn(resume).every(past);
  }
  var LAYOUT = /\b(?:(?:single|two|multi(?:ple)?|2)[- ]columns?|columns|text ?box(?:es)?|graphics?|icons?|images?|photos?|fonts?|margins?|(?:page|visual|resume) layout|layout|white ?space|(?:in|inside|uses?|using|with|avoid|no) tables)\b/i;

  // What the text really shows about being read by hiring software: four checks, 25 points each. Nothing about layout.
  function textCheck(resume) {
    var t = String(resume || ''), lines = readLines(t), good = [], bad = [];
    function check(ok, yes, no) { (ok ? good : bad).push(ok ? yes : no); }
    var letters = t.replace(/\s/g, '').length || 1, odd = (t.match(/[\uFFFD\uE000-\uF8FF]|\(cid:\d+\)|\u00E2\u20AC/g) || []).length;
    var spaced = (t.match(/(?:\b[A-Za-z] ){6,}/g) || []).length;
    check(odd / letters < 0.005 && !spaced, 'text reads cleanly', 'some text comes out scrambled');
    var heads = t.split(/\n/).map(function (l) { return clean(l).replace(/[:\s]+$/, ''); }).filter(function (l) { return l.length < 45; });
    check(heads.filter(function (h) { return GOOD_HEAD.test(h) || OTHER_HEAD.test(h); }).length > 1, 'standard headings', 'standard headings are missing (Experience, Education, Skills)');
    check(datesIn(t).length > 0 && (DATES.test(t) || datesIn(t).length > 1), 'dates', 'job dates are missing');
    var mail = /[^\s@]+@[^\s@]+\.[a-z]{2,}/i.test(t), phone = /(?:\+?\d[\s().-]*){10,}/.test(t);
    check(mail && phone, 'contact details', !mail && !phone ? 'no email or phone' : mail ? 'no phone number' : 'no email address');
    var list = function (a) { return a.join(', '); };
    return { score: lines.length ? good.length * 25 : 0,
      notes: (bad.length ? 'To fix: ' + list(bad) + '.' : '') + (good.length ? (bad.length ? ' ' : '') + 'Found: ' + list(good) + '.' : '') + ' We read the text only, not the layout.' };
  }

  // A job posting pasted by mistake. Refused only when the model says so AND the text itself has several posting phrases
  // AND nothing in it looks like one person's resume. Anything short, odd or unsure is graded.
  var POSTING = [/\bwe(?:'|\u2019)?(?: a)?re (?:looking|seeking|hiring|searching)\b|\b(?:is|are) (?:looking for|seeking|hiring)\b/i, /\byou(?:'|\u2019)?(?: wi)?ll\b|\byou have\b|\bin this role\b/i,
    /\bapply (?:now|today|online|here|by|at)\b|\bhow to apply\b|\bto apply\b/i, /\bequal (?:opportunity|employment)\b|\bwithout regard to\b/i,
    /\b(?:ideal|successful|qualified) (?:candidate|applicant)s?\b|\bcandidates? (?:must|should|will)\b/i, /\b(?:job (?:description|summary|type|title|details)|about (?:the|this) (?:role|job|position)|about us|who we are|what we offer|what you(?:'|\u2019)ll)\b/i,
    /\b(?:minimum|preferred|required|basic) qualifications\b|\brequirements:?\s*$|\bmust (?:have|be able)\b|\b(?:is )?(?:required|preferred)\.?\s*$/im,
    /\bpay (?:range|rate)\b|\bsalary range\b|\bcompensation\b|\b(?:paid time off|401\(?k\)?|health insurance|dental)\b/i, /\breports? to the\b|\bfull[- ]time\b.*\bpermanent\b|\bposted\b/i];
  function looksLikePosting(text) {
    text = String(text || '');
    var hits = POSTING.filter(function (p) { return p.test(text); }).length;
    var mail = (text.match(/[^\s@]+@[^\s@]+\.[a-z]{2,}/gi) || []).some(function (m) { return !/^(?:jobs?|careers?|hr|hiring|recruit\w*|apply|info|talent|contact|accommodation\w*)@/i.test(m); });
    var person = mail || DATES.test(text.replace(/\bposted\b.*$/gim, '')) || /^\s*(?:objective|(?:professional |career )?summary|work history|employment history|references)\s*:?\s*$/im.test(text) || /\b(?:I|my)\b/.test(text) && !/\bwe\b/i.test(text);
    return hits >= 3 && !person;
  }
  var NOT_RESUME = 'That looks like a job posting, not a resume.';

  // After the model: returns the clean answer, or the "not a resume" answer.
  function checkGrade(parsed, resume, now) {
    if (parsed.document_type === 'job_posting' && looksLikePosting(resume)) return { error: NOT_RESUME, not_resume: 'job_posting' };
    delete parsed.document_type;
    if (Array.isArray(parsed.issues)) parsed.issues = parsed.issues.filter(function (it) {
      var t = typeof it === 'string' ? it : it ? (it.title || '') + '. ' + (it.description || '') : '';
      return !wrongAboutDate(t, resume, now) && !LAYOUT.test(t);
    });
    if (Array.isArray(parsed.strengths)) parsed.strengths = parsed.strengths.filter(function (t) { return !LAYOUT.test(String(t)); });
    if (wrongAboutDate(parsed.summary, resume, now) || LAYOUT.test(String(parsed.summary || ''))) parsed.summary = '';
    parsed.ats_compatibility = textCheck(resume);
    return parsed;
  }

  // ---- the change to the live grade branch. The fixed line comes from a second small call beside the grade and can only add fix.
  function patchBranch(src) {
    function swap(from, to) {
      if (src.split(from).length !== 2) throw new Error('grade_fix: the grade branch changed, anchor not found once: ' + from);
      src = src.replace(from, function () { return to; });
    }
    swap("var GRADER_SYSTEM = 'The current year is ' + new Date().getFullYear() + '. You are", "var GRADER_SYSTEM = GradeFix.dateRule() + ' You are");
    swap("'IMPORTANT: The current year is ' + new Date().getFullYear() + '. Dates up to and including this year are NOT in the future. \"Present\" means currently employed. Do NOT flag dates as future or impossible if they are in ' + new Date().getFullYear() + ' or earlier.\\n'",
      "'IMPORTANT: ' + GradeFix.dateRule() + ' \"Present\" means currently employed. Never call a finished job ongoing, unfinished or in the future.\\n'\n"
      + "      + 'You see only the text of the resume, never the page. Say nothing about columns, tables, images, fonts or layout.\\n'\n"
      + "      + 'Set document_type to \"job_posting\" only when the text is an employer advertising a job, not a person describing their own work. A short, messy or unusual resume is still \"resume\".\\n'");
    swap("(after ' + new Date().getFullYear() + ')", "(after today)");
    swap("'{\"score\": <0-100 integer>,'", "'{\"document_type\": \"<resume|job_posting>\",\"score\": <0-100 integer>,'");
    swap("      + '\"issues\": [{\"title\": \"<short, under 50 chars>\", \"severity\": \"high|medium|low\", \"description\": \"<one specific sentence max 180 chars>\"}],'\n      + '\"ats_compatibility\": {\"score\": <0-100 integer>, \"notes\": \"<one sentence max 140 chars>\"}}\\n\\n'",
      "      + '\"issues\": [{\"title\": \"<short, under 50 chars>\", \"severity\": \"high|medium|low\", \"description\": \"<one specific sentence max 180 chars>\"}]}\\n\\n'");
    swap('clean ATS format, tight', 'text that reads cleanly, tight');
    swap('or formatting that breaks ATS parsing', 'or text that comes out scrambled');
    swap('standard section headers, single-column ATS-safe format,', 'standard section headers, dates on every job, contact details,');
    swap('    var raw = await gptMini.call(this, GRADER_SYSTEM, GRADER_USER, 0.3);',
      "    // GRADE_FIX: one of their own weak lines, fixed. Runs beside the grade; if it fails or is slow the grade goes out without it.\n"
      + '    var __ask = GradeFix.promptFor(resumeText);\n'
      + '    var __fixCall = __ask ? gptMini.call(this, GradeFix.SYSTEM, __ask, 0.3).catch(function () { return null; }) : null;\n'
      + '    var raw = await gptMini.call(this, GRADER_SYSTEM, GRADER_USER, 0.3);');
    // the model sometimes adds a stray tail after the JSON, which failed the whole grade (1 of 21 runs on 12-28)
    swap('parsed = JSON.parse(raw);', "parsed = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));");
    swap('return [{ json: parsed }];', "delete parsed.fix;\n    parsed = GradeFix.checkGrade(parsed, resumeText);\n    if (parsed.not_resume) return [{ json: parsed }];\n"
      + '    if (__fixCall) try {\n'
      + '        var __fix = GradeFix.choose(resumeText, await Promise.race([__fixCall, new Promise(function (r) { setTimeout(r, 3000); })]));\n'
      + '        if (__fix) parsed.fix = __fix;\n    } catch (e) { /* no fix */ }\n\n    return [{ json: parsed }];');
    return src;
  }

  return { SYSTEM: SYSTEM, readLines: readLines, findWeakLines: findWeakLines, promptFor: promptFor, problem: problem, choose: choose, dateRule: dateRule, wrongAboutDate: wrongAboutDate, textCheck: textCheck, looksLikePosting: looksLikePosting, checkGrade: checkGrade, patchBranch: patchBranch };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = GradeFix;
