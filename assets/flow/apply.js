/* assets/apply.js (12-30): applying to one job from the dashboard. OFF: account.html loads this file only when our apply server's address is set and the
 * person's account has the mark apply (app_metadata, only our server key can write it). Nobody else loads it or asks anything.
 * The way it goes: press Apply and our server starts at once. What it can't know comes up as a question, one at a time, and is remembered. Then the person sees
 * everything that will be sent and presses Send; when the server is told to leave that out, the card goes straight to "sending" and this page follows it.
 * "Sent" only with the company's own confirmation, and what is not confirmed is never sent again. Everything lives on the server: a closed page loses nothing.
 * Every call to the server is in assets/apply-calls.js.
 * var apply = ATSApply.mount({ line: element (the short line over the list), view: element (over the dashboard, like the editor), calls: ATSApplyCalls.make(..),
 *   store: the person's jobs, resumes() -> [{ id, name }], best() -> id of the resume to start with, file(id) -> Promise of { name, type, base64 }, text(id) -> Promise,
 *   setup({ job, me, yesWords, about() -> Promise of the profile read from the resume, save(me), next() }) the one-time setup, may be left out; saved with approved: <ms> it never opens again,
 *   only: address of the one job the server takes, or null for all of them, who() -> { name, email }, paper(node, { pdf }), say, paint() -> the list and the job's page show how things stand })
 * job = { title, company, place, pay, url, feed, resume, row() -> Promise of its id in My jobs, tailor: true (with posting: its words): o.tailor({ job, from, posting, again }) -> Promise of the new resume's id runs first }
 *   apply.takes(url)   apply.press(job)   apply.stand(id or url) -> { word, kind, id, done } or null   apply.open(id)
 * Every text from the server, a form or a job goes in as text, never as HTML. */
(function (root) {
  'use strict';
  var SKILLS = 'What I have done, from the Jobs page';      // that record of the answers belongs to assets/skills-said.js: no form is ever filled in from it
  var EVERY = 3000, html = document.documentElement, MOVING = ['queued', 'working', 'sending', 'checking'];
  var WORDS = { queued: ['In line', 'run'], working: ['Filling in', 'run'], check: ['Ready for you', 'you'], sending: ['Sending', 'run'], checking: ['Checking the code', 'run'], code: ['Code needed', 'you'], sent: ['Sent', 'sent'], 'confirm with employer': ['Needs you', 'you'], 'not confirmed': ['Not confirmed', 'ask'], 'needs you': ['Needs you', 'you'], failed: ['Not sent', 'bad'] };
  var NO = { link: 'You were signed out. Sign in again, then try once more.', limit: 'That is all for today. You can apply again tomorrow.', daily: 'That is all for today. You can apply again tomorrow.', 'company-limit': 'You already have two applications at this company in 30 days. That is the most.', duplicate: 'You already applied to this job.', twin: 'You already applied to this job.', closed: 'This job has closed.', busy: 'We already have this one.',
    plan: 'Applying from here is part of Pro, and your Pro is not active. Nothing was sent.', 'server-off': 'We are busy right now. Try again in a few minutes.', 'line-full': 'You have as many applications open as we can hold. Finish or stop one, then try again.', site: 'We can\u2019t fill in this company\u2019s form.', fields: 'Something is missing in My answers. Look them over and try again.', resume: 'This resume has no file or text we can use. Choose another one.', approval: 'That took too long. Press Apply again.', changed: 'The company\u2019s form changed. Look at it once more.', questions: 'Something is still open.', often: 'That was too fast for our server. It was not sent. Wait a few seconds, then press again.' };
  // A refusal says what is really the matter, and its button solves that (01-01). Every reason our server or this page knows stands here; scripts/test-demo-link.mjs checks that none is left without a way
  //   -> [the words on the button, what it does]: signin, jobs (look for another one), list (Applications), mine (the one they sent), title, resume and site (the panel of the job, where that is chosen), answers, plan, rules (Autopilot), tomorrow, again
  var WAY = { link: ['Sign in', 'signin'], limit: ['Keep it for tomorrow', 'tomorrow'], daily: ['Keep it for tomorrow', 'tomorrow'], 'company-limit': ['See other jobs', 'jobs'], duplicate: ['See it in Applications', 'mine'], twin: ['See it in Applications', 'mine'], closed: ['See other jobs', 'jobs'], busy: ['See where it stands', 'list'], plan: ['See Pro', 'plan'], 'server-off': ['Try again', 'again'],
    'line-full': ['See what is open', 'list'], site: ['Apply on their page', 'site'], fields: ['Open My answers', 'answers'], title: ['Add the title', 'title'], resume: ['Choose a resume', 'resume'], name: ['Choose another resume', 'resume'], who: ['Yes, this is me', 'me'], approval: ['Apply again', 'again'], changed: ['Fill it in again', 'again'], questions: ['Fill it in again', 'again'], often: ['Try again', 'again'], off: ['Apply on their page', 'site'], 'never-apply': ['Change that', 'rules'], 'none-left': ['Use my resume as it is', 'asis'], tailor: ['Try again', 'again'], employer: ['Apply anyway', 'care'], signs: ['Apply anyway', 'care'], offline: ['Try again', 'again'], server: ['Try again', 'again'], closing: ['Try again', 'again'], lost: ['Try again', 'again'] };
  Object.assign(NO, { title: 'This job has no title yet, and their form needs one. Nothing was sent.', fields: 'Their form needs your name, email, phone and city, and one of them is missing. Nothing was sent.', resume: 'We could not read this resume. Choose another one, or add yours again. Nothing was sent.', site: 'We can\u2019t fill in this company\u2019s form yet. Your papers are ready, and you can apply on their page.', off: 'We are not sending applications to this company right now. You can apply on their page.', 'never-apply': 'You told us never to apply to this company. Nothing was sent.', closed: 'This job has closed. They don\u2019t take applications for it any more.' });
  // Kept answers. HERE: may be different at another company. OWN: about who the person is, their health or their past: asked every time, never kept
  var HERE = /\b(here|us|our|we|this (company|position|role|job|employer|location|store|facility)|company|why|salary|pay|wage|rate|start|commut\w*|locat\w*|relocat\w*|travel|shifts?|schedule|hours)\b/i, OWN = /\b(gender|sex|sexual|transgender|pronouns?|race|racial|ethnic\w*|hispanic|latin[oax]|veterans?|disab\w*|disorder|religio\w*|date of birth|birthday|marital|pregnan\w*|medical|health|convict\w*|crim\w*|felon\w*|arrest\w*|social security|ssn|guilty|charged|charges|offen[cs]es?|jail|prison|incarcerat\w*|probation|parole|misdemeanou?rs?|court|laws?|legal (?:matters?|actions?|proceedings?)|driving (?:record|history)|conditions?|recovery|medications?|vaccin\w*|immuni\w*|covid\S*|illness\w*|diseases?|injur\w*|surger\w*|drugs?|marijuana|smok\w*|tobacco|nicotine|alcohol|impairments?|accommodat\w*|essential functions|males?|females?|m[ae]n|wom[ae]n|non-?\s?binary|gender-?\s?queer|cis|cisgender|identify|african|asian|caucasian|biracial|indigenous|native (?:american|hawaiian|people)s?|alaska native|pacific islanders?|middle eastern|arab|black|white|brown|of colou?r|bipoc|skin colou?r|ancestry|national origin|latin(?:e|os|as|es)|chican[oax]|spanish (?:origin|descent)|military|armed (?:forces|services)|national guard|marine corps|marines|coast guard|air force|space force|navy|army|active duty|service ?-?members?|uniformed services?|impaired|chronic|handicap\w*|cc-?\s?305|neuro-?\s?diver\w*|sexuality|queer|gay|lesbian|bisexual|heterosexual|homosexual|asexual|pansexual|lgbt\S*|trans|transsexual|assigned at birth|raza|etnia|g[e\u00e9]nero|discapacidad|orientaci[o\u00f3]n sexual|transg[e\u00e9]nero|pronombres?)\b/i;
  // My answers. The ids are the ones the filler knows (extension/src-apply/apply/questions-data.js, SETTINGS)
  var CONTACT = [['firstName', 'First name', 'given-name', 1], ['lastName', 'Last name', 'family-name', 1], ['email', 'Email', 'email', 1], ['phone', 'Phone', 'tel', 1], ['city', 'City', 'address-level2', 1], ['state', 'State', 'address-level1', 1], ['zip', 'ZIP code', 'postal-code', 0], ['linkedin', 'LinkedIn', 'url', 0]];
  var PRIVATE = ['gender', 'race', 'hispanic', 'veteran', 'disability', 'orientation', 'pronouns', 'trans'];
  var STATES = 'AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' ');
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; }
  function add(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.append(arguments[i]); return p; }
  function button(cls, words, f, key) { var b = el('button', cls, words); b.type = 'button'; if (key) b.dataset.key = key; if (f) b.addEventListener('click', function () { f(b); }); return b; }
  function safe(v) { try { var u = new URL(v); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch (e) { return ''; } }
  function out(cls, words, url) { var a = el('a', cls, words); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; }
  function n(count, one, more) { return count + ' ' + (count === 1 ? one : more || one + 's'); }
  function flat(t) { return String(t).replace(/\s+/g, ' ').trim().toLowerCase(); }
  function keeps(q) { var t = String(q.ask).replace(/\b(in|within|for) the (U\.?S\.?A?\.?|United States( of America)?)(?=\W|$)/gi, ''); return !q.aboutUs && q.kind !== 'many' && q.kind !== 'long' && !HERE.test(t) && !OWN.test(t); }
  function lost(e) { return !/signed-out|server|closed|resume|no file/.test(String(e && e.message)) && (root.navigator.onLine === false || (e && (e.name === 'TypeError' || e.name === 'AbortError'))); }
  function gently() { return root.matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'; }
  function chevron(b) { b.insertAdjacentHTML('afterbegin', '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>'); return b; }
  function greenhouse(url) { return /^https:\/\/(job-boards|boards)\.greenhouse\.io\/[\w-]+\/jobs\/\d+\/?(?:[?#]|$)/.test(String(url)); }
  // First and last name, only where the words can be split in one way: two words, or a single letter between them. "Anna Maria Rossi" is asked (as extension/src-apply/apply/person.js does it)
  function named(name) { var m = String(name || '').trim().split(/\s+/); return m.length === 2 ? m : m.length === 3 && /^\p{L}\.?$/u.test(m[1]) ? [m[0], m[2]] : null; }
  var PART = /^(?:professional |work |relevant |career |core |key |technical )?(?:summary|profile|objective|experience|history|skills|education|employment(?: history)?|certifications?)$/i;
  // the top of a resume, as far as it is certain. The person checks it before anything uses it
  function fromResume(text) {
    var lines = String(text || '').replace(/\*\*/g, '').split('\n').slice(0, 12), to = lines.findIndex(function (l, i) { return i > 0 && PART.test(l.replace(/^[#\s]+|[:\s]+$/g, '')); }), top = (to > 0 ? lines.slice(0, to) : lines).join('\n'), p = {}, m, far;      // only what stands over the first part: below it a town is an employer's
    m = top.split('\n').map(function (l) { return l.trim(); }).filter(Boolean)[0] || ''; if (/^\p{Lu}[\p{L}'\u2019.-]*( [\p{L}'\u2019.-]+){1,3}$/u.test(m) && !/resume|curriculum|engineer|manager|summary/i.test(m)) { if (m === m.toUpperCase()) m = m.toLowerCase().replace(/(^|[\s'\u2019-])\p{L}/gu, function (c) { return c.toUpperCase(); }); m = named(m); if (m) { p.firstName = m[0]; p.lastName = m[1]; } }
    if ((m = /[\p{L}\p{N}_.+'\u2019-]+@[\w-]+(\.[\w-]+)+/u.exec(top))) p.email = m[0].replace(/\u2019/g, "'").replace(/^['.]+/, '');
    // a number from abroad stays whole: without its "+63" or "0063" it is somebody else's here. And then "Berlin, DE" is no town in Delaware
    if ((far = /(?:\+|\b00)(?!1)\d[\d ().-]{6,18}\d/.exec(top))) p.phone = far[0]; else if ((m = /(\+?1[ .-]?)?\(?\b\d{3}\)?[ .-]?\d{3}[ .-]?\d{4}\b/.exec(top))) p.phone = m[0].trim();
    if (!far && (m = /(\p{Lu}[\p{L}.' -]{1,40}), ?([A-Z]{2})(?!\p{L})( \d{5})?/u.exec(top)) && STATES.indexOf(m[2]) >= 0) { p.city = m[1].trim(); p.state = m[2]; if (m[3]) p.zip = m[3].trim(); } else if (!far && root.ATSApplyKnown && (m = root.ATSApplyKnown.town(top))) { p.city = m.city; p.state = m.state; if (m.zip) p.zip = m.zip; }      // "Plano, Texas"
    if ((m = /(https?:\/\/)?([a-z]{1,3}\.)?linkedin\.com\/in\/[^\s|,)\]>"]+/i.exec(String(text || '')))) p.linkedin = root.ATSApplyKnown && root.ATSApplyKnown.link ? root.ATSApplyKnown.link(m[0]).url || '' : m[0]; if ((m = /(https?:\/\/)?(www\.)?github\.com\/[\w-]+(?![\w\/-])/i.exec(top))) p.github = m[0];
    if ((m = (top.match(/\b(?:https?:\/\/|www\.)[^\s|,)]+/gi) || []).filter(function (u) { return !/linkedin\.com|github\.com/i.test(u); })[0])) p.website = m; return p;
  }

  // Is this the same person on both papers? Only when a name can be read on top of both and it is the same one. A job title, a heading or a town is no name
  var NO_NAME = /\b(resume|curriculum|vitae|cv|summary|profile|objective|experience|education|skills?|contact|engineer\w*|developer|manager|assistant|technician|specialist|analyst|nurs\w+|driver|cashier|supervisor|coordinator|associate|director|designer|teacher|clerk|representative|administrator|consultant|operator|worker|server|services?|professional|weld\w+|warehouse|retail|customer|store|sales|care|mechanic|construction|healthcare|logistics|marketing|accountant|electrician|plumber|executive|officer|intern|student|graduate|certified|licensed|registered|security|office|team|lead|senior|junior|inc|llc|company|group|street|road|avenue|phone|email|address|page|applicant|candidate|name|united|states|new|san|north|south|texas|california|florida|york|city)\b/i;
  function topName(text) {
    var l = String(text || '').split('\n').map(function (x) { return x.replace(/[*#_>]/g, ' ').replace(/\s+/g, ' ').trim(); }).filter(Boolean); if (/^(resume|r\u00e9sum\u00e9|curriculum vitae|cv):?$/i.test(l[0] || '')) l.shift(); l = (l[0] || '').split(/ ?[,|\u2022\u00b7\u2013\u2014] ?| - /)[0].trim();
    if (!/^\p{L}[\p{L}.'\u2019-]*( \p{L}[\p{L}.'\u2019-]*){1,3}$/u.test(l) || NO_NAME.test(l)) return null;
    l = l.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/['\u2019.]/g, '').split(/[ -]+/).filter(Boolean); return l.length > 1 && l[0].length > 1 && l[l.length - 1].length > 1 ? l : null;
  }
  function samePerson(a, b) {
    a = topName(a); b = topName(b); if (!a || !b || a[0] !== b[0] || a[a.length - 1] !== b[b.length - 1]) return false;
    var x = a.slice(1, -1).map(function (w) { return w[0]; }).join(''), y = b.slice(1, -1).map(function (w) { return w[0]; }).join(''); return !x || !y || x === y;      // two other middle names are two people
  }

  function mount(o) {
    var jobs = [], sites = null, loaded = false, trouble = '', signedOut = false, timer = 0, asking = null, missed = 0, mines = {}, day = null, allow = null, busy = {}, drafts = {}, codes = {}, toldCode = {}, gone = {}, notes = {}, tries = {}, wantOut = {}, cleared = {}, born = {}, ownStop = {};
    var me = null, yesWords = '', kept = [], meState = '', meAsk = null, view = '', now = '', came = false, y = 0, focusBack = null, shown = '', quiet = 0, chain = Promise.resolve(), waits = 0, spent = { seconds: 0, taps: 0 }, seenAt = 0, iframe = null, copies = {}, form = null;
    document.addEventListener('pointerdown', function () { touch(1); }, true); document.addEventListener('keydown', function () { touch(1); }, true); document.addEventListener('scroll', function () { touch(0); }, { passive: true, capture: true });

    var K = root.ATSApplyKnown || { topic: function () { return ''; }, prefill: function () { return null; }, learn: function () { return null; }, private_: function () { return false; }, LEGAL: [] }, knows_ = {}, privGone = false, privRedo = '', privData = null, plains = {};
    // written questions (assets/flow/apply-suggest.js). Without it, or for who does not have it, everything is as before
    var S = root.ATSSuggest && o.suggest ? root.ATSSuggest.make({ on: function () { return true; }, ask: o.suggest, me: function () { return me; }, save: function (next) { me = next; return o.calls.saveMe(next).then(function (r) { if (!r || r.ok === false) throw new Error('server'); }); }, kept: function () { return kept; },
      forget: function (ask) { return o.calls.forget(ask).then(function () { kept = kept.filter(function (k) { return k.ask !== ask; }); }); }, ready: function () { return meState === 'ok' ? Promise.resolve() : readMe(); }, who: o.me || '', form: function (x) { return (x.asks || []).map(function (z) { return z.ask; }).concat((x.agrees || []).map(function (a) { return a.text; }), (x.rows || []).map(function (r) { return r[0]; })).join('\n'); }, other: function (q) { return !!K.topic(q.ask) || !!ownWords(q) || K.private_(q.ask); }, resume: function (x) { var j = o.store.get(x.id); return (with_[x.id] || {}).resume || j && j.resumeId || ''; }, big: big }) : { is: function () { return false; }, warm: function () {}, unread: function () { return false; }, skip: function () {}, anew: function () {}, sent: function () {}, list: function () { return []; } };
    function card(id) { return jobs.filter(function (x) { return x.id === id; })[0] || null; }
    function name(x) { return [x.title, x.company].filter(Boolean).join(' at '); }
    function stopped(x) { return x.state === 'needs you' && x.code === 'stopped'; }
    // "Nothing was sent" is only true while the resume never left for the company's page
    function stopWords(x) { return !x || !x.fileOut ? 'Nothing was sent.' : x.why || 'Your application was not submitted. The company may already have your resume file.'; }
    // the company emailed a code and waits for it: 'code' is the screen where it is typed
    function wants(x) { return x.code === 'emailed' && (x.state === 'confirm with employer' || x.state === 'sending' && x.live); }
    function heard(t) { t = String(t); var at = t.search(/thank(s| you)\b|(your )?(application|submission) (has been|was|is) (received|submitted|sent)/i), two = ((at < 0 ? t : t.slice(at)).match(/[^.!?]+[.!?]*/g) || [t]).slice(0, 2).join('').trim(); return two.length > 220 ? two.slice(0, 220).replace(/\s+\S*$/, '') + '\u2026' : two; }      // the two sentences that say it, not the whole page around them
    function late(x) { return x.state === 'needs you' && x.code === 'nocode'; }      // no code went in: proven, so the company does not have it
    function state(x) { return busy[x.id] === 'code' ? 'checking' : wants(x) ? 'code' : busy[x.id] === 'send' && x.state === 'check' ? 'sending' : letterOf(x) === 'wait' ? 'working' : x.live && x.state === 'sending' ? 'needs you' : x.state; }
    function later(x) { return /^(queued|sending)$/.test(x.state) && x.from > Date.now(); }      // kept for their next day
    // "tomorrow", or the day by name
    function dayOf(ms) { var d = new Date(ms), t = new Date(); t.setDate(t.getDate() + 1); return !(ms > 0) || d.toDateString() === t.toDateString() ? 'tomorrow' : 'on ' + d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }); }
    function full(ms) { return 'You used all' + (day && day.used >= day.limit ? ' ' + day.limit : ' your') + ' applications for today. You can go on ' + dayOf(ms || day && day.next) + '.'; }
    function inLine(x) { return x.state === 'sending' && !x.live && (later(x) || x.line > 0 || x.waits === 'company'); }      // Send was pressed, and it waits for a free place
    function word(x) { var k = blank(x); return x.practice && x.state === 'sent' ? ['Test, not sent', 'sent'] : stopped(x) ? ['Stopped', 'wait'] : late(x) ? ['Not sent', 'bad'] : k ? [n(k, 'question') + ' left', 'you'] : letterOf(x) === 'ask' && state(x) === 'check' ? ['Your cover letter is not ready yet', 'ask'] : later(x) ? [dayOf(x.from) === 'tomorrow' ? 'For tomorrow' : 'For later', 'later'] : inLine(x) ? ['In line to send', 'run'] : x.state === 'queued' && (x.line > 0 || x.waits === 'company') ? ['In line', 'run'] : WORDS[state(x)]; }
    // what only the person can answer, one after the other: { q } a question or { a } a text to agree to
    function todo(x) { if (['queued', 'working', 'check'].indexOf(state(x)) < 0) return []; var d = draft(x); return (x.asks || []).filter(function (q) { return !d.done[q.ask]; }).map(function (q) { return { q: q }; }).concat((x.agrees || []).filter(function (a) { return !d.done[a.id + a.text]; }).map(function (a) { return { a: a }; })); }
    // what is still empty after everything we know: those are the questions. A filled-in one is only looked at
    function blank(x) { var l = todo(x); return l.filter(function (t) { return t.a || !preOf(x, t.q); }).length; }
    function preOf(x, q) { if (q.now) return null; var k = knows_[x.id], d = draft(x); if (!k || !k.ok) return null; if (d.typing[q.ask] !== undefined || d.answers[q.ask] !== undefined) return [].concat(d.typing[q.ask] || d.answers[q.ask] || '').join('') ? { value: d.typing[q.ask] || d.answers[q.ask] } : null; return K.prefill(q, { me: me, kept: kept, profile: k.profile, town: k.town, townFrom: k.townFrom, worked: k.worked, pay: payOf(x) }); }
    /** What their resumes say for one job: the town, and if they worked at this company. Read on this page only. Somebody else's resume is never read for it (samePerson). */
    function know(id, company, rid, text) {
      var k = knows_[id]; if (k && (k.ok || k.going) && (!rid || k.rid === rid)) return k.going || Promise.resolve(k); k = knows_[id] = { rid: rid };
      return k.going = (async function () {
        try {
          if (!text) text = rid ? await o.text(rid) : ''; text = String(text || ''); var list = o.resumes().filter(function (r) { return r.id !== rid; }).slice(0, 40), all = [text].concat((await Promise.all(list.map(function (r) { return Promise.resolve(o.text(r.id)).catch(function () { return ''; }); }))).filter(function (t) { return samePerson(text, t); }));
          var mine = all.map(fromResume), at = mine.findIndex(function (g) { return g.city; }); k.profile = Object.assign({}, about(text), me && me.profile); if (at >= 0) { k.town = mine[at]; k.townFrom = at ? 'From another resume of yours' : 'From your resume'; if (!k.profile.city && !k.profile.abroad) { k.profile.city = mine[at].city; k.profile.state = mine[at].state; } }
          k.worked = K.worked ? K.worked(company, all, null) : null; if (k.worked && k.worked.is !== 'no') { await file_('/extension/src-apply/apply/person.js', function () { return root.applyPerson; }); k.worked = K.worked(company, all, root.applyPerson.read); }      // the reader of the jobs is only fetched when the name stands somewhere
        } catch (e) {} k.ok = true; k.going = null; return k;
      })();
    }
    var files_ = {};
    function file_(at, there) { if (there()) return Promise.resolve(); return files_[at] = files_[at] || new Promise(function (yes, no) { var x = document.createElement('script'); x.src = root.ATSFile ? root.ATSFile(at) : at; x.onload = yes; x.onerror = function () { delete files_[at]; no(new Error('file')); }; document.head.append(x); }); }
    function knowCard(x) { var w = with_[x.id] || {}, j = o.store.get(x.id), k = knows_[x.id]; if (k && (k.ok || k.going)) return; know(x.id, x.company, w.resume || j && j.resumeId || o.best()).then(function () { shown = ''; paint(); }); }
    // mines: handed over right now, our server does not have them yet. Everything else is a card of the server
    function locals() { return Object.keys(mines).filter(function (id) { return !card(id); }).map(function (id) { return mines[id]; }); }
    function moving() { return locals().some(function (p) { return !p.why && !p.need.length; }) || jobs.some(function (x) { return MOVING.indexOf(state(x)) >= 0; }); }
    // everything that is not over: what needs the person first, then what waits for a word from them, then what runs, in the order of our server
    function openOnes() {
      var list = jobs.filter(function (x) { return x.state !== 'sent' && !(x.state === 'not confirmed' && (x.told || (o.store.get(x.id) || {}).stage === 'applied')) && busy[x.id] !== 'out'; }).concat(locals()), of = function (x) { return wants(x) ? 0 : { you: 1, ask: 2, bad: 3, wait: 4, run: 5, later: 6 }[wordOf(x)[1]]; };
      return list.map(function (x, i) { return [x, of(x), wants(x) ? x.codeTill || 0 : x.line || 0, i]; }).sort(function (a, b) { return a[1] - b[1] || a[2] - b[2] || a[3] - b[3]; }).map(function (a) { return a[0]; });
    }
    function wordOf(x) { return card(x.id) || x.state ? word(x) : x.tailoring && !x.why ? ['Tailoring', 'run'] : x.maybe ? ['Not sure yet', 'ask'] : CARE.test(x.reason) ? ['One question', 'you'] : x.why ? ['Not sent', 'bad'] : x.need.length ? [n(x.need.length, 'question') + ' left', 'you'] : x.unsure ? ['Checking', 'run'] : WORDS.queued; }
    // the next one the person can finish without waiting: a code, open questions, or ready to send
    function nextUp(not) { return openOnes().filter(function (x) { return x.id !== not && wordOf(x)[1] === 'you'; }); }

    // ================================================================ asking the server
    // something may be going out right now, or goes out by itself: then nobody can say that nothing is sent
    function onItsWay() { return !loaded || jobs.some(function (x) { return busy[x.id] === 'send' || /^(sending|checking)$/.test(x.state) || x.consent && /^(queued|working)$/.test(x.state); }) || locals().some(function (p) { return p.consent && p.posted; }); }
    // our server has this one, so the page's own note of it goes. Not while its last try is being taken off: that card is the old one
    function tidy(x) {
      var p = mines[x.id]; if (!p) return; if (!p.clearing) { delete mines[x.id]; return; }
      if (p.unsure && !--p.unsure) { delete mines[x.id]; if (!/^(sent|sending|checking|not confirmed)$/.test(x.state)) o.say(name(x) + ' was not started again: our server did not answer. Try once more.', null, true); }
    }
    // what only this page knows yet (the tailoring, the handing over) is noted in this tab, so a reload goes on with it. Names and numbers of the job only, never an answer or a word of the resume
    var GOING = 'atshack:going', wokenUp = false;
    function noteGoing() { try { var l = locals().filter(function (p) { return !p.why && !p.out && !p.consent && !p.tomorrow; }).map(function (p) { var j = p.job; return { id: p.id, title: j.title, company: j.company, place: j.place, pay: j.pay, url: j.url, feed: j.feed, resume: p.from || j.resume, tailor: !!j.tailor, decide: !!j.decide, way: j.way || '', letter: !!j.letter, own: !!j.own, paper: j.paper || '', posting: j.tailor || j.decide ? String(j.posting || '').slice(0, 50000) : '', at: p.at }; }); if (l.length) root.sessionStorage.setItem(GOING, JSON.stringify({ me: o.me || '', jobs: l })); else root.sessionStorage.removeItem(GOING); } catch (e) {} }
    // the moment between the press and the row of the job in Applications: a refresh right there may not lose it either (12-31)
    var PRESSED = 'atshack:pressed', pressedNow = [];
    function notePressed() { try { if (pressedNow.length) root.sessionStorage.setItem(PRESSED, JSON.stringify({ me: o.me || '', jobs: pressedNow })); else root.sessionStorage.removeItem(PRESSED); } catch (e) {} }
    async function wakePressed() {
      var k = null; try { k = JSON.parse(root.sessionStorage.getItem(PRESSED) || 'null'); root.sessionStorage.removeItem(PRESSED); } catch (e) {}
      if (!k || k.me !== (o.me || '') || !Array.isArray(k.jobs)) return;
      for (var i = 0; i < k.jobs.length; i++) { var j = k.jobs[i]; if (!j || !j.url || Date.now() - j.at > 5 * 60000) continue;
        var mine = o.store.jobs().filter(function (x) { return x.url === j.url; })[0]; if (mine && (mine.stage !== 'saved' || card(mine.id) || mines[mine.id])) continue;
        try { var id = mine ? mine.id : o.store.newId(); if (!mine) await o.store.add(id, { title: j.title, company: j.company, url: j.url, posting: j.posting || '', stage: 'saved', resumeId: '' }); start(Object.assign({}, j, { id: id, retry: true, still: true })); } catch (e) { o.say('That did not work. Nothing was sent. Try again.', null, true); } }
    }
    function wakeUp() {
      if (wokenUp) return; wokenUp = true; var k = null; try { k = JSON.parse(root.sessionStorage.getItem(GOING) || 'null'); } catch (e) {}
      if (!k || k.me !== (o.me || '') || !Array.isArray(k.jobs)) return; k.jobs.forEach(function (j) { var mine = j && o.store.get(j.id); if (!mine || mine.stage !== 'saved' || card(j.id) || mines[j.id] || Date.now() - j.at > 15 * 60000) return; start(Object.assign({}, j, { posting: j.posting || mine.posting || '', retry: true, still: true })); });
    }
    // which saved resume and which letter went along with an application: numbers only, so they can be opened and changed in the last look
    var WITH = 'atshack:with', with_ = {}; try { var w0 = JSON.parse(root.localStorage.getItem(WITH) || 'null'); if (w0 && w0.me === (o.me || '')) with_ = w0.jobs || {}; } catch (e) {}
    // The cover letter can be finished later than the resume. Their form is filled in meanwhile; then the job waits for the letter ('wait', shown as working), and after that they choose ('ask'). A form without a place for one waits for nothing
    function letterOf(x) { var w = with_[x.id]; return !w || !w.late || x.state !== 'check' || x.letter || x.letterAsked === false || mines[x.id] ? '' : Date.now() - w.late < (root.ATS_LETTER_WAIT || 3e5) ? 'wait' : 'ask'; }
    function letters() {
      if (signedOut || !o.letterFile) return; var l = jobs.filter(letterOf); if (!l.length) return; paint();
      l.forEach(function (x) { var w = with_[x.id], k = 'letter' + x.id; if (busy[k] > Date.now() || busy[x.id]) return; busy[k] = Date.now() + (root.ATS_LETTER_EVERY || 1e4);
        o.letterFile(w.paper, '').then(function (f) { if (!f || with_[x.id] !== w || !card(x.id) || !letterOf(card(x.id)) || busy[x.id]) return; noteWith(x.id, Object.assign({}, w, { late: 0, letter: w.paper })); delete sheets[x.id]; o.say('Your cover letter is ready. We add it to ' + (x.company || 'the company') + '\u2019s form.'); again(card(x.id)); }).catch(function () {}); });
    }
    function noteWith(id, x) { with_[id] = x; try { var k = Object.keys(with_).slice(-60), j = {}; k.forEach(function (i) { j[i] = with_[i]; }); root.localStorage.setItem(WITH, JSON.stringify({ me: o.me || '', jobs: j })); } catch (e) {} }
    // ================================================================ sent without a last look
    // The press on Apply was the go-ahead. When every answer is known it goes out by itself: only where the page says so (window.ATS_APPLY_GO, one switch for everybody), never the first application of a person,
    // never for who asked to see each one, and never twice by itself. HOLD seconds are for Undo. What only they know, and every text they agree to, is asked first as always
    var HOLD = 5000, holds = {}, EACH = 'atshack:each', FIRST = 'atshack:first';
    function byKey(k) { try { return root.localStorage.getItem(k) === (o.me || '1'); } catch (e) { return false; } }
    // "Show me each one before it goes" stands on our server, so it holds on every device. This browser's own note is only for the time before the server has answered, and for an older server
    var choices = null, still = [], CARE = /^(employer|signs)$/;
    function eachOne(v) {
      if (v !== undefined) { setKey(EACH, v); if (choices) { choices.first = v; o.calls.choices({ first: v }).then(function (a) { if (!a.ok) throw 0; }).catch(function () { choices.first = !v; setKey(EACH, !v); shown = ''; paint(); o.say('That was not saved. Check your connection and try again.', null, true); }); } }
      return choices ? choices.first === true : byKey(EACH);
    }
    function setKey(k, on) { try { if (on) root.localStorage.setItem(k, o.me || '1'); else root.localStorage.removeItem(k); } catch (e) {} }
    function sentBefore() { if (byKey(FIRST)) return true; var yes = jobs.some(function (x) { return x.state === 'sent' && !x.practice; }) || o.store.jobs().some(function (j) { return j.stage !== 'saved' && /^(What was sent on |Sent by Autopilot)/m.test(j.notes || ''); }); if (yes) setKey(FIRST, true); return yes; }
    function goes(x) { var w = with_[x.id], sh = sheets[x.id]; return false && !!w && w.go === 1 && !busy[x.id] && !notes[x.id] && state(x) === 'check' && !x.practice && !x.fileOut && !todo(x).length && !(sh && !sh.over) && !unsaved() && !eachOne() && sentBefore(); }
    // "Use this for all my applications" was ticked with words that promise a look before each Send: then there is a look
    function promised() { return !!(me && me.yes && /before I press Send/i.test(me.yes.words || '')); }
    function letGoOut() { var l = jobs.filter(goes); if (!l.length) return; if (meState !== 'ok') return void readMe().then(function () { shown = ''; paint(); }, function () {}); if (!promised()) l.forEach(function (x) { sendNow(x, undefined, true); }); }
    function hold(x) {      // -> true when it may go
      return new Promise(function (ok) {
        function over(yes) { if (holds[x.id] !== h) return; clearTimeout(h.t); delete holds[x.id]; var w = Object.assign({}, with_[x.id], { go: yes ? 2 : 0 }); noteWith(x.id, w); ok(yes); } var h = holds[x.id] = { no: function () { over(false); }, t: setTimeout(function () { over(true); }, HOLD) };
        o.say('Every answer is there. It goes to ' + (x.company || 'the company') + ' now.', [['Undo', h.no]]);
      });
    }
    function look() { if (asking) return asking; asking = ask().then(function () { asking = null; }); return asking; }
    async function ask() {
      clearTimeout(timer); var asked_ = Date.now();
      try {
        var a = await o.calls.jobs(); if (!a || !Array.isArray(a.jobs)) throw new Error('server');
        var jobs_ = jobs; jobs = a.jobs.filter(function (x) { return x && typeof x.id === 'string' && WORDS[x.state] && !(cleared[x.id] >= asked_); }); jobs_.forEach(function (x) { if (born[x.id] >= asked_ && !card(x.id)) jobs.push(x); });      // this list was asked for before our server had that one
        if (Array.isArray(a.sites)) sites = a.sites; day = a.day && a.day.limit > 0 ? a.day : null; 
        allow = a.consent && a.consent.on === true && a.consent.version && /<company>/.test(a.consent.words || '') ? a.consent : null;      // sending without asking again: only while our server allows it
        trouble = ''; signedOut = false; missed = 0; loaded = true; if (!wokenUp) { wakeUp(); wakePressed(); }
        jobs.forEach(function (x) { if (busy[x.id] === 'send') back(x); tidy(x); if (x.state === 'sent') book(x); if (wants(x)) callFor(x); }); locals().forEach(function (p) { if (p.unsure && !--p.unsure) { p.posted = false; p.maybe = !!p.clearing; p.why = p.clearing ? 'We could not see how the last try ended, so we did not start again. Check your email, then press Try again.' : 'It did not start. Nothing was sent.'; p.clearing = false; } }); letGo(); resend(); Object.keys(wantOut).forEach(function (id) { var p = wantOut[id]; if (card(id)) { delete wantOut[id]; setTimeout(function () { takeOut(p); }); } else if (!mines[id] || !mines[id].unsure) { delete wantOut[id]; if (mines[id] === p) delete mines[id]; o.say(BLIND); } });
      } catch (e) { signedOut = /signed-out/.test(e.message); trouble = signedOut ? 'Sign in again to see where it stands.' : lost(e) ? 'No connection right now. ' + (onItsWay() ? 'This page shows how it stands when you are online again.' : 'Nothing is sent without you.') : 'Our server did not answer. Nothing is lost.'; missed++; }
      if (loaded && meState !== 'ok' && meState !== 'wait' && jobs.some(function (x) { return todo(x).length || state(x) === 'check'; })) readMe().then(function () { shown = ''; paint(); }, function () {});
      jobs.forEach(function (x) { if (x.state === 'needs you' && x.code === 'plus' && !plains[x.id] && !busy[x.id] && !mines[x.id]) { plains[x.id] = 1; if (root.ATSReplyMail) root.ATSReplyMail.noPlus(x.id, true); again(x); o.say(name(x) + ' does not take your +jobs address. We use your normal one, so this one is not live tracked.'); return; }      // once by itself, in the form and in the files
        if (state(x) === 'check' || todo(x).length) { knowCard(x); if (view === 'apply' && now === x.id) S.warm(x); } if (privRedo === x.id && state(x) === 'check' && !busy[x.id] && !mines[x.id]) { privRedo = ''; again(x); } });
      paint(); var going = moving() || Object.keys(mines).some(function (id) { return mines[id].unsure; }) || unsaved() || locals().some(function (p) { return p.unsure; }) || Object.keys(busy).length || jobs.some(function (x) { return wants(x) || x.live; });
      if (!signedOut && (missed ? missed < 20 && !document.hidden : going)) timer = setTimeout(look, document.hidden ? 20000 : missed ? Math.min(60000, EVERY * missed) : jobs.some(function (x) { return x.state === 'checking'; }) ? EVERY / 2 : EVERY);
    }
    // after Send: the server went on with it, or the form came back changed, or the press never arrived (the server refuses a second one by itself)
    function back(x) { var g = gone[x.id]; if (x.state !== 'check') { delete busy[x.id]; delete gone[x.id]; } else if (g && (g.seen !== x.seen || Date.now() - g.at > 20000)) { notes[x.id] = g.seen !== x.seen ? NO.changed : 'It was not sent. Press Send again.'; delete busy[x.id]; delete gone[x.id]; draft(x).seen = ''; reopen(x, g.seen !== x.seen); } }
    // what the server still asks, or asks in another way, is open again
    function reopen(x, all) { var d = draft(x); if (all) S.anew(x); (x.asks || []).forEach(function (q) { var v = d.answers[q.ask], list = q.options || [], fits = v && v.length && (!list.length || [].concat(v).every(function (z) { return list.indexOf(z) >= 0; })); if (all || !fits) delete d.done[q.ask]; if (!fits) delete d.answers[q.ask]; }); if (all) (x.agrees || []).forEach(function (a) { delete d.done[a.id + a.text]; }); }
    function soon(ms) { clearTimeout(timer); timer = setTimeout(look, ms || 900); }
    function paint() {
      var s = JSON.stringify([jobs, busy, locals().map(function (p) { return [p.id, p.why, p.need.length, !!p.unsure, !!p.tailoring]; }), trouble, day, allow, unsaved(), jobs.map(letterOf)]); noteGoing(); tellSteps(); if (s === shown) return; shown = s; letGoOut();
      line(); o.paint(); if (view === 'apply') { page(false); hint(); } top_(); kept_ = kept_.filter(function (z) { return z.node.isConnected; }); kept_.forEach(drawRows);
    }
    function hint() { var w = o.view.querySelector('.ap-wait'); if (w && w.textContent !== keepWords()) w.textContent = keepWords(); var t = o.view.querySelector('.ap-trouble'); if (t && t.textContent !== trouble) { t.textContent = trouble; t.hidden = !trouble; } }
    // it was sent: the job moves to Applied and what was sent is written into its notes, once
    async function book(x) {
      if (x.practice) return;      // a test: nothing went to the company, so the job stays where it is
      var j = o.store.get(x.id); if (!j || j.stage !== 'saved' || busy['book' + x.id]) return; busy['book' + x.id] = 1; var notes = j.notes || '';
      try { if (x.copy) { var c = copies[x.id] = await o.calls.copy(x.id), day = new Date(c.at || x.at || Date.now()).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); notes = (notes ? notes + '\n\n' : '') + 'What was sent on ' + day + '\n' + sentRows(c).map(function (r) { return r[0] + ': ' + (r[1] || 'Left empty'); }).concat(emptyOf(c).map(function (q) { return q + ': Left empty'; })).join('\n'); } } catch (e) { delete busy['book' + x.id]; if ((tries[x.id] = (tries[x.id] || 0) + 1) < 4) return void setTimeout(look, 4000); }
      try { await o.store.save(x.id, { stage: 'applied', notes: notes.slice(0, 20000) }); } catch (e) {} delete busy['book' + x.id];
    }
    function emptyOf(c) { return (Array.isArray(c.leftEmpty) ? c.leftEmpty : []).map(String).filter(Boolean); }
    function sentRows(c) { return (Array.isArray(c.answers) ? c.answers : []).map(function (r) { return Array.isArray(r) ? r : [r.ask, r.answer]; }).filter(function (r) { return r[0]; }).map(function (r) { return [String(r[0]), Array.isArray(r[1]) ? r[1].join(', ') : String(r[1] || '')]; }); }

    // ================================================================ Apply
    function readMe_() { return meState === 'ok' ? null : readMe(); }
    function readMe() {
      if (meAsk) return meAsk; meState = 'wait';
      return meAsk = Promise.all([o.calls.me(), o.calls.answers()]).then(function (a) { me = a[0].me || null; var was_ = !choices && byKey(EACH); choices = a[0].choices || null; still = Array.isArray(a[0].still) ? a[0].still : []; if (choices) { if (was_ && !choices.first) eachOne(true); else setKey(EACH, choices.first === true); } yesWords = String(a[0].yesWords || ''); kept = (a[1].answers || []).filter(function (k) { return k && k.ask && typeof k.answer === 'string' && k.ask !== SKILLS; }); meState = 'ok'; if (S.move) setTimeout(function () { chain = chain.then(S.move).catch(function () {}); }); }, function (e) { meState = 'bad'; throw e; }).finally(function () { meAsk = null; });
    }
    async function press(job) {
      if (signedOut) return o.say(NO.link, null, true);
      if (job.id && stand(job.id)) return void open(job.id);
      // No form before the first application (12-31): it starts right away, and only what this company really asks and we cannot know comes up, once. My answers and Autopilot still have the whole list (setUp)
      return start(job);
    }
    function forSetup(resume, more) { return Object.assign({ me: me, yesWords: yesWords, about: function () { return Promise.resolve(resume ? o.text(resume) : '').then(about); }, save: async function (next) { var a = await o.calls.saveMe(next); if (!a.ok) throw new Error('server'); me = next; form = null; if (view === 'answers') answers(); } }, more); }
    // the words come from our server, with the company in them: what is recorded is what stood here
    function wordsFor(company) { return allow.words.replace('<company>', company || 'the company'); }
    // under Apply for me: one box for this job, not ticked. Who chose it for all jobs sees that instead, with the way to change it
    function agreeBox(job) {
      if (!allow) return null; var w = el('div', 'ap-allow');
      if (allow.all) return add(w, add(el('p'), document.createTextNode('We send this one without asking you again. '), button('jf-plain', 'Change that', function () { go('#answers'); })));
      var l = el('label', 'ap__keep'), i = el('input'), all = el('label', 'ap__keep'), j = el('input'); i.type = j.type = 'checkbox'; add(l, i, el('span', '', wordsFor(job.company))); add(all, j, el('span', '', 'Do this for all my jobs. You can change it in My answers.')); all.hidden = true;
      i.addEventListener('change', function () { all.hidden = !i.checked; if (!i.checked) j.checked = false; w.kind = !i.checked ? '' : j.checked ? 'all' : 'job'; }); w.version = allow.version; w.words = wordsFor(job.company); w.all = allow.words; j.addEventListener('change', function () { w.kind = j.checked ? 'all' : 'job'; }); return add(w, l, all);
    }
    function consentOf(job) { var kind = allow && (allow.all ? 'all' : job.agree && job.agree.kind), seen = job.agree; if (kind && seen && seen.words) return { version: seen.version, words: seen.words, kind: kind };      // the words that stood on the screen
      return kind ? { version: allow.version, words: wordsFor(job.company), kind: kind } : undefined; }
    // Our server stops what was on its way when the yes is taken back, and keeps it. One more call for each fills it in for a look. -> true when all of them will be asked about
    async function lookFirst(ids) {
      var left = ids.slice(), miss = 0, bad = false; left.forEach(function (id) { delete ownStop[id]; });
      for (var i = 0; left.length && i < 20; i++) {
        if (i) await new Promise(function (ok) { setTimeout(ok, 1000); }); if (asking) await asking; await look(); if (trouble) { if (++miss > 3) break; continue; }
        var still = []; for (var k = 0; k < left.length; k++) {
          var x = card(left[k]); if (!x || ownStop[x.id]) continue;
          if (stopped(x) && x.canAgain) { try { if ((await o.calls.again(x.id)).ok) continue; } catch (e) {} still.push(x.id); } else if (/^(queued|working)$/.test(x.state) || stopped(x) && x.canAgain === undefined && i < 3) still.push(x.id); else if (stopped(x)) bad = true;
        } left = still;
      }
      if (asking) await asking; look(); return !left.length && !bad;
    }
    var HALT = 'We stopped it, and it does not go out. Press Start again, and we ask you before we send it.';
    async function askFirst(b, x) { b.disabled = true; try { var a = await o.calls.unconsent(x.id); if (!a.ok && a.reason !== 'closed') throw new Error('server'); var sure = a.ok && await lookFirst([x.id]); o.say(!a.ok ? 'It is being sent already.' : sure ? 'We ask you before we send it.' : HALT); } catch (e) { b.disabled = false; return o.say('That did not reach our server. Press Stop if it should not go out.', null, true); } if (asking) await asking; look(); }
    // It is added and runs by itself: the person stays where they are. Undo takes it out again
    function added(p) {
      var tell = 'Notification' in root && root.Notification.permission === 'default' && !asked();
      o.say('We\u2019re on it: ' + name(p) + '.' + (p.job.say ? ' ' + p.job.say : '') + (tell ? ' Should we tell you when it needs you?' : ''), [['Undo', function () { undo(p); }]].concat(tell ? [['Yes, tell me', function () { try { root.Notification.requestPermission(); } catch (e) {} }]] : []));
      if (tell) try { root.localStorage.setItem('atshack:notice', 'asked'); } catch (e) {}      // once, never again
    }
    function asked() { try { return !!root.localStorage.getItem('atshack:notice'); } catch (e) { return true; } }
    var undoing = null;      // the same job pressed again right after Undo waits until it is really out
    function undo(p) { var u = undoing = takeOut(p).then(function () { if (undoing === u) undoing = null; }); return u; }
    async function takeOut(p) {
      busy[p.id] = 'out'; atOnce(p); if (o.back && p.job.feed) o.back(p.job.feed); paint();
      try {
        var end = await ended(p.id); if (end.kept) { delete busy[p.id]; paint(); return o.say(end.say); }
        if (p.job.fresh && end.none) await Promise.resolve(o.store.drop(p.id)).catch(function () {}); delete busy[p.id]; paint(); o.say(end.say);
      } catch (e) { delete busy[p.id]; held(p); var keep_ = p.consent && p.posted && !/^closing$/.test(e.message); if (keep_) wantOut[p.id] = p; paint(); look(); o.say(keep_ ? 'We could not reach our server. We take it out as soon as it answers, keep this page open.' : /^closing$/.test(e.message) ? 'We are still closing this one. Try again in a minute, from the list.' : 'We could not reach our server. Check this job in the list.', [['Open the list', function () { go('#jobs'); }]], true); }
    }
    // one application, stopped and off our server, and how it really ended. Its hand-over is waited for first: before that nobody can say that nothing was sent.
    //   -> { say, none: nothing at all went out, kept: it stays in the list }      throws when our server does not tell
    var BLIND = 'Taken out. We could not see how it ended. Check your email.', WENT = 'It had already gone out, sent to the company. It is under Applications.', OUT = ['sending', 'checking', 'sent', 'not confirmed', 'confirm with employer'];
    async function ended(id) {
      var p = mines[id]; if (p) { p.out = true; await Promise.resolve(p.going).catch(function () {}); }
      if (p && !p.posted && !card(id)) { if (mines[id] === p) delete mines[id]; if (p.maybe) return { say: BLIND }; return { say: 'Taken out. Nothing was sent.', none: true }; }
      var a = await o.calls.stopOne(id), x; if (a.ok !== true && a.reason && a.reason !== 'closed') throw new Error('server'); if (asking) await asking; await look(); if (trouble) throw new Error('server'); x = card(id);
      var early = p && p.early ? await p.early.catch(function () { return null; }) : null;
      if (x && OUT.indexOf(x.state) >= 0 && !inLine(x)) { if (mines[id] === p) delete mines[id]; return { kept: true, say: x.state === 'sent' ? WENT : 'It was already on its way. The list shows how it ends.' }; }
      var r = await o.calls.remove(id); cleared[id] = Date.now(); delete born[id]; if (r.gone && early && !early.gone) r = early; if (mines[id] === p) delete mines[id]; if (r.sent === 'yes' || r.sent === 'maybe') { await wentOut(id, r); return { say: r.sent === 'yes' ? WENT : 'We can\u2019t be sure it was stopped. Check your email.' }; }
      jobs = jobs.filter(function (z) { return z.id !== id; }); if (r.gone && x) return { say: 'It was already taken out.' }; if (r.gone && p && p.consent && p.early && !early) return { say: BLIND };      // it may have gone out by itself, and what our server said about it got lost
      return r.file || x && x.fileOut ? { say: 'Taken out. ' + stopWords({ fileOut: 1, why: x && x.why }) } : { say: 'Taken out. Nothing was sent.', none: true };
    }
    function held(p) { p.out = false; p.early = null; if (p.posted && !card(p.id)) p.unsure = 3; else if (!card(p.id) && !p.why) p.why = 'Stopped before it started. Nothing was sent.'; }      // our server did not tell: the row stays and is looked up
    async function wentOut(id, r) { jobs = jobs.filter(function (z) { return z.id !== id; }); var j = o.store.get(id); if (r.sent === 'yes' && j && j.stage === 'saved') await Promise.resolve(o.store.save(id, { stage: 'applied' })).catch(function () {}); }
    // it starts right after the press. The resume and the account say who applies; only what is in neither is asked first
    async function start(job) {
      var id; if (undoing) await undoing; if (!job.id) { var note = { title: job.title, company: job.company, place: job.place, pay: job.pay, url: job.url, feed: job.feed, resume: job.resume, tailor: !!job.tailor, decide: !!job.decide, way: job.way || '', own: !!job.own, posting: job.tailor || job.decide ? String(job.posting || '').slice(0, 50000) : '', at: Date.now() }; pressedNow.push(note); notePressed(); }
      function noted() { if (note) { pressedNow.splice(pressedNow.indexOf(note), 1); note = null; notePressed(); } }
      try { id = job.id || await job.row(); } catch (e) { noted(); return o.say('That did not work. Nothing was sent. Try again.', null, true); }
      if (mines[id] && mines[id].clearing && !mines[id].why || openOnes().some(function (x) { return x.id === id && wordOf(x)[1] === 'run'; })) { noted(); return true; }      // pressed twice: it already runs
      delete wantOut[id];
      var p = mines[id] = { id: id, title: job.title, company: job.company, place: job.place, pay: job.pay, url: job.url, consent: consentOf(job), all: !!(allow && allow.all), why: '', job: job, need: [], typing: {}, at: Date.now(), tailoring: !!(job.tailor && o.tailor) }; job.id = id; delete drafts[id]; noteWith(id, { go: 1 }); noteGoing(); noted();
      if (p.consent && p.consent.kind === 'all' && !allow.all) o.calls.consentAll({ all: true, version: p.consent.version, words: job.agree && job.agree.all || allow.words }).then(function (a) { if (a.ok) look(); else throw 0; }).catch(function () { o.say('This job goes out by itself. For your other jobs that was not saved, tick it again next time.', null, true); });
      paint(); if (!(view === 'apply' && now === id) && !job.still && !job.show && !job.decide) added(p); firstTime(p); p.going = run(p); return true;
    }
    // the very first one: its panel opens with the small private screen while we start, so the choice is there before the form is filled in
    function firstTime(p) { if (!K.privateBox || p.consent || privGone) return; p.first = (meState === 'ok' ? Promise.resolve() : readMe()).then(function () { if (privAsks() && mines[p.id] === p && !p.why && !view) { if (o.quiet) o.quiet(/^We\u2019re on it/); open(p.id); return true; } }, function () {}); }
    async function run(p) {
      var id = p.id, job = p.job;
      try {
        if (!String(job.title || '').trim()) throw new Error('title');      // never handed over without its name
        if (card(id)) { p.posted = p.clearing = true; var was = await o.calls.remove(id); p.posted = p.clearing = false; cleared[id] = Date.now(); if (was.sent === 'yes' || was.sent === 'maybe') { await wentOut(id, was); if (mines[id] === p) delete mines[id]; paint(); return o.say(was.sent === 'yes' ? WENT : 'It may have gone out already, so we did not start it again. Check your email.', null, true); } jobs = jobs.filter(function (x) { return x.id !== id; }); }
        if (job.decide) {      // pressed with one tap: which resume and whether a letter goes along is ours to choose, counted now
          var c_ = null; try { c_ = o.decide && await o.decide(id, job.way ? { way: job.way, from: job.resume } : null); } catch (e) {} if (mines[id] !== p || p.out) return; if (!c_) throw new Error('resume'); job.decide = false; Object.assign(job, c_); if (job.words) job.posting = job.words; p.tailoring = !!(job.tailor && o.tailor); paint(); if (!job.still) added(p);
        }
        if (!job.cared) { var care_ = await careFor(id, job); if (mines[id] !== p || p.out) return; if (care_) { p.tailoring = false; p.reason = care_[0]; p.why = care_[1]; if (o.quiet) o.quiet(/^We\u2019re on it/); return paint(); } }      // asked once, before a resume is made for it
        if (p.tailoring) {      // the resume for this job first. What fails here says so, and they choose: once more, or as it is
          p.from = job.resume; try { var made_ = await o.tailor({ job: id, from: p.from, posting: job.posting || '', letter: !!job.letter, again: !!job.retry }); job.paper = job.letter ? made_ : ''; if (!job.own) job.resume = made_; } catch (e) { if (mines[id] !== p || p.out) return; p.tailoring = false; p.untailored = true; p.reason = /none left/.test(e.message) ? 'none-left' : 'tailor'; p.why = /none left/.test(e.message) ? 'You used all your tailored resumes for this month. Nothing was sent.' : lost(e) ? 'No connection. Nothing was sent.' : 'We could not tailor your resume this time. Nothing was sent.'; return paint(); }
          if (mines[id] !== p || p.out) return; p.tailoring = false; job.tailor = false; p.from = ''; paint();
        }
        var got = await Promise.all([o.file(job.resume), o.text(job.resume), meState === 'ok' ? null : readMe()]); if (!got[0] || String(got[1] || '').trim().length < 50) throw new Error('resume'); if (mines[id] !== p || p.out) return;
        // the address where companies reply, when they use one (assets/reply-mail.js): the copy of the resume that goes out carries it, so form and resume say the same
        var R_ = root.ATSReplyMail, at_ = R_ && R_.use() && o.copy && !job.plain ? await R_.next() : null, tag_ = at_ && at_.address && at_.tracked ? at_.address : ''; if (mines[id] !== p || p.out) return;
        // the resume and the letter together carry it, or none of them. With their own Gmail a copy that can't be made never holds an application up: it goes with the normal address, and is not live tracked
        if (tag_) try { var c_ = await o.copy(job.resume, tag_), l_ = job.letter && o.letterFile ? await o.letterFile(job.paper || job.resume, tag_) : undefined; if (c_.file && c_.text) got = [c_.file, c_.text]; else if (at_.only) throw new Error('copy'); } catch (e) { if (!at_.only) throw l_ === undefined && c_ ? new Error('letter') : e; tag_ = ''; l_ = undefined; } if (mines[id] !== p || p.out) return;
        p.letter = null; if (job.letter && o.letterFile) { try { p.letter = l_ !== undefined ? l_ : await o.letterFile(job.paper || job.resume, tag_); } catch (e) { throw new Error('letter'); } if (mines[id] !== p || p.out) return; } var late_ = !!job.letter && !p.letter && !!o.letterFile; noteWith(id, { resume: job.resume, own: !!job.own, letter: p.letter ? job.paper || job.resume : '', go: 1, late: late_ ? Date.now() : 0, paper: late_ ? job.paper || job.resume : '' }); if (late_) p.consent = null;      // without the letter they were promised nothing goes out by itself
        p.file = got[0]; p.text = String(got[1]).slice(0, 50000);      // of a very long resume the first pages are enough to read from. The file goes whole
        p.profile = Object.assign({}, about(p.text), me && me.profile, onPaper(p.text)); await fromOthers(p.profile, job.resume, p.text); p.known = await know(id, job.company, job.resume, p.text); if (mines[id] !== p || p.out) return; if (p.profile.abroad) { delete p.profile.state; delete p.profile.zip; }      // they live outside the US: what looks like a state on the resume is none
        p.need = CONTACT.filter(function (k) { return k[3] && !p.profile[k[0]] && !(k[0] === 'state' && p.profile.abroad); }); paint(); if (!p.need.length) await handOver(p);
      } catch (e) { fell(p, e); }
    }
    /** They work there now, or the posting has signs of a fake job (assets/job-care.js): one line, and the choice is theirs. -> [reason, words] or null. What can't be looked at stops nobody */
    async function careFor(id, job) {
      var C = root.ATSJobCare; if (!C) return null; var mine = '', j = o.store.get(id) || {};
      try { mine = C.worksAt(await o.text(job.resume), job.company); } catch (e) {} if (mine) return ['employer', 'Your resume says you work at ' + mine + ' now. Nothing was sent. Do you still want to apply there?'];
      var s = []; try { s = C.signs({ title: job.title, company: job.company, url: job.url, text: job.posting || j.posting || '' }); } catch (e) {} return s.length ? ['signs', 'Look twice: this could be a fake job. ' + s[0].say + ' Nothing was sent. Do you still want to apply?'] : null;
    }
    /** What this resume does not say about how to reach them stands on another one of theirs: their own upload first, then the newest. Only from one with the same name on top as the resume that goes out.
     * A name that can't be read on either, or another one: nothing is taken and they are asked. Never over what is there. */
    async function fromOthers(p, sent, paper) {
      var want = ['linkedin', 'phone', 'github', 'website'], left = function () { return want.some(function (k) { return !p[k]; }) || !p.city && !p.abroad; }; if (!left()) return;
      var list = o.resumes().filter(function (r) { return r.id !== sent; }).sort(function (a, b) { return !!b.own - !!a.own; }).slice(0, 30), texts = await Promise.all(list.map(function (r) { return Promise.resolve(o.text(r.id)).catch(function () { return ''; }); }));
      for (var i = 0; i < list.length && left(); i++) { if (!samePerson(paper, texts[i])) continue; var g = fromResume(texts[i]); want.forEach(function (k) { if (!p[k] && g[k]) p[k] = g[k]; }); if (!p.city && !p.abroad && g.city) { p.city = g.city; p.state = g.state; if (g.zip) p.zip = g.zip; } }
    }
    // asked for once: a link of theirs goes to their saved answers, so no later form asks for it again
    var LINKS = [[/^(your |my )?linked ?in\b/i, 'linkedin', /linkedin\.com\/in\//i], [/^(your |my )?git ?hub\b/i, 'github', /github\.com\//i], [/^(your |my )?(personal |portfolio )?(web ?site|portfolio)\b/i, 'website', /\.\w{2,}/]];
    function keepLink(what) {
      var k = what.ask && !what.refused && typeof what.answer === 'string' && LINKS.filter(function (l) { return l[0].test(what.ask.trim()) && l[2].test(what.answer); })[0]; if (!k || me && me.profile && me.profile[k[1]]) return;
      me = Object.assign({ facts: {}, yes: null }, me); me.profile = Object.assign({}, me.profile); me.profile[k[1]] = what.answer.trim(); o.calls.saveMe(me).catch(function () {});
    }
    // the email and the phone that go into the form are the ones on the resume that goes with it
    function onPaper(text) { var g = fromResume(text), r = {}; if (g.email) r.email = g.email; if (g.phone) r.phone = g.phone; return r; }
    function differs(rows) {
      return [['email', /^e-?mail\b/i, function (v) { return flat(v); }], ['phone', /^(mobile |cell )?phone\b/i, function (v) { return String(v).replace(/\D/g, '').slice(-10); }]].map(function (k) {
        var own = me && me.profile && me.profile[k[0]], row = rows.filter(function (r) { return k[1].test(r[0]) && r[1]; })[0]; return own && row && k[2](own) !== k[2](row[1]) && !(k[0] === 'email' && root.ATSReplyMail && root.ATSReplyMail.mine(row[1])) ? 'This resume says ' + row[1] + '. Your setup says ' + own + '. We send the one on the resume.' : ''; }).filter(Boolean);
    }
    // one word where they asked for more: a hint, never a stop, and never written for them
    function thin(r) { var a = String(r[1]).trim(), when = /\b(availab\w*|days|shifts?|schedule)\b/i.test(r[0]); return /^[\p{L}'\u2019-]{2,20}[.!]?$/u.test(a) && !/^(yes|no|none|n\/?a|decline|never)[.!]?$/i.test(a) && (when && /\b(what|which|describe|tell|list|please|your)\b/i.test(r[0]) || /\b(describe|explain|tell us|why|in detail)\b/i.test(r[0])) ? when ? 'They asked for days and shifts. Add more?' : 'They asked for a description. Add more?' : ''; }
    function thinBox(x, r) {
      var w = el('div', 'ap-thin'), f = el('form'), i = el('textarea'), ok = el('button', 'jf-second', 'Save'), open_ = button('jf-second', 'Add more', function () { f.hidden = false; open_.hidden = true; i.focus(); }); i.rows = 2; i.maxLength = 5000; i.value = r[1]; i.setAttribute('aria-label', r[0]); ok.type = 'submit'; f.hidden = true;
      f.addEventListener('submit', function (e) { e.preventDefault(); var v = i.value.trim(); if (!v || v === r[1]) { f.hidden = true; open_.hidden = false; return; } ok.disabled = true; var d = draft(x); if (d.answers[r[0]] !== undefined) d.answers[r[0]] = v; answered(x, { ask: r[0], answer: v, remember: false, thin: true }, r[0]); });
      return add(w, add(el('p'), el('b', '', r[0] + ' '), document.createTextNode('You wrote \u201c' + r[1] + '\u201d. ' + thin(r))), open_, add(f, i, ok));
    }
    // an answer that got lost says nothing about the application: it is looked up before a word is said
    async function fell(p, e) {
      if (mines[p.id] !== p) return; if (/^closing$/.test(e.message)) { p.why = 'Our server is still closing the last try. Press Try again in a minute.'; return paint(); }
      if (p.posted && !/signed-out/.test(e.message)) { p.unsure = 3; paint(); if (p.out) return; if (asking) await asking; return look(); } p.reason = /signed-out/.test(e.message) ? 'link' : /^(resume|title)$/.test(e.message) ? e.message : e.message === 'no file' ? 'resume' : lost(e) ? 'offline' : 'server'; p.why = /^(link|resume|title)$/.test(p.reason) ? NO[p.reason] : e.message === 'letter' ? 'We could not open your cover letter. Nothing was sent.' : lost(e) ? 'No connection. Nothing was sent.' : 'It could not be started. Nothing was sent.'; paint();
    }
    // the four optional questions stand on the screen: the form waits for them, so it is filled in once. Not longer than two minutes, and not when they close it
    async function forPriv(p) { if (await p.first) for (var w_ = 0; w_ < 20 && view !== 'apply'; w_++) await new Promise(function (ok) { setTimeout(ok, 50); });      // the address changes first, then the panel stands there
      for (var i = 0; i < 480 && !p.consent && !p.out && mines[p.id] === p && view === 'apply' && now === p.id && privAsks(); i++) await new Promise(function (ok) { setTimeout(ok, 250); }); }
    async function handOver(p) {
      try {
        await forPriv(p); if (mines[p.id] !== p) return;
        var job = p.job, no, r; if (p.out) return; if (root.navigator.onLine === false) throw new TypeError('offline'); for (var i = 0; ; i++) {
        p.posted = true; r = await o.calls.hand({ id: p.id, url: job.url, title: job.title, company: job.company, country: 'US', resume: p.file, letter: p.letter || undefined, answers: job.answers && job.answers.length ? job.answers : undefined, resumeText: p.text, profile: Object.assign({}, p.profile, { abroad: undefined, country: STATES.indexOf(p.profile.state) >= 0 ? 'US' : undefined }), nameOk: typeof job.nameOk === 'string' ? job.nameOk : undefined, approvedAt: Date.now(), mode: 'review', consent: p.consent && Object.assign({}, p.consent, { kind: p.all && allow && allow.all ? p.consent.kind : 'job' }), look: !p.consent || undefined, show: { place: String(job.place || '').slice(0, 100), pay: String(job.pay || '').slice(0, 100), feed: job.feed }, about: here(p) }, facts(), p.tomorrow, me && me.picked);      // picked: the private choices are their own, made where empty is the default
        if (mines[p.id] !== p || p.out) return; no = (r.refused || [])[0] || (r.ok ? null : r);
        if (no && no.reason === 'address' && no.address && no.address.only && !job.plain) { p.posted = false; job.plain = 1; return void await run(p); }      // the rule stopped working in between: once more with the normal address everywhere
        if (no) p.posted = no.reason === 'busy' || no.reason === 'closing'; if (!no || !/^(busy|closing)$/.test(no.reason)) break; await look(); if (mines[p.id] !== p || p.out) return;         // it has this one already, or is still closing the last try
        if (i >= 6) { p.reason = 'closing'; p.why = 'Our server is still closing the last try. Press Try again in a minute.'; break; } await new Promise(function (ok) { setTimeout(ok, 3000); }); if (mines[p.id] !== p || p.out) return; }
        if (no && no.reason === 'name') p.on = String(no.on || ''); if (no) p.reason = no.reason === 'name' ? no.sure ? 'name' : 'who' : no.reason === 'fields' && no.field === 'title' ? 'title' : WAY[no.reason] ? no.reason : 'server'; if (!p.why) { if (no && no.reason === 'daily') { p.full = true; p.why = full(r.next); if (!(view === 'apply' && now === p.id)) o.say(p.why + ' ' + name(p) + ' is not sent.', [['Keep it for tomorrow', function () { keepIt(p); }]], true); } else if (no && p.consent && /^(fields|off)$/.test(no.reason) && await other(p)) { p.box = true; p.why = allow ? 'The words next to the box have changed. Nothing was sent. Read them again, or leave the box empty and we ask you first.' : 'Sending without asking you is switched off right now. Nothing was sent. Press Try again and we ask you before it goes out.'; }
        else if (no) p.why = p.reason === 'name' ? 'This resume says \u201c' + p.on + '\u201d, and that is not your name. Nothing was sent.' : p.reason === 'who' ? (p.on ? 'This resume says \u201c' + p.on + '\u201d. Is that you? Nothing was sent.' : 'We can\u2019t read a name on this resume. Is it yours? Nothing was sent.') : NO[p.reason] || 'Our server could not take this one. Nothing was sent.'; else { jobs = jobs.filter(function (z) { return z.id !== p.id; }).concat(r.jobs || []); born[p.id] = Date.now(); delete mines[p.id]; if (p.consent && card(p.id) && !card(p.id).consent && MOVING.indexOf(card(p.id).state) >= 0) o.say('Sending without asking you is off now. We ask you before ' + name(p) + ' goes out.'); } }
      } catch (e) { fell(p, e); } paint(); soon();
    }
    // What is only true for this company. "Did you work here before?" is looked up in all their resumes: not there is No, there is Yes with the company and the year. It stands on the screen before Send, with the way to
    // change it; who lets us send without that look is asked instead. A name that stands there in another way is asked too
    function here(p) {
      var a = p.job.feed ? { heard: 'ATSHack' } : {}, w = p.known && p.known.worked; if (w && w.is !== 'maybe' && !p.consent && !(allow && allow.all) && !(p.job.answers || []).some(function (z) { return K.topic(z.ask) === 'worked'; })) { a.worked = w.is === 'no' ? 'never' : w.now ? 'now' : 'before'; if (w.at) a.workedAt = w.at; } return Object.keys(a).length ? a : undefined;
    }
    // Taken out while it was on its way to our server: said there at once, also when this page is closed right after it. What our server says about it is kept for ended()
    function atOnce(p) { if (p && p.posted && !card(p.id) && !p.early) { p.early = o.calls.remove(p.id); p.early.catch(function () {}); } }
    async function other(p) { if (asking) await asking; await look(); return !trouble && (!allow || allow.version !== p.consent.version || wordsFor(p.job.company) !== p.consent.words); }      // our server has other words now than the ones they ticked
    function keepIt(p) { if (mines[p.id] !== p || !p.why) return; p.why = ''; p.full = false; p.tomorrow = true; p.posted = false; paint(); p.going = run(p); p.going.then(function () { var x = card(p.id); if (x && later(x)) o.say('Kept. We start it ' + dayOf(x.from) + '.'); }); }
    function facts() { var f = Object.assign({}, me && me.facts); if (!(me && me.picked === true)) PRIVATE.forEach(function (k) { if (f[k] === 'decline') delete f[k]; }); return f; }      // nothing is chosen for them: a private question without a choice stays empty
    function about(text) { var w = o.who(), g = fromResume(text), same = flat([w.name, w.email, g.email].join(' ')).replace(/[^\p{L}]+/gu, ' '), parts = String(w.name || '').trim().split(/\s+/).filter(Boolean); if (g.lastName && ![g.firstName].concat(g.lastName.split(' ')).some(function (z) { z = z.toLowerCase().replace(/[^\p{L}]/gu, ''); return z.length > 2 && same.indexOf(z) >= 0; })) { delete g.firstName; delete g.lastName; } parts = named(parts.join(' ')); if (parts && !g.lastName) { g.firstName = parts[0]; g.lastName = parts[1]; } g.email = g.email || w.email || ''; return g; }
    async function stop(b, one) {
      if (holds[one || now]) return holds[one || now].no(); var home = !one; b.disabled = true; b.textContent = 'Stopping'; ownStop[one || now] = 1; var id = one || now, was = card(id), late = !!was && state(was) === 'sending' && !inLine(was), y_, p = mines[id];
      if (p && !was) { atOnce(p); try { var end = await ended(id); shown = ''; paint(); o.say(end.say.replace(/^Taken out\./, 'Stopped.')); if (home && !end.kept) leave(); else if (!home) b.disabled = false; } catch (e) { held(p); b.disabled = false; b.textContent = 'Stop'; shown = ''; paint(); o.say(/^closing$/.test(e.message) ? 'We are still closing this one. Try again in a minute, from the list.' : 'We could not reach our server. Check this job in the list.', null, true); } return; }
      try { var a = was ? await o.calls.stopOne(id) : { ok: true }; if (!a.ok && a.reason !== 'closed') throw new Error('server'); if (asking) await asking; await look(); y_ = card(id); if (late || y_ && ['sending', 'checking', 'sent', 'not confirmed', 'confirm with employer'].indexOf(y_.state) >= 0) o.say(home ? 'Stop came after Send. This page shows how it ended.' : 'Stop came after Send. The list shows how it ends.'); else if (!y_ || stopped(y_)) { delete busy[id]; o.say('Stopped. ' + stopWords(y_)); if (!y_ && home) leave(); } shown = ''; o.view.dataset.key = ''; paint(); }
      catch (e) { b.disabled = false; b.textContent = 'Stop'; o.say('Stop did not reach our server. Check your connection and press Stop again.', null, true); }
    }
    async function settle(x, yes) {       // the person says how it ended
      busy[x.id] = 'out'; paint();
      try { if (yes && x.canTell) await o.calls.told(x.id, true); var j = o.store.get(x.id); if (yes && j && j.stage === 'saved') await o.store.save(x.id, { stage: 'applied' }); var got = {}; if (x.state !== 'not confirmed') { got = await o.calls.remove(x.id); cleared[x.id] = Date.now(); delete born[x.id]; if (got.sent === 'yes' || got.sent === 'maybe') await wentOut(x.id, got); jobs = jobs.filter(function (z) { return z.id !== x.id; }); } delete busy[x.id]; paint(); leave(); o.say(yes ? 'Marked as applied.' : got.sent === 'yes' ? WENT : got.sent === 'maybe' ? 'We can\u2019t be sure it was stopped. Check your email.' : got.gone ? 'It was already taken out.' : got.file ? 'Taken out. ' + stopWords({ fileOut: 1 }) : x.live || x.fileOut ? 'Taken out. The job stays under Applications.' : 'Taken out. Nothing was sent. The job stays under Applications.'); }
      catch (e) { delete busy[x.id]; paint(); o.say('That was not saved. Check your connection and try again.', null, true); }
    }
    // nobody could tell if it went through. Only their own press here sends it once more; the server takes it once, however often it is pressed
    async function sendAgain(b, x) {
      var words = b.textContent; b.disabled = true; b.textContent = 'Starting'; var a = null; try { a = await o.calls.told(x.id, false); } catch (e) {}
      if (a && a.ok) { if (asking) await asking; await look(); return; }
      b.disabled = false; b.textContent = words; look(); o.say(a && a.reason === 'closed' ? 'That is not possible any more. This page shows how it stands.' : a && NO[a.reason] ? NO[a.reason] : 'That did not work. Try again in a minute.');
    }
    // what they answered for this job goes along when its form is filled in once more, so nobody is asked twice. Agreeing to a text is not carried: that is theirs to do again
    function answersOf(x) {
      var d = drafts[x.id] || { answers: {} }, out_ = {}, own = CONTACT.map(function (k) { return flat(k[1]); }); (x.rows || []).forEach(function (r) { var a = Array.isArray(r[1]) ? r[1] : String(r[1] || ''), q = String(r[0]); if (!a.length || own.indexOf(flat(q)) >= 0 || /^(resume|cover letter)$/i.test(q) || /^Decline to answer$/i.test(a) || /^\+\d{1,4}$/.test(a) || /^Yes, as you told us/.test(a) || a === 'Yes' && q.length > 160) return; out_[q] = a; });
      Object.keys(d.answers).forEach(function (q) { if (d.done && d.done[q] && (d.answers[q] || '').length) out_[q] = d.answers[q]; }); return Object.keys(out_).map(function (q) { return { ask: q, answer: out_[q] }; });
    }
    /** A resume or a letter was changed: the applications that are not sent yet and carry it are filled in again with the new one. */
    function edited(rid) { jobs.forEach(function (x) { var w = with_[x.id]; if (w && (w.resume === rid || w.letter === rid) && /^(queued|working|check)$/.test(x.state) && !busy[x.id] && !mines[x.id]) again(x); }); }
    function again(x, asItIs, said) { var j = o.store.get(x.id), w = with_[x.id], had = card(x.id) && { answers: answersOf(x).filter(function (z) { return !said || z.ask !== said.ask; }).concat(said || []), show: true }; if (mines[x.id]) { mines[x.id].job.retry = true; if (asItIs) { mines[x.id].job.tailor = mines[x.id].job.letter = false; } } start(Object.assign({}, had, w && { own: w.own, letter: !!(w.letter || w.late), paper: w.letter || w.paper }, mines[x.id] ? mines[x.id].job : { title: x.title, company: x.company, place: x.place, pay: x.pay, url: x.link || (j && j.url), feed: x.feed, resume: w && w.resume || (j && j.resumeId) || o.best() }, { id: x.id }, plains[x.id] || root.ATSReplyMail && root.ATSReplyMail.noPlus(x.id) ? { plain: 1 } : null)); }

    // ================================================================ the short line over the list, and the button on a saved job
    // While a code runs out (its last SOON minutes) and they are somewhere else: one small card at the bottom right, with a way to close it. Everything else is said by the number on Applications
    var SOON = 10 * 60000, shutFor = '';
    var barGo = button('jf-second', '', function () { var l = openOnes(), k = l.filter(wants)[0], up = nextUp(); if (k) open(k.id); else if (up.length === 1) open(up[0].id); else if (l.length === 1) open(l[0].id); else go('#jobs'); }, 'bar'), barWords = el('p', 'ap-bar__w'), barBox = el('div', 'ap-bar'), titleWas = ''; barBox.hidden = true; barBox.setAttribute('role', 'region'); barBox.setAttribute('aria-label', 'Your applications'); barWords.setAttribute('role', 'status'); var barX = button('ap-bar__x', '', function () { shutFor = barBox.dataset.id; line(); }, 'bar-x'); barX.setAttribute('aria-label', 'Close'); barX.insertAdjacentHTML('afterbegin', '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M4 4l16 16M20 4L4 20"/></svg>'); barBox.append(barWords, barX, barGo); document.body.append(barBox);
    function line() {
      var list = openOnes(), code = list.filter(wants)[0], left_ = code && code.codeTill - Date.now(), now_ = code && left_ > 0 && left_ <= SOON && code.id !== shutFor;
      title(code); var home = html.getAttribute('data-tab') === 'jobs' && !/^#(job|autopilot)\b/.test(root.location.hash), off = !now_ || html.hasAttribute('data-view') || home;      // the board says it itself, first of all
      barBox.hidden = off; html.toggleAttribute('data-applying', !off); if (!barBox.seen && root.ResizeObserver) { barBox.seen = new root.ResizeObserver(function () { if (barBox.offsetHeight) html.style.setProperty('--ap-h', barBox.offsetHeight + 24 + 'px'); }); barBox.seen.observe(barBox); } if (off) { line.was = ''; return; }
      barBox.dataset.id = code.id; var said = [(code.company || 'The company') + ' emailed you a code', minutes(code)], same = said.join('|'); if (same === line.was) return; line.was = same;      // the button stays the same one, so it is never swapped under a finger
      barWords.replaceChildren(el('b', '', said[0]), el('span', '', said[1])); barGo.textContent = 'Type the code'; barGo.className = 'g-btn g-btn--main';
    }
    function title(code) { var t = code ? 'Code needed' + (minutes(code) ? ' (' + minutes(code).toLowerCase() + ')' : '') + ': ' + (code.company || 'your application') : ''; if (!titleWas && t) titleWas = document.title; if (t) { if (document.title !== t) document.title = t; } else if (titleWas) { document.title = titleWas; titleWas = ''; } }

    // ================================================================ #applying: every application that is not over, in one list
    function waitsFor(x) { if (x.state && letterOf(x) === 'wait') return 'Waiting for your cover letter';
      if (x.unsure) return 'We don\u2019t know yet if it started. We keep checking.'; if (x.tailoring && !x.why) return ''; if (x.state !== 'queued' && !inLine(x) || !card(x.id)) return ''; if (later(x)) return (x.state === 'sending' ? 'It goes out ' : 'We start it ') + dayOf(x.from); var t = x.waitTo > 0 ? x.waitFrom > 0 && x.waitFrom < x.waitTo ? 'about ' + x.waitFrom + ' to ' + n(x.waitTo, 'minute') : 'about ' + n(x.waitTo, 'minute') : '';
      return [x.waits === 'company' ? 'After your other one at this company' : x.line === 1 ? 'Next in line' : x.line > 1 ? 'Number ' + x.line + ' in line' : '', t].filter(Boolean).join(', ');
    }
    function untilDay(x) { if (state(x) !== 'check' || !(x.until > Date.now())) return ''; return 'We keep it ready until ' + new Date(x.until).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }); }
    // One row for every place that shows applications: the part on top of My jobs, and Autopilot's page (assets/autopilot-page.js) with rows(node, filter, more).
    //   filter(card) -> shown or not; without it everything that is not over      more: { extra(card) -> [words, press] a second button, empty: words, changed(count), items() -> the cards themselves, in their order }
    function auto(x) { return !!(x.consent && x.consent.kind === 'rules'); }
    function doIt(x) { if (auto(x) && !wants(x)) go('#autopilot/do/' + x.id); else open(x.id); }
    var kept_ = [];
    function rows(node, filter, more) { kept_ = kept_.filter(function (r) { return r.node !== node && r.node.isConnected; }); var r = { node: node, filter: filter, more: more || {}, key: '' }; kept_.push(r); drawRows(r); return { draw: function () { drawRows(r); }, stop: function () { kept_ = kept_.filter(function (z) { return z !== r; }); } }; }
    function drawRows(r) {
      var list = r.more.items ? r.more.items() : r.filter ? openOnes().concat(jobs.filter(function (x) { return x.state === 'sent'; })).filter(r.filter) : openOnes(), P = root.ATSAutopilotPage, key;
      var said = list.map(function (x) { var w = wordOf(x), you = w[1] === 'you', need = you && auto(x) && P && P.need && x.need ? P.need(x.need) : '', time = need && P.time && x.secs ? P.time(x.secs) : '', extra = r.more.extra && r.more.extra(x);
        return { x: x, w: w, go: need || (wants(x) ? 'Type the code' : you ? 'Finish it' : 'Look'), more: wants(x) ? minutes(x) : time || waitsFor(x) || untilDay(x) || (w[1] === 'bad' || w[1] === 'ask' ? x.why : ''), going: (w[1] === 'run' || w[1] === 'later') && state(x) !== 'checking', extra: extra }; });
      key = JSON.stringify(said.map(function (z) { return [z.x.id, z.x.title, z.x.company, z.w, z.go, z.more, z.going, auto(z.x), z.extra && z.extra[0]]; })); if (key === r.key) return; r.key = key;
      // a row keeps its own buttons: only what changed is written, so nothing is swapped under a finger
      var held = r.node.contains(document.activeElement) && document.activeElement.dataset.key, was = r.was || {}, ul = r.ul || (r.ul = el('ul', 'ap-list')); r.was = {};
      said.forEach(function (z, i) { var q = r.was[z.x.id] = was[z.x.id] || row(); q.set(z); if (ul.children[i] !== q.li) ul.insertBefore(q.li, ul.children[i] || null); });
      while (ul.children.length > said.length) ul.lastChild.remove();
      if (said.length || !r.more.empty) { if (ul.parentNode !== r.node) r.node.replaceChildren(ul); } else r.node.replaceChildren(el('p', 'ck__empty', r.more.empty)); if (r.more.changed) r.more.changed(said.length);
      if (held && document.activeElement.dataset.key !== held) { var f = r.node.querySelector('[data-key="' + held + '"]') || r.node.querySelector('button'); if (f) f.focus({ preventScroll: true }); }
    }
    function row() {
      var z, b = el('b'), who = el('span'), small = el('small'), st = el('span'), go_ = button('', '', function () { doIt(z.x); }), stop_ = button('jf-plain', 'Stop', function (t) { stop(t, z.x.id); }), more = button('jf-plain', '', function () { if (z.extra) z.extra[1](z.x); });
      function put(node, words) { if (node.textContent !== words) node.textContent = words; }
      return { li: add(el('li'), add(el('div', 'ap-list__w'), b, who, small), st, add(el('div', 'ap-list__b'), go_, stop_, more)), set: function (y) {
        z = y; var x = z.x; put(b, x.title || 'Your application'); put(who, x.company + (auto(x) ? ', by Autopilot' : '')); put(small, z.more || ''); small.hidden = !z.more; put(st, z.w[0]); st.className = 'ap__state ap__state--' + z.w[1];
        put(go_, z.go); go_.className = z.w[1] === 'you' ? 'submit-btn' : 'jf-second'; go_.dataset.key = 'o' + x.id; stop_.dataset.key = 's' + x.id; stop_.hidden = !z.going; if (!z.going) stop_.disabled = false; if (!stop_.disabled) put(stop_, 'Stop'); put(more, z.extra ? z.extra[0] : ''); more.dataset.key = 'e' + x.id; more.hidden = !z.extra;
      } };
    }
    // on top of My jobs: how many need them, one button for all of these, then the rows. Sent ones are the usual rows of My jobs below
    var topHead = el('h2'), topDay = el('p', 'ck__empty'), topAll = button('submit-btn', '', function () { doIt(nextUp()[0]); }, 'all'), topRows = el('div'), topStop = button('jf-second', '', stopAll, 'stopall'), topNote = el('p', 'ck__empty', ''), topTrouble = el('p', 'ap-trouble ck__empty'); topHead.tabIndex = -1;
    if (o.list) { o.list.replaceChildren(topHead, topDay, topAll, topRows, topStop, topNote, topTrouble); rows(topRows); }
    function top_() {
      if (!o.list) return; var list = openOnes(), up = nextUp(), run_ = list.filter(function (x) { return wordOf(x)[1] === 'run'; }); o.list.hidden = !list.length; if (!list.length) return;
      function set(node, words, on) { if (node.textContent !== words) node.textContent = words; node.hidden = !on; }
      set(topHead, up.length ? n(up.length, 'application') + (up.length === 1 ? ' needs you' : ' need you') : run_.length ? 'Applying now' : 'Your applications', true); set(topAll, 'Finish them, one by one', up.length > 1);
      set(topDay, !day ? '' : day.used >= day.limit ? full() : (day.limit - day.used) + ' of ' + n(day.limit, 'application') + ' left today.', !!day); if (!topStop.disabled) set(topStop, 'Stop all ' + run_.length, run_.length > 1); set(topNote, 'You can close this page, we go on. ' + (openOnes().some(function (x) { return x.consent; }) ? 'Only jobs you agreed to are sent without you.' : 'Nothing is sent before you press Send.'), moving()); set(topTrouble, trouble, !!trouble);
    }
    // For the board of Applications (assets/jobs-page.js): every application in our hands, and the sent ones, each with what stands on its card
    function cards() {
      var P = root.ATSAutopilotPage; return openOnes().concat(jobs.filter(function (x) { return x.state === 'sent'; })).map(function (x) {
        var w = wordOf(x), pr = progress(x.id), at_ = w[1] === 'run' && pr ? pr.order.indexOf(pr.step) : -1, you = w[1] === 'you', need = you && auto(x) && P && P.need && x.need ? P.need(x.need) : '', s = state(x), code = wants(x), k = card(x.id) ? blank(x) : (x.need || []).length;
        return { id: x.id, title: x.title, company: x.company || '', kind: w[1], at: x.at, href: (auto(x) && !code ? '#autopilot/do/' : '#apply/') + x.id, open: function () { doIt(x); }, step: at_, since: w[1] === 'run' && x.tailoring && !x.why && !card(x.id) ? x.at : 0,
          word: code ? 'They emailed you a code' : you && k ? n(k, 'quick question') : auto(x) && you ? 'One step only you can do' : at_ >= 0 ? pr.words : x.tailoring && !x.why && !card(x.id) ? 'Tailoring your resume' : w[1] === 'run' && (x.state === 'queued' || !card(x.id)) ? 'Starting' : w[0],
          go: (!k && need) || (code ? 'Enter the code' : k ? 'Answer now' : s === 'check' && letterOf(x) === 'ask' ? 'Send or wait' : s === 'check' ? 'Check it and send' : you ? 'Finish it' : w[1] === 'ask' ? 'Did it arrive?' : 'Look at it'), more: code || you || at_ >= 0 ? '' : waitsFor(x) || untilDay(x) };
      });
    }
    function today() { return !day ? '' : day.used >= day.limit ? full() : day.limit - day.used <= 5 ? n(day.limit - day.used, 'application') + ' left today.' : ''; }
    async function stopAll(b) {
      b.disabled = true; b.textContent = 'Stopping'; jobs.forEach(function (x) { ownStop[x.id] = 1; }); var own = locals(); own.forEach(function (p) { p.out = true; }); if (own.some(function (p) { return p.posted; })) o.calls.stop().catch(function () {});      // at once, and once more when they are really there
      await Promise.all(own.map(function (p) { return Promise.resolve(p.going).catch(function () {}); })); try { var a = await o.calls.stop(); own.forEach(function (p) { if (mines[p.id] === p) delete mines[p.id]; }); b.disabled = false; if (!a.ok) throw new Error('server'); if (asking) await asking; await look(); o.say('All stopped. Anything you already sent shows how it ended.'); } catch (e) { own.forEach(held); b.disabled = false; shown = ''; paint(); top_(); o.say('Stop did not reach our server. Check your connection and press Stop again.', null, true); }
    }
    // ================================================================ over the dashboard: #apply/<id> one application, #answers
    function go(hash) { came = true; root.location.hash = hash; }
    function open(id) { go('#apply/' + id); }
    function route() {
      var h = root.location.hash, m = /^#apply\/([\w-]+)$/.exec(h), to = m ? 'apply' : h === '#answers' ? 'answers' : ''; if (to === view && (!m || m[1] === now)) return;
      report(); if (to && !view) { y = root.scrollY; focusBack = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.key; }
      if (to) { if (to === 'answers') o.view.classList.remove('pn', 'pn--in'); view = to; now = m ? m[1] : ''; html.setAttribute('data-view', to); o.view.hidden = false; roll(0); line(); if (o.quiet) o.quiet(/^(Added: |We\u2019re on it)/); return to === 'answers' ? answers(true) : page(true); }
      view = ''; now = ''; form = null; if (/^(apply|answers)$/.test(html.getAttribute('data-view'))) html.removeAttribute('data-view'); o.view.hidden = true; o.view.replaceChildren(); came = false; line(); if (/^#(feed|jobs)|^$/.test(h) && !side()) root.scrollTo({ top: y, left: 0, behavior: 'instant' });
      var b = focusBack && document.querySelector('[data-key="' + focusBack + '"]'); if (b) b.focus({ preventScroll: true });
    }
    // over the board of Applications an application stands in a panel at the side of a wide screen (assets/apps-board.css): then the panel scrolls, not the page
    function side() { return /^(jobs|feed)$/.test(html.getAttribute('data-tab')) && root.matchMedia('(min-width:861px)').matches; }
    function roll(to) { if (side()) o.view.scrollTop = to; else root.scrollTo(0, to); }
    var passed = null;      // said in the panel itself, over the next one: a message on top of it would cover the first question
    var left_at = 0;      // two quick taps on Back are one
    function leave() { if (Date.now() - left_at < 500) return; left_at = Date.now(); if (came) root.history.back(); else root.location.hash = html.getAttribute('data-tab') === 'feed' ? '#feed' : '#jobs'; }
    function bar(label, more) { o.view.setAttribute('aria-label', label); return add(el('div', 'view__bar'), chevron(button('view__back', 'Back', leave)), more); }
    // the head of the panel, the same as in assets/app-panel.js: who it is, and the way out. Under it a chip says how it stands
    function headOf(j) { var t = j.title || 'Your application', tile = el('span', 'pn-tile', root.ATSTile.letter(j.company || t) || '?'), b = button('pn__close view__back', '', leave); tile.setAttribute('aria-hidden', 'true'); b.setAttribute('aria-label', 'Close'); b.insertAdjacentHTML('afterbegin', '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" aria-hidden="true"><path d="M4 4l16 16M20 4L4 20"/></svg>'); o.view.setAttribute('aria-label', 'Your application'); return add(el('div', 'pn__bar'), add(el('div', 'pn-head'), tile, add(el('div'), el('b', '', t), j.company && el('p', '', j.company))), b); }
    function chipOf(x, s) { var w = wordOf(x), k = { you: 'you', ask: 'you', bad: 'bad', wait: 'off', sent: 'sent' }[w[1]] || 'run'; return el('p', 'pn__chip pn__chip--' + k, s === 'code' ? 'One step left' : s === 'working' ? 'Applying now' : w[0]); }
    function draft(x) { var k = x.id; if (!drafts[k]) drafts[k] = { answers: {}, agreed: {}, done: {}, typing: {} }; return drafts[k]; }
    function choice(id, options, value, set, many) {      // options: ['Yes', 'No'] or { id: words }
      var keys = Array.isArray(options) ? options : Object.keys(options), words = function (k) { return Array.isArray(options) ? k : options[k]; }, r = el('div', 'ap__opts' + (keys.length === 2 && keys.map(words).join('').length < 24 ? ' ap__opts--two' : ''));
      keys.forEach(function (v) { var l = el('label'), i = el('input'); i.type = many ? 'checkbox' : 'radio'; i.name = id; i.value = v; i.checked = many ? (value || []).indexOf(v) >= 0 : v === value; i.addEventListener('change', function () { set(many ? [].filter.call(r.querySelectorAll('input'), function (z) { return z.checked; }).map(function (z) { return z.value; }) : v); }); r.append(add(l, i, el('span', '', words(v)))); }); return r;
    }
    function field(id, q, value, set) {
      var options = (q.options || []).length ? q.options : q.kind === 'yesno' ? ['Yes', 'No'] : [], f;
      if (q.kind === 'many') return choice(id, options, value, set, true); if (options.length && options.length <= 8) return choice(id, options, value, set);
      if (options.length) { f = el('select'); [''].concat(options).forEach(function (v) { var z = el('option', '', v || 'Choose'); z.value = v; f.append(z); }); f.value = value; f.addEventListener('change', function () { set(f.value); }); }
      else { var wide = q.kind === 'long' || S.is(q) || !q.type && String(q.ask).length > 50; f = el(wide ? 'textarea' : 'input'); if (wide) f.rows = q.kind === 'long' ? 3 : 2; else f.type = 'text'; f.maxLength = q.max || 5000; f.value = value; f.autocomplete = 'off'; f.addEventListener('input', function () { set((q.kind === 'long' ? f.value : f.value.replace(/\s*\n\s*/g, ' ')).trim()); }); }       // a one-line field of the form gets one line
      f.setAttribute('aria-label', String(q.ask)); return f;
    }
    // one question, with big buttons. A tap on an answer is enough: it is kept with the application right away and the next one comes up
    function big(options, value, take, label) { var r = el('div', 'ap-big'); r.setAttribute('role', 'group'); options.forEach(function (v) { var b = button('ap-big__b' + (v === value ? ' is-on' : ''), v, function () { [].forEach.call(r.children, function (z) { z.classList.toggle('is-on', z === b); }); take(v); }); r.append(b); }); r.setAttribute('aria-labelledby', label || 'apAsk'); return r; }
    function tickBox(words, on) { var l = el('label', 'ap__keep'), c = el('input'); c.type = 'checkbox'; c.checked = on; add(l, c, el('span', '', words)); l.box = c; return l; }
    // free text about their days and hours: kept as their own words (facts.avail), never as an answer to something else
    // Only a question about all of it. One that is turned around ("unavailable", "need off"), about now or before, about one part of the week or about a start is another question
    function ownWords(q) {
      var t = String(q.ask); return !(q.options || []).length && /^(text|long)?$/.test(q.kind || '') && /\byour (?:(?:general|full|weekly|overall|work) )?availability\b|\bdays and (?:hours|times|shifts)\b.*\b(?:available|can you)\b/i.test(t) &&
        !/\b(unavailab\w*|not|cannot|never|no|off|without|except|limit\w*|restrict\w*|conflict\w*|interview\w*|calls?|notice|now|current\w*|today|did|was|were|last|previous\w*|before|past|start\w*|begin\w*|dates?|change\w*|var(?:y|ies)|overtime|weekends?|weekdays?|nights?|evenings?|mornings?|holidays?|travel|training|orientation|if|other than|why|explain)\b|n['\u2019]t\b/i.test(t);
    }
    /** Quick taps for a question whose usual answers are known: when to start, shifts, travel, pay, years, yes or no. The form's own choices always win, and nothing is chosen for anybody: they are only shorter than typing. [] when there are none. */
    function picksFor(q, x) {
      if ((q.options || []).length || q.kind === 'many' || q.kind === 'long') return []; if ((q.picks || []).length) return q.picks; var t = String(q.ask || '').replace(/\s+/g, ' '), r = q.number || {};
      if (/\b(salary|pay|compensation|wage|hourly rate)\b/i.test(t) && /\b(expect\w*|desired?|require\w*|looking for|want|target|range|minimum|seek\w*)\b/i.test(t)) return payPicks(x, q.input === 'number', r);
      if (q.input === 'number') { if (!/\byears?\b/i.test(t)) return []; return ['1', '2', '3', '5', '10'].filter(function (n_) { return (r.min === undefined || +n_ >= r.min) && (r.max === undefined || +n_ <= r.max); }).slice(0, 4); }
      if (t.length > 160 || /\b(explain|describe|if (yes|so|no|not)|which|why|tell us|list|date of)\b/i.test(t)) return [];
      if (/\bnotice( period)?\b/i.test(t)) return ['None', 'One week', 'Two weeks', 'One month'];
      if (/\b(when|how soon|what date|earliest)\b.*\b(start|begin|join|available)\b|\bstart date\b/i.test(t)) return ['Right away', 'In two weeks', 'In a month'];
      if (/\b(which|what) shifts?\b|\bshifts? (can|could|would|are|do) you\b|\bpreferred shift\b/i.test(t)) return ['Any shift', 'Mornings', 'Afternoons', 'Nights'];
      if (/\btravel\b/i.test(t) && /\b(how much|how often|percent\w*|%)/i.test(t)) return ['None', 'Up to 25%', 'Up to 50%', 'Any amount'];
      if (/^how many years\b/i.test(t)) return ['1 year', '2 years', '3 years', '5 years'];
      if (/\b(how|where) did you (first )?(hear|learn|find)\b/i.test(t)) return ['A job site', 'Your website', 'Someone I know'];
      return /^(are|do|does|did|have|has|can|could|will|would|is) (you|your)\b/i.test(t) && !/\bor\b(?! (older|more|future|in the future))|\bhow\b|\bwhat\b|\bwhen\b/i.test(t) ? ['Yes', 'No'] : [];
    }
    /** Three amounts near the pay of this posting, in its own unit. A posting without one gives no taps. */
    function payOf(x) {
      var m = payRange(x); if (!m) return null; return { low: m[0], high: m[1], mid: Math.round((m[0] + m[1]) / 2 / (m[1] > 1000 ? 1000 : .5)) * (m[1] > 1000 ? 1000 : .5), unit: m[1] > 1000 ? 'year' : 'hour' };
    }
    function payRange(x) {
      var j = o.store.get(x.id), m = /\$\s?(\d{1,3}(?:,\d{3})+|\d{2,3}(?:\.\d\d)?)(k)?\s*(?:-|\u2013|\u2014|to)\s*\$?\s?(\d{1,3}(?:,\d{3})+|\d{2,3}(?:\.\d\d)?)(k)?/i.exec([x.pay, j && j.posting].filter(Boolean).join('\n')); if (!m) return null;
      function amount(v, k) { v = +v.replace(/,/g, ''); return k ? v * 1000 : v; } var b = amount(m[3], m[4]), a = amount(m[1], m[2] || m[4] && +m[1] < 1000 && m[4]); return b > a ? [a, b] : null;
    }
    function payPicks(x, bare, r) {
      var m = payRange(x); if (!m) return []; var a = m[0], b = m[1], step = b > 1000 ? 1000 : .5, mid = Math.round((a + b) / 2 / step) * step;
      function say_(v) { return bare ? String(v) : '$' + v.toLocaleString('en-US', v % 1 ? { minimumFractionDigits: 2 } : {}) + (b > 1000 ? '' : ' an hour'); } return [a, mid, b].filter(function (v, i, l) { return l.indexOf(v) === i && (!bare || (r.min === undefined || v >= r.min) && (r.max === undefined || v <= r.max)); }).map(say_);
    }
    /** A written question opens with lines of their own resume when it says something about it (o.draft). Theirs to change or to say yes to; what they typed is never touched. Nothing found: it is just asked. */
    var drafted_ = {};
    function draft_(f, q, x, node, put, skipped) { if (!S.is(q)) return drafted(f, q, x, node, put, skipped); S.box(f, q, x, put, function () { drafted(f, q, x, node, put, skipped); }, skipped); }
    function drafted(f, q, x, node, put, skipped) {
      if (q.kind !== 'long' && !(q.kind === 'text' && f.tagName === 'TEXTAREA') || !o.draft || f.value.trim()) return;      // a one-line box of a form can ask for a few sentences too
      var k = x.id + q.ask, tag = el('p', 'ap-draft', 'Looking in your resume'); tag.setAttribute('role', 'status'); f.before(tag);
      (drafted_[k] = drafted_[k] || Promise.resolve(o.draft({ ask: q.ask, job: x.id, resume: (with_[x.id] || {}).resume })).catch(function () { return ''; })).then(function (t) {
        if (!t || f.value.trim() || skipped && skipped()) { tag.remove(); return; } if (q.max && t.length > q.max) t = (t.slice(0, q.max + 1).match(/^[\s\S]*[.!?](?=\s|$)/) || [''])[0].trim().slice(0, q.max); if (!t) { tag.remove(); return; } f.value = t; f.classList.add('is-draft'); f.rows = Math.min(9, 2 + Math.ceil(f.value.length / 60)); put(f.value); tag.textContent = 'From your resume'; f.setAttribute('aria-describedby', tag.id = 'apDraft' + Object.keys(drafted_).indexOf(k));
      });
    }
    function question(c, h, q, take) {      // take(answer, remember)
      var options = (q.options || []).length ? q.options : q.kind === 'yesno' ? ['Yes', 'No'] : [], many = q.kind === 'many', own_ = ownWords(q), keep = (keeps(q) || own_ || S.is(q)) && !q.local ? tickBox(own_ ? 'Remember these words for the next company' : 'Remember my answer', true) : null, hold = q.hold || {}, value = hold[q.ask] || q.value || q.now || (own_ && me && me.facts && me.facts.avail) || '', picks = q.of && !options.length ? picksFor(q, q.of) : [], f, next;
      h.textContent = String(q.ask); h.className = 'ap-ask'; h.id = 'apAsk'; function go_(v) { take(v, !!(keep && keep.box.checked)); } if (q.now && !q.value) c.append(el('p', 'ck__empty', 'The company\u2019s page filled this in. Is it right?'));
      if (!many && options.length && options.length <= 8) c.append(big(options, value, go_));
      else {
        if (many) c.append(el('p', 'ck__empty', 'Choose all that fit.')); f = el('form', 'ap-type'); var now_ = value, box = field('ckq', q, value, function (v) { now_ = hold[q.ask] = v; next.disabled = !(v || '').length; }); next = el('button', 'submit-btn', 'Next'); next.type = 'submit'; next.disabled = !(value || '').length; if (q.type) { box.type = q.type; box.autocomplete = q.auto; }
        f.noValidate = true; f.addEventListener('submit', function (e) { e.preventDefault(); if ((now_ || '').length) go_(now_); }); if (picks.length) { var mine_ = button('jf-plain ap-mine', 'Type my own', function () { f.hidden = false; mine_.hidden = true; box.focus(); }); f.hidden = !value || picks.indexOf(value) >= 0; mine_.hidden = !f.hidden; c.append(big(picks, value, go_), mine_); } if (q.number && q.input === 'number') box.inputMode = 'decimal'; c.append(add(f, box, next)); if (q.of && !many && !options.length) draft_(box, q, q.of, f, function (v) { now_ = hold[q.ask] = v; next.disabled = !v; }); if (q.of && !many && !options.length) { var under = el('div'); box.after(under); wording(box, q, q.of, under, function (v) { now_ = hold[q.ask] = v; next.disabled = !v; }); }
      }
      if (q.optional === true && q.skip) c.append(button('jf-plain ap-skip', 'Skip, they do not need it', q.skip)); if (keep) c.append(keep);
    }
    function promise(c, h, x, a, take) {      // take(value, forAll)
      h.textContent = (x.company || 'The company') + ' asks you to agree'; h.className = 'ap-ask'; var text = el('p', 'ck__text', String(a.text)), all = a.standing && yesWords ? tickBox('Use this for all my applications', false) : null, hold = draft(x).typing, said = a.kind === 'sign' && hold[a.text] || '', ok; text.id = 'apText'; c.append(text);
      (a.links || []).forEach(function (l) { var url = safe(l.url); if (url) c.append(add(el('p', 'ck__link'), out('', l.text || 'Read it', url))); });
      if (all) c.append(all, el('p', 'ap-all', yesWords)); function go_(v) { take(v, !!(all && all.box.checked)); }
      if (a.kind === 'choice') return void c.append(big(a.options || [], '', go_));
      if (a.kind === 'sign') { var l = el('label', 'ck__sign', 'Type your full name to sign'), i = el('input'); i.type = 'text'; i.autocomplete = 'off'; i.value = said; i.setAttribute('aria-describedby', 'apText'); i.addEventListener('input', function () { said = hold[a.text] = i.value.trim(); ok.disabled = !said; }); c.append(add(l, i)); }
      ok = button('submit-btn ap-agree', a.kind === 'sign' ? 'Sign' : 'I agree', function () { go_(a.kind === 'sign' ? said : true); }); ok.disabled = a.kind === 'sign' && !said; c.append(ok);
    }
    // the answer stays with the application on our server. Without the server it stays here and goes along with Send
    function keepSent(x) { chain = chain.then(readMe_).then(function () { return S.sent(x); }).catch(function () {}); }
    function answered(x, what, key, stays) {
      // a written answer is kept in its own place, never with the answers our server puts into the next form by itself: every one of them is looked at before it goes
      if (what.ask && S.is(what)) { S.said(x, what); if (what.skip) S.skip(what, x); if (!stays) keepSent(x); what = Object.assign({}, what, { remember: false }); }
      var d = draft(x); d.done[key] = 1; shown = ''; paint();
      if (!stays && !todo(x).length && state(x) !== 'check') onward(x.id);
      var L_ = what.remember && K.learn(what); if (L_ && L_.profile) { saveProfile(L_.profile); what = Object.assign({}, what, { remember: false }); }      // a name or a town has its own place in My answers
      if (what.remember) { var f_ = known(what); if (f_) { what.facts = f_; me = Object.assign({ profile: {}, yes: null }, me); d.was = d.was || {}; Object.keys(f_).forEach(function (k) { if (!(k in d.was)) d.was[k] = me.facts && me.facts[k]; }); me.facts = Object.assign({}, me.facts, f_); } }
      keepLink(what); hand_(x, what, key); if (what.remember && what.ask) others(x, what);
    }
    // on top of what our server has right now, after the answers that are on their way
    function saveProfile(more) { chain = chain.then(readMe).then(function () { me = Object.assign({ facts: {}, yes: null }, me); me.profile = Object.assign({}, me.profile, more); return o.calls.saveMe(me); }).catch(function () {}); }
    // the same lasting question, word for word with the same choices, that other companies wait for right now: answered once is answered. Never one about a company, their health or their past (keeps)
    function others(x, what) {
      jobs.forEach(function (y) {
        if (y.id === x.id || busy[y.id]) return; var t = todo(y).filter(function (z) { return z.q && z.q.ask === what.ask && keeps(z.q) && JSON.stringify(z.q.options || []) === JSON.stringify(what.options || []); })[0]; if (!t) return;
        var d = draft(y); d.answers[what.ask] = what.answer; d.done[what.ask] = 1; hand_(y, { ask: what.ask, answer: what.answer, remember: false, kind: what.kind, options: what.options }, what.ask);
      });
    }
    // one answer to our server, one after the other. What it did not take is held here and tried again: until then nobody says that nothing is lost
    function hand_(x, what, key, again_) {
      var d = draft(x); d.last = d.last || {}; if (again_ && d.last[key] !== what) return; d.last[key] = what; waits++; chain = chain.then(function () { return o.calls.answer(x.id, what); }).then(function (r) { if (!r.ok) throw new Error('server'); if (r.job) { d.seen = r.job.seen; if (now === x.id) o.view.dataset.seen = r.job.seen; } if (r.job && r.job.id === x.id) { jobs = jobs.map(function (z) { return z.id === x.id ? r.job : z; }); } if (what.remember) meState = ''; if (d.open) delete d.open[key]; }).catch(function (e) {
        if (what.thin && !lost(e)) return o.say('This answer comes from My answers. Change it there, then fill the form in again.', [['My answers', function () { go('#answers'); }]]);
        d.open = d.open || {}; var k = d.open[key]; if (d.last[key] === what) d.open[key] = { what: what, tries: again_ && k ? k.tries + 1 : 1 }; if (again_) return;
        if (lost(e)) o.say('No connection. Your answer is kept on this page and goes along when you press Send.'); else o.say(what.answer === '' ? 'Our server still has your first answer to: ' + key + '. Stay here, we try again.' : 'Our server did not take this answer yet. It is only on this page. Stay here, and it goes along when you press Send.', null, true);
      }).then(function () { waits--; paint(); soon(); });
    }
    function unsaved() { return Object.keys(drafts).filter(function (id) { var x = card(id); return x && /^(queued|working|check)$/.test(x.state) && Object.keys(drafts[id].open || {}).some(function (k) { return drafts[id].open[k].tries < 6; }); }).length; }
    function resend() { if (waits) return; Object.keys(drafts).forEach(function (id) { var x = card(id), all = drafts[id].open || {}; if (x && /^(queued|working|check)$/.test(x.state) && !busy[id]) Object.keys(all).forEach(function (k) { if (all[k].tries < 6) hand_(x, all[k].what, k, true); }); }); }
    function keepWords() { return Object.keys((drafts[now] || {}).open || {}).length ? 'One answer is only on this page yet. Stay here until our server has it.' : 'Nothing is lost if you leave. We keep this open for you.'; }
    // "Remember" taken off, or the words emptied: what was kept of it as a setting is as it was before this form
    async function unknow(x, what) {
      var f_ = known(what), was = draft(x).was || {}; if (!f_) return; await readMe(); if (!me) return; var facts_ = Object.assign({}, me.facts), did = false; Object.keys(f_).forEach(function (k) { if (!(k in was) || String(facts_[k]) !== String(f_[k])) return; did = true; if (was[k] === undefined) delete facts_[k]; else facts_[k] = was[k]; });
      if (!did) return; var next = Object.assign({}, me, { facts: facts_ }), a = await o.calls.saveMe(next); if (!a.ok) throw new Error('server'); me = next;
    }
    // two answers every form asks for in its own words: kept as what they mean, so the next form does not ask again. Only when the words leave no doubt
    function known(w) {
      var L = K.learn(w); if (L && L.facts) return L.facts;
      if (ownWords(w)) return String(w.answer).length <= 200 ? { avail: String(w.answer) } : null;
      var t = String(w.ask), yes = w.answer === 'Yes', no = w.answer === 'No', f = null, us = /\b(in the (U\.?S\.?A?\.?|United States))(?=\W|$)/i.test(t);
      if ((yes || no) && us && /\b(authori[sz]ed|allowed|eligible) to (legally |lawfully )?work\b/i.test(t) && !/sponsor|without|not\b/i.test(t)) f = { workUS: yes ? 'yes' : 'no' }; if (no && /sponsor/i.test(t) && /\bnow or in the future\b/i.test(t) && !/without|not\b/i.test(t)) f = { sponsor: 'never' };
      return f;
    }
    // the next job that needs them takes the place of this one, without a way back through the list
    function more(id) { var k = nextUp(id).length; return k ? el('p', 'ck__empty ap-next', n(k, 'more application needs', 'more applications need') + ' you after this one.') : null; }
    function onward(id) { var l = nextUp(id); if (view !== 'apply' || now !== id || !l.length) return; root.history.replaceState(root.history.state, '', '#apply/' + l[0].id); route(); }
    function askNow(x, c, h) {
      var t = todo(x)[0], d = draft(x);
      if (t.q) question(c, h, Object.assign({}, t.q, { value: d.answers[t.q.ask], hold: d.typing, of: x, skip: function () { d.answers[t.q.ask] = ''; answered(x, { ask: t.q.ask, answer: '', skip: true }, t.q.ask); } }), function (v, remember) { d.answers[t.q.ask] = v; answered(x, { ask: t.q.ask, answer: v, remember: remember, kind: t.q.kind, options: t.q.options }, t.q.ask); });
      else promise(c, h, x, t.a, function (v, all) { d.agreed[t.a.id] = v; answered(x, { agree: t.a.id, value: v }, t.a.id + t.a.text); if (all) forAll(); });
    }
    // a plainer way to say what they typed (assets/better-wording.js, in this browser only). An offer: their words stay until they press "Use this"
    function wording(f, q, x, node, put) {
      var B = root.ATSBetterWording, d = draft(x), said = d.worded = d.worded || {}, box = el('div', 'ap-better'), wait, j = o.store.get(x.id); if (!B || said[q.ask]) return; box.hidden = true; box.setAttribute('aria-live', 'polite'); node.append(box);
      f.addEventListener('input', function () { clearTimeout(wait); box.hidden = true; if (!said[q.ask]) wait = setTimeout(look_, 1000); }); f.addEventListener('blur', function () { if (!box.hidden) said[q.ask] = 1; });
      function look_() {
        if (!f.isConnected || said[q.ask]) return; var was = f.value, r = null; try { r = B.offer(was, { ask: String(q.ask), kind: q.kind === 'long' ? 'long' : 'text', form: (x.asks || []).map(function (z) { return z.ask; }).concat((x.agrees || []).map(function (z) { return z.text; })).join('\n'), post: j && j.posting || '' }); } catch (e) {} if (!r || !r.after) return;
        box.replaceChildren(el('p', 'ck__empty', 'Another way to say it:'), el('p', 'ap-better__w', r.after), button('jf-second', 'Use this', function () { if (f.value !== was) { box.hidden = true; return; } said[q.ask] = 1; f.value = r.after; put(r.after); box.replaceChildren(button('jf-plain', 'Undo', function () { f.value = r.before; put(r.before); box.hidden = true; f.focus(); })); box.firstChild.focus({ preventScroll: true }); })); box.hidden = false;
      }
    }
    // everything that is still open for one job, once, on one screen, in groups. A tap is kept with the application right away; what they agree to only counts when they press the button at the end
    var sheets = {}, GROUPS = ['legal', 'open', 'done', 'agree'];
    function keyOf(it) { return it.q ? it.q.ask : it.a.id + it.a.text; }
    function sheetFor(x, left) {      // null: nothing open
      var sh = sheets[x.id]; if (['queued', 'working', 'check'].indexOf(state(x)) < 0) { delete sheets[x.id]; return null; }
      if (sh && sh.over) { if (!left.length) return null; delete sheets[x.id]; sh = null; }
      if (!sh) { if (!left.length) return null; sh = sheets[x.id] = { items: [], over: false, keep: true, all: false }; }
      var d = draft(x), now_ = (x.asks || []).map(function (q) { return q.ask; }).concat((x.agrees || []).map(function (a) { return a.id + a.text; })), has = {};
      sh.items = sh.items.filter(function (it) { return now_.indexOf(keyOf(it)) >= 0 || d.done[keyOf(it)]; }); sh.items.forEach(function (it) { has[keyOf(it)] = 1; if (it.q) renew(x, d, it); }); left.forEach(function (it) { if (has[keyOf(it)]) return; sh.items.push(it); var q = it.q, v = q && d.typing[q.ask] === undefined && d.answers[q.ask] === undefined && preOf(x, q), t = q && K.topic(q.ask), pre_ = q && d.pre && d.pre[q.ask]; if (q && !v && pre_ && JSON.stringify(d.typing[q.ask]) === JSON.stringify(pre_.value)) v = pre_;      // the form was filled in once more: what we put there is still ours to explain
        if (v) { (d.pre = d.pre || {})[q.ask] = { value: v.value, from: v.from }; d.typing[q.ask] = it.pre = v.value; it.from = v.from; } it.place = it.a ? 'agree' : v ? 'done' : K.LEGAL.indexOf(t) >= 0 ? 'legal' : 'open';
        if (t === 'follow') { var at = (x.asks || []).findIndex(function (z) { return z.ask === q.ask; }), up = at > 0 && x.asks[at - 1]; if (up && (up.kind === 'yesno' || (up.options || []).some(function (z) { return /^no\b/i.test(z); })) && !(q.options || []).length) it.under = up.ask; } }); return sh;
    }
    // their form asks it with other choices now, or as another kind of field: those are shown, and an answer that is not among them is none
    function shape(q) { return JSON.stringify([q.kind || '', q.options || [], q.picks || [], q.input || '', q.number || 0, q.max || 0]); }
    function renew(x, d, it) {
      var q = (x.asks || []).filter(function (z) { return z.ask === it.q.ask; })[0], v; if (!q || shape(q) === shape(it.q)) return; it.q = q; it.sent = undefined;
      v = d.typing[q.ask] !== undefined ? d.typing[q.ask] : d.answers[q.ask]; if (v === undefined || (q.kind === 'many') !== Array.isArray(v) || (q.options || []).length && ![].concat(v).every(function (z) { return q.options.indexOf(z) >= 0; })) { delete d.typing[q.ask]; delete d.answers[q.ask]; delete d.done[q.ask]; }
    }
    function sheet(x, sh, c, h) {
      var d = draft(x), co = x.company || 'the company', foot = el('div', 'ck__foot'), ready = state(x) === 'check', count = el('p', 'ap-left_'), go_ = button('submit-btn', ready ? 'Send' : 'Next', done, ready ? 'send' : 'over'), heads = { legal: 'Only you know these', open: sh.items.some(function (it) { return it.place === 'legal'; }) ? 'Also still open' : 'Still open', done: 'Filled in for you', agree: 'Things to agree to' }, notes_ = { legal: 'We never guess them. Your answers are kept for the next form.', done: 'Change what is not right.' }, no = 0, nodes = [], parts = [], pages = 1, FEW = root.ATS_ASK_FEW || 99;      // everything on one screen (01-01). A small FEW shows that many at a time
      var empty_ = sh.items.filter(function (it) { return it.place !== 'done' && !it.under; }).length; h.textContent = !ready ? 'What ' + co + ' still asks' : empty_ ? n(empty_, 'question') + ', then send' : 'Check it and send'; count.setAttribute('role', 'status');
      function kept(q) { return S.is(q) || keeps(q) || ownWords(q) || q.remember === true || (q.refused ? /^$/ : /^(preferred|place|pay|adult|workUS|sponsor|linkedin)$/).test(K.topic(q.ask)); }
      // "If yes, who?" under a No is not asked: it says N/A, as their form wants something there
      function unders() { nodes.forEach(function (z) { if (!z.it.under) return; var up = sh.items.filter(function (i) { return i.q && i.q.ask === z.it.under; })[0], v = up ? val(up) : d.answers[z.it.under], no = /^no\b/i.test(v || ''), q = z.it.q.ask; z.node.hidden = !/^yes\b/i.test(v || ''); if (no && d.typing[q] !== 'N/A') { d.typing[q] = 'N/A'; z.it.na = true; } else if (!no && z.it.na) { z.it.na = false; d.typing[q] = ''; var f = z.node.querySelector('input,textarea'); if (f) f.value = ''; } }); }
      function val(it) { var v = it.q ? d.typing[it.q.ask] : it.v; return it.q && v === undefined ? d.answers[it.q.ask] : v; }
      function linked(q) { return !!K.link && !q.refused && !(q.options || []).length && q.kind !== 'yesno' && q.kind !== 'many' && K.topic(q.ask) === 'linkedin'; }
      function wrong(it) { if (it.skip) return false; var v = val(it), r = it.q && it.q.input === 'number' && it.q.number, m; if (it.a) return it.a.kind === 'tick' || !it.a.kind ? v !== true : !v; if (!v || !v.length) return true; if (linked(it.q)) { var l_ = K.link(v); return !l_.url && !l_.none; } if (it.q.input !== 'number') return false; m = /^\d+(\.\d+)?$/.test(String(v)); return !m || r && (r.min !== undefined && +v < r.min || r.max !== undefined && +v > r.max); }
      function save(it) {      // one answer, kept on our server; the same one is not sent twice
        if (it.skip) { if (it.sent !== 'skip') { it.sent = 'skip'; d.answers[it.q.ask] = ''; answered(x, { ask: it.q.ask, answer: '', skip: true }, it.q.ask, true); } return; } var q = it.q, v = val(it), said = JSON.stringify(v) + (kept(q) && sh.keep); if (wrong(it)) return it.sent === undefined ? undefined : emptied(it); if (it.sent === said) return; var first = it.sent === undefined; it.sent = said; spent.of = x.id; spent.step = 'ask'; d.answers[q.ask] = v; answered(x, { ask: q.ask, answer: v, remember: kept(q) && sh.keep && !(linked(q) && !K.link(v).url), kind: q.kind, options: q.options, refused: q.refused ? true : undefined }, q.ask, true);
        if (first) report((q.picks || []).indexOf(v) >= 0 ? 'tap' : q.input || ((q.options || []).length || q.kind === 'yesno' ? 'tap' : q.kind === 'long' ? 'long' : 'text'));
      }
      // emptied again, or no number any more: our server opens the question again and lets go of what it had
      function emptied(it) {
        var q = it.q, had = { ask: q.ask, answer: d.answers[q.ask], options: q.options, kind: q.kind }; it.sent = undefined; delete d.answers[q.ask]; delete d.done[q.ask];
        hand_(x, { ask: q.ask, answer: '', remember: kept(q) && sh.keep }, q.ask); if (known(had)) chain = chain.then(function () { return unknow(x, had); }).catch(function () { o.say('One answer is still remembered. You can take it out in My answers.', null, true); });
      }
      function tell() { unders(); var k = sh.items.filter(wrong).length, t = k ? n(k, 'answer') + ' to go' : root.ATS_APPLY_GO === true && sentBefore() && !eachOne() ? 'That is everything. It goes out when you press Next.' : ready ? 'Everything is filled in.' : 'That is everything. Next you look it over.'; if (count.textContent !== t) count.textContent = t; go_.classList.toggle('is-off', pages > 1 ? nodes.some(function (z) { return z.page === (sh.at || 0) && wrong(z.it); }) : !!k); nodes.forEach(function (z) { if (z.from) z.from.hidden = JSON.stringify(val(z.it)) !== JSON.stringify(z.it.pre); if (!wrong(z.it)) { z.node.classList.remove('is-open'); z.bad.hidden = true; } if (z.thin) { var v = z.it.sent !== undefined && typeof val(z.it) === 'string' ? thin([z.it.q.ask, val(z.it)]) : ''; z.thin.textContent = v; z.thin.hidden = !v; } }); }
      function ask_(it, node, id) {
        var q = it.q, options = (q.options || []).length ? q.options : q.kind === 'yesno' ? ['Yes', 'No'] : [], many = q.kind === 'many', v = val(it), picks = options.length ? [] : picksFor(q, x), f;
        if (v === undefined) { v = q.now || (ownWords(q) && me && me.facts && me.facts.avail) || (many ? [] : ''); if (v.length) d.typing[q.ask] = v; }
        if (linked(q)) return linkBox(it, node, id, v, set); if (q.refused) node.append(el('p', 'ap-from', 'Their form did not take your link, with or without https.' + (typeof q.refused === 'string' ? ' It says: \u201c' + q.refused.replace(/\.$/, '') + '\u201d.' : '') + ' Type it the way they want it.'));
        if (q.now) node.append(el('p', 'ck__empty', 'The company\u2019s page filled this in. Is it right?')); if (many) node.append(el('p', 'ck__empty', 'Choose all that fit.'));
        function set(w) { d.typing[q.ask] = w; if (w && w.length) it.skip = false; tell(); } function tap(w) { set(w); save(it); } function tapOn(w) { tap(w); onward_(); } function onward_() { if (pages < 2) return; var at_ = sh.at; clearTimeout(sh.next); sh.next = setTimeout(function () { if (sh.at === at_ && sheets[x.id] === sh && view === 'apply' && now === x.id && node.isConnected) done(); }, 260); }      // one tap answers and the next one comes. Back is there
        function typed(k) { f = field(id + 'f', k, typeof v === 'string' ? v : '', set); f.dataset.key = id + 'f'; f.addEventListener('change', function () { save(it); tell(); }); if (q.input !== 'number') setTimeout(function () { wording(f, q, x, node, tap); }); return f; }
        if (!many && options.length && options.length <= 8) node.append(big(options, v, tapOn, id));
        else if (many || options.length) { f = field(id + 'f', q, v, tap); node.append(f); }
        else if (q.input === 'number' && !(picks = picksFor(q, x)).length) { typed({ ask: q.ask, type: 'text', max: 6 }); f.inputMode = 'decimal'; node.append(add(el('div', 'ap-num'), f, q.number && q.number.unit && el('span', '', q.number.unit))); }
        else if (picks.length) { var own = add(el('div', 'ap-own'), typed(q)), b = big(picks, v, function (w) { f.value = ''; tapOn(w); }, id), show = button('jf-plain ap-mine', 'Type my own', function () { own.hidden = false; show.hidden = true; f.focus(); }); own.hidden = !v || picks.indexOf(v) >= 0; show.hidden = !own.hidden; f.addEventListener('input', function () { [].forEach.call(b.children, function (z) { z.classList.remove('is-on'); }); }); node.append(b, show, own); }
        else { node.append(typed(q)); draft_(f, q, x, node, function (t) { set(t); }, function () { return !!it.skip; }); }
        if (q.optional === true) { var sk = button('jf-plain ap-skip', it.skip ? 'Skipped. Undo' : 'Skip, they do not need it', function () { it.skip = !it.skip; if (it.skip) { d.typing[q.ask] = ''; if (f) f.value = ''; if (S.is(q)) S.skip(q, x); } sk.textContent = it.skip ? 'Skipped. Undo' : 'Skip, they do not need it'; tell(); if (it.skip) onward_(); }, id + 'skip'); node.append(sk); }
        if (q.remember === true) node.append(el('small', 'ap-mind', 'We remember this for the next company.'));
      }
      // the LinkedIn link: the start stands there, they add the end. Under it a guess made from their name: a question, never an answer until they tap it. The link to look is opened by them, we never open it
      function linkBox(it, node, id, v, set) {
        var q = it.q, START = K.START, k = knows_[x.id] || {}, p = Object.assign({}, k.profile, me && me.profile), g = K.guess(p.firstName, p.lastName), f = el('input'), say = el('p', 'ap-linksay'), box = null; f.type = 'text'; f.inputMode = 'url'; f.autocomplete = 'off'; f.spellcheck = false; f.setAttribute('autocapitalize', 'off'); f.maxLength = 400; f.value = v || START; f.dataset.key = id + 'f'; f.setAttribute('aria-label', String(q.ask)); f.setAttribute('aria-describedby', id + 's'); say.id = id + 's'; say.setAttribute('role', 'status');
        function tell2(late) { var a = K.link(f.value), t = a.url || a.none ? '' : a.why && late ? a.why : 'The end of the link is missing, after /in/. No LinkedIn? Type N/A.'; if (!a.url && a.why && !late) t = ''; if (say.textContent !== t) say.textContent = t; say.classList.toggle('is-bad', !!(late && a.why)); if (box) box.hidden = !!(a.url || a.none); }
        function put_(w) { f.value = w; set(w); save(it); tell(); tell2(true); }
        f.addEventListener('focus', function () { if (f.value === START) setTimeout(function () { try { f.setSelectionRange(START.length, START.length); f.scrollLeft = f.scrollWidth; } catch (e) {} }); });
        f.addEventListener('input', function () { set(f.value.trim() === START ? '' : f.value.trim()); tell2(false); });
        f.addEventListener('change', function () { var a = K.link(f.value); if (a.url || a.none) return put_(a.url || a.none); if (!f.value.trim()) f.value = START; if (!a.why) set(''); save(it); tell(); tell2(true); });
        node.append(f, say);
        if (g) { var use = button('jf-second', 'Use it', function () { put_(g); f.focus(); }, id + 'use'), see = out('', 'Open it to check', g); see.target = '_blank'; see.rel = 'noopener noreferrer'; box = add(el('div', 'ap-guess'), add(el('p'), document.createTextNode('Is this yours? '), el('b', '', g.replace(/^https:\/\/www\./, ''))), el('small', '', 'We made it from your name. It may be somebody else\u2019s.'), add(el('div', 'ap-guess__do'), use, see)); node.append(box); }
        tell2(!!v);
      }
      function agree_(it, node, id) {
        var a = it.a, words = node.firstChild; words.className = 'ck__text'; (a.links || []).forEach(function (l) { var url = safe(l.url); if (url) node.append(add(el('p', 'ck__link'), out('', l.text || 'Read it', url))); });
        if (a.kind === 'choice') node.append(big(a.options || [], it.v || '', function (w) { it.v = w; tell(); }, id));
        else if (a.kind === 'sign') { var l = el('label', 'ck__sign', 'Type your full name to sign'), i = el('input'); i.type = 'text'; i.autocomplete = 'off'; i.value = it.v || ''; i.dataset.key = id + 'f'; i.setAttribute('aria-describedby', id); i.addEventListener('input', function () { it.v = i.value.trim(); tell(); }); node.append(add(l, i)); }
        else { var t = el('label', 'ck__tick'), b = el('input'); b.type = 'checkbox'; b.checked = it.v === true; b.dataset.key = id + 'f'; b.setAttribute('aria-describedby', id); b.addEventListener('change', function () { it.v = b.checked; tell(); }); node.append(add(t, b, el('span', '', 'I agree'))); }
        if (a.standing && yesWords) { var all = tickBox('Use this for all my applications', sh.all); all.box.addEventListener('change', function () { sh.all = all.box.checked; }); node.append(all, el('p', 'ap-all', yesWords)); }
      }
      function last() { return sh.at >= pages - 1; }
      function turn(k, quiet_) {      // one page of the questions. Nothing is asked or lost by turning it
        sh.at = Math.max(0, Math.min(k, pages - 1)); nodes.forEach(function (z) { z.node.hidden = z.page !== sh.at; }); parts.forEach(function (x) { x.node.hidden = !x.of.some(function (z) { return !z.node.hidden; }); }); [].forEach.call(c.querySelectorAll('[data-last]'), function (z) { z.hidden = !last(); });
        if (back_) back_.hidden = !sh.at; if (step_) step_.textContent = (sh.at + 1) + ' of ' + pages; tell(); if (!quiet_) { roll(0); h.focus({ preventScroll: true }); }
      }
      function done() {
        var open_ = nodes.filter(function (z) { return wrong(z.it) && (last() || z.page === sh.at); }); nodes.forEach(function (z) { var on = open_.indexOf(z) >= 0; z.node.classList.toggle('is-open', on); z.bad.hidden = !on; });
        if (open_.length) { if (open_[0].page !== sh.at) turn(open_[0].page, true); open_[0].node.scrollIntoView({ block: 'center', behavior: gently() }); var f = open_[0].node.querySelector('input,textarea,select,button'); if (f) f.focus({ preventScroll: true }); return; }
        // an answer of ours that was never on their screen does not go: they are brought to it first
        var unread = nodes.filter(function (z) { return (last() || z.page === sh.at) && z.it.q && S.unread(z.it.q, x, val(z.it)); })[0]; if (unread) { if (unread.page !== sh.at) turn(unread.page, true); S.show(unread.it.q, x); unread.node.scrollIntoView({ block: 'center', behavior: gently() }); return o.say('Look at this answer first. We wrote it for you.'); }
        if (!last()) { nodes.forEach(function (z) { if (z.page === sh.at && z.it.q) save(z.it); }); return turn(sh.at + 1); }
        sh.items.forEach(function (it) { if (it.q) return save(it); d.agreed[it.a.id] = it.v; answered(x, { agree: it.a.id, value: it.v }, keyOf(it), true); }); keepSent(x); sh.over = true; if (sh.all) forAll(); report(); if (ready) { var z_ = card(x.id) || x; if (state(z_) === 'check') return void sendNow(z_); }      // then everything once more on one page, with the resume and the letter: only there is Send
       
        shown = ''; paint(); var y = card(x.id); if (view === 'apply' && now === x.id && y && !todo(y).length && state(y) !== 'check') onward(x.id);
      }
      add(c, el('p', 'ck__facts', [x.title, x.company].filter(Boolean).join(', ')), h);
      [''].concat(GROUPS).forEach(function (g) {
        var list = sh.items.filter(function (it) { return (it.place || '') === g; }); if (!list.length) return;
        var part = add(el('section', 'ap-sheet'), heads[g] && el('h2', '', heads[g]), notes_[g] && el('p', 'ap-why', notes_[g])); part.dataset.group = g;
        list.forEach(function (it) { var id = 'apq' + no++, node = el('div', 'ap-q'), words = el('p', 'ap-q__w', String(it.q ? it.q.ask : it.a.text)), r = it.q && it.q.number || {}, bad = el('p', 'jf-bad', it.a ? 'This one is still open.' : it.q.input === 'number' ? 'Type a number' + (r.min !== undefined && r.max !== undefined ? ' from ' + r.min + ' to ' + r.max : '') + '.' : linked(it.q) ? '' : 'This one needs an answer.'); words.id = id; bad.hidden = true; node.append(words); var from = it.from && !it.was ? el('p', 'ap-from', it.from) : null; if (from) node.append(from); if (it.q && K.private_(it.q.ask)) node.append(el('p', 'ap-from', 'Their form needs an answer here. It is for this form only.')); if (it.q) ask_(it, node, id); else agree_(it, node, id); node.append(bad); var little = it.q && !(it.q.options || []).length && it.q.kind !== 'yesno' && it.q.input !== 'number' ? el('p', 'ap-thin') : null; if (little) { little.hidden = true; node.append(little); } nodes.push({ it: it, node: node, bad: bad, thin: little, from: from }); part.append(node); }); parts.push({ node: part, of: nodes.slice(-list.length) }); c.append(part);
      });
      if (ready) { var given = sh.items.map(function (it) { return it.q && it.q.ask; }), rest = (x.rows || []).filter(function (r) { return given.indexOf(r[0]) < 0; }).map(rowOf); gainOf(x); guessed(x, c, rest); var all_ = el('section', 'ap-sheet ap-all_'); all_.append(el('h2', '', 'Everything else we send')); allOf(x, all_, rest); c.append(all_); }
      if (sh.items.some(function (it) { return it.q && kept(it.q); })) { var keep = tickBox('Remember my answers for the next company', sh.keep); keep.box.addEventListener('change', function () { sh.keep = keep.box.checked; sh.items.forEach(function (it) { if (!it.q || !kept(it.q) || it.sent === undefined) return; if (sh.keep) save(it); else { it.sent = JSON.stringify(val(it)) + false; var had = { ask: it.q.ask, answer: val(it), options: it.q.options, kind: it.q.kind }; if ((d.open || {})[had.ask]) hand_(x, Object.assign({}, had, { remember: false }), had.ask);      // not taken yet: it goes without the word to remember it
        chain = chain.then(function () { if (!S.is(had)) return o.calls.forget(had.ask); S.said(x, Object.assign({}, had, { remember: false })); return S.drop(had.ask); }).then(function () { return unknow(x, had); }).catch(function () { o.say('One answer is still remembered. You can take it out in My answers.', null, true); }); } }); }); keep.title = 'Answers about ' + co + ' itself are never kept.'; keep.dataset.last = ''; add(c, keep); }
      var asks_ = nodes.filter(function (z) { return z.it.q; }), few = FEW < 9 && asks_.length + (nodes.length > asks_.length ? 1 : 0) > 1, step_ = null, back_ = null; asks_.forEach(function (z, i) { z.page = few ? Math.floor(i / FEW) : 0; }); pages = few ? Math.ceil(asks_.length / FEW) + (nodes.length > asks_.length ? 1 : 0) : 1; nodes.forEach(function (z) { if (z.it.a) z.page = pages - 1; });
      if (few) { step_ = el('p', 'ap-count'); h.before(step_); back_ = button('jf-plain', 'Back', function () { turn(sh.at - 1); }, 'before'); }
      if (few) parts.forEach(function (z) { var g_ = z.node.querySelector('h2'); if (g_ && !z.of.some(function (y) { return y.it.a; })) g_.remove(); });      // one at a time needs no heading over each
      c.one = few; turn(sh.at || 0, true); return add(foot, more(x.id), count, ready && eachBox(x), ready && noLetter(x, go_), ready && goesTo(x), add(el('div', 'jf-acts'), go_, back_, ready && waitFor(x) || button('jf-second ap-later', 'Later', leave), ready && button('jf-plain', 'Don\u2019t apply', function () { settle(x, false); })));
    }
    function noLetter(x, send) { if (letterOf(x) !== 'ask') return null; send.textContent = 'Send without it'; return el('p', 'ap-noletter', 'Your cover letter is not ready yet. Nothing was sent.'); }
    function waitFor(x) { return letterOf(x) === 'ask' && button('jf-second', 'Wait for it', function () { noteWith(x.id, Object.assign({}, with_[x.id], { late: Date.now() })); o.say('We wait for your cover letter and add it.'); shown = ''; paint(); page(true); }, 'letter-wait'); }
    // only while an application may go out by itself (ATS_APPLY_GO, off today): wherever Send stands
    function eachBox(x) {
      if (root.ATS_APPLY_GO !== true || x.practice) return null; var each = tickBox('Show me each one before it goes', eachOne()); each.box.dataset.key = 'each'; if (!choices) readMe().then(function () { each.box.checked = eachOne(); }, function () {}); each.box.addEventListener('change', function () { eachOne(each.box.checked); });
      return add(el('div', 'ap-each'), each, el('p', 'ck__empty', 'Off: from the next one on, an application goes out as soon as every answer is known.'));
    }
    function goesTo(x) { var co = x.company || 'the company', p = el('p', 'ap-goes', x.practice ? 'This is a test. When you press Send, it goes to our own practice form.' : x.fileOut ? co + '\u2019s page already has your resume. Your application goes when you press Send.' : 'Your resume goes to ' + co + ' when you press Send.'); p.id = 'ckGoes'; return p; }
    /** "Did you work here before?" as we looked it up. It stands on its own, says where it is from, and the other answer is one tap: then the form is filled in once more with it. */
    function guessed(x, c, rows) {
      var k = knows_[x.id], w = k && k.worked, d = draft(x); if (!w || w.is === 'maybe') return; rows.slice().forEach(function (r) {
        if (K.topic(r[0]) !== 'worked' || !(w.is === 'no' ? /^no\b/i : /^yes\b/i).test(r[1])) return; rows.splice(rows.indexOf(r), 1); var id = 'apw' + rows.length, box = add(el('div', 'ap-q'), el('p', 'ap-q__w', r[0]), el('p', 'ap-from', w.is === 'no' ? 'Not on any of your resumes' : 'From your resume: ' + w.at)); box.firstChild.id = id;
        box.append(big(['Yes', 'No'], w.is === 'no' ? 'No' : 'Yes', function (v) { if (/^yes/i.test(r[1]) === (v === 'Yes') || d.redo) return; d.redo = 1; delete sheets[x.id]; o.say('Changed to ' + v + '. We fill their form in again with it.'); again(x, false, { ask: r[0], answer: v }); }, id));
        var at = c.querySelector('[data-group=done]'); if (!at) { at = add(el('section', 'ap-sheet'), el('h2', '', 'Filled in for you'), el('p', 'ap-why', 'Change what is not right.')); at.dataset.group = 'done'; var ag = c.querySelector('[data-group=agree]'); if (ag) ag.before(at); else c.append(at); } at.append(box);
      });
    }
    /** Once, before the first application: the four private questions, each on "Prefer not to say". One button. Nothing about them is read from anywhere. Later it is in My answers. */
    function privAsks() { return !privGone && meState !== 'wait' && meState !== 'bad' && (meState === 'ok' || me) && !(me && (me.picked || me.approved)) && !!K.privateBox; }
    function privStep(c, h) {
      var f = Object.assign({}, me && me.facts), go_; K.FOUR.forEach(function (k) { if (!f[k]) f[k] = 'decline'; }); if (f.race === 'decline') f.hispanic = 'decline';
      h.textContent = 'Four optional questions'; add(c, h, el('p', '', 'Many forms ask these. You don\u2019t have to answer, and we never guess. We ask you only once.'), K.privateBox(privData, f), el('p', 'ck__empty', 'Stored locked, used only for these questions on forms. Change it any time in My answers.'));
      go_ = button('submit-btn', 'Go on', function () {
        privGone = true; me = Object.assign({ profile: {}, yes: null }, me, { facts: Object.assign({}, me && me.facts, f), picked: true }); var mine = {}; K.FOUR.concat('hispanic').forEach(function (k) { if (f[k] !== undefined) mine[k] = f[k]; });
        chain = chain.then(readMe).then(function () { me = Object.assign({ profile: {}, yes: null }, me); me.facts = Object.assign({}, me.facts, mine); me.picked = true; return o.calls.saveMe(me); }).then(function (r) { if (!r.ok) throw 0; }).catch(function () { o.say('Your choices were not saved. They stay empty on forms. You can set them in My answers.', null, true); });
        // chosen after this form was filled in: once more, with it
        if (card(now) || mines[now] && mines[now].posted) { privRedo = now; var id_ = now; chain.then(function () { soon(); var x = card(id_); if (x && state(x) === 'check' && privRedo === id_) { privRedo = ''; o.say('We add your choices to this form. It takes a moment.'); again(x); } }); }
        o.view.dataset.key = ''; shown = ''; paint(); page(true);
      }, 'private'); add(c, add(el('div', 'jf-acts'), go_));
    }
    function forAll() { me = Object.assign({ profile: {}, facts: {} }, me, { yes: { words: yesWords, at: Date.now() } }); o.calls.saveMe(me).then(function (r) { if (!r.ok) throw 0; }).catch(function () { me.yes = null; o.say('That was not saved for your other applications. You can turn it on in My answers.', null, true); }); }
    // the steps in the order our server takes them for this application, and the one it is at: progress() below, the same as in the circle on the Jobs page and on the card of the board
    var STEPS = [['open', 'Opening their form'], ['fill', 'Filling in your answers'], ['attach', 'Adding your resume'], ['submit', 'Sending it']], STEP_OF = { opening: STEPS[0][1], answers: STEPS[1][1], resume: STEPS[2][1], sending: STEPS[3][1], letter: 'Waiting for your cover letter' };
    function steps(x) { var p = progress(x.id), l = el('ol', 'ap-steps'), i = p ? p.order.indexOf(p.step) : -1; if (x.tailoring) { var t_ = el('li', 'is-now', 'Tailoring your resume' + (x.job && x.job.letter ? ' and writing your letter' : '')); t_.setAttribute('aria-current', 'step'); l.append(t_); } (p ? p.order : ['opening', 'answers', 'resume', 'sending']).forEach(function (s, k) { var li = el('li', k < i ? 'is-done' : k === i ? 'is-now' : '', STEP_OF[s]); if (k === i) li.setAttribute('aria-current', 'step'); l.append(li); }); return l; }
    function table(rows) { var dl = el('dl', 'ap__sent'); rows.forEach(function (r) { dl.append(add(el('div'), el('dt', '', String(r[0])), el('dd', String(r[1] || '') ? '' : 'is-empty', String(r[1] || '') || 'Left empty'))); }); return dl; }

    /** the button that solves a refusal, and the small ones beside it */
    function solve(p, url) {
      var w = WAY[p.reason] || WAY.server, id = p.id, did = w[1];
      function there() { if (mines[id] === p && !p.posted) { delete mines[id]; shown = ''; paint(); } root.location.replace('#jobs/' + encodeURIComponent(id)); }      // the panel of the job: title, resume, letter, their page
      var main = did === 'site' && url ? out('submit-btn submit-btn--inline', w[0], url) : button('submit-btn', w[0], function () {
        if (did === 'me') { p.job.nameOk = p.on; return again(p); } if (did === 'care') { p.job.cared = true; return again(p); } if (did === 'again') return again(p); if (did === 'asis') return again(p, true); if (did === 'tomorrow') return keepIt(p); if (did === 'signin') { root.location.href = '/login.html?next=' + encodeURIComponent(root.location.pathname + root.location.hash); return; }
        if (did === 'answers') return go('#answers'); if (did === 'plan') return go('#plan'); if (did === 'rules') return go('#autopilot'); if (did === 'list' || did === 'mine') { var j = did === 'mine' && o.store.jobs().filter(function (z) { return z.id !== id && z.url && z.url === p.url; })[0]; return root.location.replace(j ? '#jobs/' + encodeURIComponent(j.id) : '#jobs'); }
        if (did === 'jobs') { if (mines[id] === p && !p.posted) { delete mines[id]; paint(); } root.location.replace(html.hasAttribute('data-feed') ? '#feed' : '#jobs'); return; } there();
      }, 'solve'); if (did === 'site' && url) main.addEventListener('click', function () { setTimeout(function () { document.dispatchEvent(new CustomEvent('atshack:theirs', { detail: id })); there(); }, 300); });
      return [main, p.reason === 'who' && button('jf-second', 'Choose another resume', there, 'other-resume'), p.reason === 'name' && button('jf-second', 'My name is different', function () { go('#answers'); }, 'my-name'), p.reason === 'tailor' && button('jf-second', 'Use my resume as it is', function () { again(p, true); }), /^(fields|link)$/.test(p.reason) && button('jf-second', 'Try again', function () { again(p); }), /^(tailor|fields|server)$/.test(p.reason) && !p.posted && button('jf-second', 'Change what we send', there), button('jf-plain', p.maybe ? 'Take it out' : 'Not now', function () { leave(); undo(p); }, 'notnow')];
    }
    function page(top, note) {
      var x = card(now), p = !x && mines[now] || null, priv = (x && /^(queued|working|check)$/.test(state(x)) && !x.consent || p && !p.why && !p.need.length && !p.consent) && privAsks(); if (priv && !privData) { file_('/extension/src-apply/apply/questions-data.js', function () { return root.applyQuestionData; }).then(function () { privData = root.applyQuestionData.SETTINGS; }, function () { privGone = true; }).then(function () { shown = ''; paint(); page(true); }); priv = false; }
      if (x && state(x) === 'check' && !priv) { knowCard(x); if (!(knows_[x.id] || {}).ok) { if (o.view.dataset.key === 'know|' + now) return; o.view.dataset.key = 'know|' + now; o.view.replaceChildren(headOf(x), add(el('div', 'ck'), add(el('section', 'ck__card ck__done'), el('p', 'ck__empty', 'One moment')))); return; } }
      var left = x ? todo(x) : [], sh = x ? sheetFor(x, left) : null, s = priv ? 'private' : sh ? 'ask' : left.length ? 'ask' : x ? state(x) : p ? p.why ? 'refused' : p.need.length ? 'who' : 'queued' : '', key = [now, s, x ? letterOf(x) : ''].concat(priv ? [] : sh ? ['sheet', !!yesWords, state(x) === 'check'].concat(sh.items.map(function (it) { return keyOf(it) + (it.q ? shape(it.q) : ''); })) : s === 'ask' ? left[0].q ? left[0].q.ask + shape(left[0].q) : left[0].a.text + !!yesWords : s === 'who' ? p.need.length : s === 'check' ? x.seen : s === 'code' ? [x.codeTries || 0, x.codeNew || 0, x.codeSays || '', !!x.codeAgain, !!x.live, x.codeSentTo, (codes[now] || {}).note || ''] : x ? ['', x.step, x.live, x.copy, x.picture, x.why, !!x.consent, s === 'queued' ? waitsFor(x) : ''] : p ? ['', p.why, !!p.unsure, !!p.tailoring] : ['', loaded, trouble]).join('|'), said_ = notes[now]; if (said_ && x && x.state === 'check' && !busy[now]) { note = note || said_; delete notes[now]; } var same = o.view.dataset.key === key && !note; if (same && !top) return;
      var y_ = side() ? o.view.scrollTop : root.scrollY, was = o.view.dataset.key || ''; if (!top && !waits && s === 'check' && !note && o.view.dataset.seen && o.view.dataset.seen !== x.seen && was.indexOf(now + '|check||') === 0) note = NO.changed; o.view.dataset.seen = x ? x.seen : ''; o.view.dataset.key = key;
      var ck = el('div', 'ck'), c = el('section', 'ck__card' + (/^(check|ask|who|code|private)$/.test(s) ? '' : ' ck__done')), j = x || p || {}, h = el('h1'), acts = el('div', 'jf-acts'), co = j.company || 'the company', url = safe(j.link || j.url), foot = null; h.tabIndex = -1;
      var facts = el('p', 'ck__facts', [j.title, /^(ask|who)$/.test(s) && j.company].filter(Boolean).join(', ')); function words(t) { h.textContent = t; }
      if (!s) {
        words(loaded ? 'This application is not here any more' : trouble ? 'This did not load' : 'One moment'); add(c, h, el('p', '', loaded ? 'You can look it up in Applications.' : trouble || 'Looking up your application.')); if (trouble && !signedOut) acts.append(button('submit-btn', 'Try again', look)); if (signedOut) { var a = el('a', 'submit-btn submit-btn--inline', 'Sign in'); a.href = '/login.html'; acts.append(a); } add(c, acts);
      } else if (priv) privStep(c, h);
      else if (s === 'who') {
        var k = p.need[0]; c.append(facts); c.append(el('p', 'ap-count', n(p.need.length, 'question') + ' left'), h); question(c, h, { ask: { firstName: 'What is your first name?', lastName: 'What is your last name?', email: 'What is your email?', phone: 'What is your phone number?', city: 'What city do you live in?', state: 'What state do you live in?' }[k[0]], kind: 'text', options: k[0] === 'state' ? STATES : [], local: true, hold: p.typing, type: { email: 'email', phone: 'tel' }[k[0]], auto: k[2] }, function (v) {
          if (k[0] === 'email' && !/^\S+@\S+\.\S{2,}$/.test(v) || k[0] === 'phone' && v.replace(/\D/g, '').length < 10) return o.say(k[0] === 'email' ? 'That email looks incomplete.' : 'That phone number looks incomplete.');
          tell_(k[0], v); });
        if (k[0] === 'state') c.append(button('jf-plain', 'I live outside the US', function () { tell_('abroad', true); }));      // no state is made up for them, and no "United States"
        function tell_(key, v) { p.profile[key] = v; p.need = p.need.slice(1); me = Object.assign({ facts: {}, yes: null }, me); me.profile = Object.assign({}, me.profile); me.profile[key] = v; o.calls.saveMe(me).catch(function () {}); paint(); if (!p.need.length) p.going = handOver(p); }
      } else if (sh) { if (note) c.append(el('p', 'ln__why', note)); foot = sheet(x, sh, c, h);
      } else if (s === 'ask') {
        add(c, note ? el('p', 'ln__why', note) : null, facts, el('p', 'ap-count', n(left.length, 'question') + ' left'), h); askNow(x, c, h); add(c, more(x.id), el('p', 'ck__empty ap-wait', keepWords()));
      } else if (s === 'queued' || s === 'working' || s === 'sending') {
        var going = s === 'sending', held = going && x && inLine(x), put_ = !!x && later(x); words(p && p.tailoring ? 'Tailoring your resume for ' + co : put_ ? 'Kept for ' + (dayOf(x.from) === 'tomorrow' ? 'tomorrow' : 'later') : held ? 'In line to send to ' + co : going ? 'Sending it to ' + co : 'Applying to ' + co); add(acts, button('jf-second', 'Stop', stop, 'stop'), openOnes().filter(function (y) { return wordOf(y)[1] === 'run'; }).length > 1 && button('jf-plain', 'Stop all of them', function (b) { stopAll(b).then(function () { b.textContent = 'Stop all of them'; }); }, 'stop-all'));
        add(c, h, facts, put_ ? null : s === 'queued' && x && !waitsFor(x) ? el('p', 'ap-count', 'Starting') : null, put_ ? null : steps(x || p), el('p', '', p && p.tailoring ? 'This takes about a minute. Keep this page open until then, and look at other jobs. Nothing is sent before you press Send.' : put_ ? waitsFor(x) + '. You can close this page. ' + (going ? 'Stop works until it is sent.' : x.consent ? 'We send it when it is ready, as you agreed.' : 'Nothing is sent before you press Send.') : held ? waitsFor(x) + '. It goes out by itself, you can close this page. Stop works until it is sent.' : going ? 'This takes up to a minute.' : p && p.unsure ? waitsFor(p) + ' ' : (waitsFor(x || {}) ? waitsFor(x) + '. ' : 'This takes about a minute. ') + 'You can go on and add other jobs, or close this page. ' + (x && x.consent ? 'We send it when it is ready, as you agreed. You can stop it until then.' : 'Nothing is sent before you press Send.')), acts); if (!going && x && x.consent) acts.append(button('jf-plain', 'Ask me before you send it', function (b) { askFirst(b, x); }));
      } else if (s === 'refused') {
        words(p.full ? 'That is all for today' : p.maybe ? 'We are not sure how it ended' : CARE.test(p.reason) ? 'One question first' : 'It did not start'); add(c, h, facts, el('p', '', p.why), p.box ? p.job.agree = agreeBox(p.job) : null, add.apply(null, [acts].concat(p.box ? [button('submit-btn', 'Try again', function () { again(p); }), button('jf-plain', 'Not now', function () { leave(); undo(p); })] : solve(p, url))));
      } else if (s === 'check') foot = check(x, c, h, note);
      else if (s === 'sent' && x.practice) {
        words('Test, nothing was sent'); add(c, h, facts, el('p', '', 'This was a test with our own practice form. ' + co + ' did not get anything.'), add(acts, button('submit-btn', 'Done', leave)));
      } else if (s === 'sent') {
        words('Sent to ' + co); var said = el('div', 'ap-copy'), see = button('jf-second', 'See what was sent', async function (b) { b.disabled = true; b.textContent = 'Opening'; try { var got = copies[x.id] = copies[x.id] || await o.calls.copy(x.id); if (!said.firstChild) add(said, el('h2', 'ap-left', 'What was sent'), x.resume && el('p', '', 'Resume: ' + x.resume), table(sentRows(got)), emptyOf(got).length && el('h2', 'ap-left', 'Left empty'), emptyOf(got).length && table(emptyOf(got).map(function (q) { return [q, '']; }))); b.remove(); } catch (e) { b.disabled = false; b.textContent = 'See what was sent'; o.say('It did not open. Try again.', null, true); } });
        add(c, h, facts, el('p', 'ap-proof', x.code === 'mail' ? co + ' emailed you that it has your application.' : x.proof ? 'The company\u2019s page said: \u201c' + heard(x.proof) + '\u201d' : 'The company\u2019s page confirmed it.'), add(acts, button('submit-btn', 'Done', leave), x.copy && see, x.picture && button('jf-second', 'See the company\u2019s page', function (b) { picture(b, x); })), el('p', 'ck__empty', 'It stays in Applications, with everything we sent.'), said); if (x.copy) see.click();      // what was sent stands there at once; the button is only left when it did not load
      } else if (s === 'not confirmed') {
        words('We are not sure it went through'); add(c, h, facts, !x.canTell && el('p', '', x.why || 'We pressed Submit, but the company\u2019s page showed no confirmation.'), el('p', '', x.canTell ? 'Check your email for a message from ' + co + ' first. If this one did arrive and you press Send it again, they get a second application.' : 'Look in your email for a message from ' + co + '. We will not send it a second time.'), add(acts, button('submit-btn', 'It went through', function () { settle(x, true); }), x.canTell && button('jf-second', 'Send it again', function (b) { sendAgain(b, x); }), x.picture && button('jf-second', 'See the company\u2019s page', function (b) { picture(b, x); }), url && out('jf-second', 'Open the job', url)));
      } else if (s === 'code') typeCode(x, c, h, facts, co);
      else if (s === 'checking') {
        words('Checking the code'); var one = el('ol', 'ap-steps'), li = el('li', 'is-now', 'Waiting for ' + co + '\u2019s answer'); li.setAttribute('aria-current', 'step'); one.append(li);
        add(c, h, facts, one, el('p', '', 'This usually takes a few seconds. If the company\u2019s page is slow, it can take some minutes.'), el('p', '', 'You can leave this page. The answer will be here.'));
      } else if (late(x)) {
        words('The code was not typed in time'); add(c, h, facts, el('p', '', x.why || 'Not sent. The code was not typed in time.'), el('p', '', x.canAgain ? 'Your answers are kept. Start again and they email you a new code.' : 'You can still apply on their page. The form there starts empty.'), add(acts, x.canAgain ? button('submit-btn', 'Start again', function (b) { newCode(b, x); }) : url && out('submit-btn submit-btn--inline', 'Open the company\u2019s page', url), !x.canAgain && button('jf-second', 'I sent it myself', function () { settle(x, true); }), button('jf-plain', 'Take it out', function () { settle(x, false); })));
      } else if (x.live) {
        words(co + ' needs one more step'); add(c, h, facts, el('p', '', x.why || 'They may have emailed you a code. Type it on their page.'), el('p', '', 'Their page is open and filled in. Finish it right here.'), add(acts, button('submit-btn', 'Finish it here', function (b) { live(b, x); }, 'live'), button('jf-second', 'Leave it', function () { settle(x, false); })));
      } else if (stopped(x) || s === 'failed') {
        words(stopped(x) ? 'You stopped this one' : 'It was not sent'); add(c, h, facts, el('p', '', stopped(x) ? stopWords(x) : x.why || 'Something went wrong on the company\u2019s page.'), add(acts, button('submit-btn', 'Start again', function () { again(x); }), url && out('jf-second', 'Open the company\u2019s page', url), button('jf-plain', 'Take it out', function () { settle(x, false); })));
      } else {
        words('This one needs you'); add(c, h, facts, el('p', '', x.why || 'We could not finish this form.'), el('p', '', 'On the company\u2019s page the form starts empty.'), add(acts, url && out('submit-btn submit-btn--inline', 'Open the company\u2019s page', url), button('jf-second', 'I sent it myself', function () { settle(x, true); }), button('jf-plain', 'Leave it', function () { settle(x, false); })));
      }
      if (x && x.practice && s !== 'sent') c.prepend(el('p', 'ln__why', 'Test: this goes to our own practice form. ' + (x.company || 'The company') + ' gets nothing.'));
      if (s) { var t_ = el('p', 'ln__why ap-trouble', trouble); t_.hidden = !trouble; t_.setAttribute('role', 'status'); ck.append(t_); if (passed && passed.to === now) { var ps_ = el('p', 'ap-passed', passed.words); ps_.setAttribute('role', 'status'); ck.append(ps_); } if (!c.one && !priv) ck.append(add(el('div', 'pn-top'), chipOf(j, s), c.clock)); } add(ck, c, foot); var held = sh && !top && o.view.contains(document.activeElement) && document.activeElement.dataset.key; o.view.classList.add('pn', 'pn--in'); o.view.replaceChildren(headOf(j), ck); if (held) { var f_ = o.view.querySelector('[data-key="' + held + '"]'); if (f_) f_.focus({ preventScroll: true }); } if (top || was.split('|').slice(0, 3).join() !== key.split('|').slice(0, 3).join()) { roll(0); h.focus({ preventScroll: true }); } else roll(note ? 0 : y_);
    }
    function rowOf(r) { return [String(r[0]), Array.isArray(r[1]) ? r[1].join(', ') : String(r[1] || '')]; }
    var gains = {}, unfolded = {};      // gains: what tailoring did to the match, in real numbers (account.html counts it with the Jobs page's own count)
    function gainOf(x) { var w = with_[x.id]; if (!o.gain || !w || !w.resume || gains[x.id] !== undefined) return; gains[x.id] = ''; Promise.resolve(o.gain(x.id, w.resume, w.own)).then(function (t) { if (!t) return; gains[x.id] = t; if (view === 'apply' && now === x.id && card(x.id) && state(card(x.id)) === 'check') { shown = ''; paint(); } }, function () {}); }
    // the resume, then every line of the form
    function allOf(x, c, rows, new_) {      // new_(row): said or agreed to for this job. Those stand open, what they told us before is folded, and all of it can be read before Send
      var P = root.ATSApplyPlan, w = with_[x.id] || {}, saved_ = w.resume && !w.own && o.resumes().filter(function (r) { return r.id === w.resume && !r.own; })[0];
      if (P && x.resume && /\.pdf$/i.test(x.resume)) c.append(P.papers({ kind: 'resume', id: w.resume, title: 'Your resume', name: (saved_ ? saved_.name : x.resume) + (gains[x.id] ? '. ' + gains[x.id] : ''), files: async function () { return { resume_pdf_base64: (await o.calls.resume(x.id)).pdf }; }, paper: o.paper, edit: saved_ && o.edit, say: o.say }));
      else if (x.resume) c.append(add(el('div', 'ck__resume ck__resume--own'), add(el('span'), el('b', '', 'Your resume'), el('small', '', x.resume)), button('jf-second', 'Open', function (b) { showResume(b, x); })));
      if (P && x.letter) c.append(P.papers({ kind: 'letter', id: w.letter, title: 'Your cover letter', name: x.letter, files: async function () { return { cover_pdf_base64: (await o.calls.letter(x.id)).pdf }; }, letter: function () { return ''; }, paper: o.paper, say: o.say }));      // the very file our server sends. No Edit here: a change would only reach the saved copy
      else if (x.letterAsked && (!with_[x.id] || w.none)) c.append(el('p', 'ck__empty', 'No cover letter goes along.'));
      else if (x.letterPlace === false || x.letterAsked === false && w.late) c.append(el('p', 'ck__empty', 'Their form has no place for a cover letter, so none goes along.'));
      var quiet_ = rows.filter(function (r) { return K.private_(r[0]) && r[1]; }); rows = rows.filter(function (r) { return quiet_.indexOf(r) < 0; });
      differs(rows).concat(root.ATSReplyMail && root.ATSReplyMail.noPlus(x.id) ? 'This form does not take your +jobs address. We send your normal one, so this one is not live tracked.' : []).forEach(function (t) { c.append(el('p', 'ap-thin', t)); }); var fresh_ = new_ ? rows.filter(new_) : rows, old_ = new_ ? rows.filter(function (r) { return !new_(r); }) : []; if (fresh_.length) c.append(table(fresh_));
      if (old_.length) { var fold = add(el('details', 'ap-saved'), el('summary', '', 'Contact details and saved answers'), table(old_)); fold.open = unfolded[x.id] !== false; fold.firstChild.dataset.key = 'saved-rows'; fold.addEventListener('toggle', function () { unfolded[x.id] = fold.open; }); c.append(fold); }
      if (quiet_.length) { var said_ = quiet_.map(function (r) { return r[1]; }).filter(function (v, i, l) { return l.indexOf(v) === i; }), fold_ = add(el('details', 'ap-quiet'), el('summary', '', 'Private questions: ' + (said_.length === 1 ? said_[0] : 'as you chose')), table(quiet_)); fold_.firstChild.dataset.key = 'private-rows'; c.append(fold_); }
      (x.later || []).forEach(function (t) { c.append(el('p', 'ck__empty', 'After Send, on the company\u2019s page: ' + t)); });
    }
    function check(x, c, h, note) {
      var d = draft(x), foot = el('div', 'ck__foot'), send = button('submit-btn', 'Send', function () { sendNow(x); }, 'send'), co = x.company || 'the company', given = (x.asks || []).map(function (q) { return [q.ask, d.answers[q.ask]]; }), rows = (x.rows || []).filter(function (r) { return !given.some(function (g) { return g[0] === r[0]; }); }).concat(given).map(rowOf);
      gainOf(x); (x.agrees || []).forEach(function (g) { var v = d.agreed[g.id]; if (v && !rows.some(function (r) { return r[0] === String(g.text); })) rows.push([String(g.text), v === true ? 'I agree' : String(v)]); });      // what they agreed to goes along, so it stands here too
      if (x.consentStop) note = note || 'We did not send it by itself, because the company asks for something only you can decide: ' + x.consentStop; h.textContent = 'Ready to send'; send.setAttribute('aria-describedby', 'ckGoes');
      add(c, note || x.fileOut && x.why ? el('p', 'ln__why', note || x.why) : null, h, el('p', 'ck__facts', [x.title, x.company].filter(Boolean).join(', ')), el('p', '', 'This is everything we send.'));
      guessed(x, c, rows); allOf(x, c, rows, function (r) { return r[1] && Object.keys(d.done).some(function (k) { return k === r[0] || k.slice(-r[0].length) === r[0] && /^\d+$/.test(k.slice(0, -r[0].length)); }); }); rows.filter(thin).slice(0, 3).forEach(function (r) { c.append(thinBox(x, r)); });
      c.append(add(el('p', 'ck__empty'), document.createTextNode('Something not right? '), button('jf-plain', 'Change it in My answers', function () { go('#answers'); }), document.createTextNode(', then '), button('jf-plain', 'fill it in again', function () { again(x); }), document.createTextNode('.')));
      var tick_ = eachBox(x); if (tick_) c.append(tick_);
      var goes = goesTo(x);
      return add(foot, more(x.id), noLetter(x, send), goes, add(el('div', 'jf-acts'), send, waitFor(x) || button('jf-second', 'Later', leave), button('jf-plain', 'Don\u2019t apply', function () { settle(x, false); })));
    }
    async function sendNow(x, tomorrow, self) {
      if (busy[x.id] || letterOf(x) === 'wait') return;      // one press is enough
      if (letterOf(x) === 'ask') noteWith(x.id, Object.assign({}, with_[x.id], { late: 0, none: 1 }));      // the button said so: without the letter
      if (self) { busy[x.id] = 'send'; shown = ''; paint(); if (!(await hold(x))) { delete busy[x.id]; shown = ''; paint(); return o.say('Not sent. Look it over and press Send when it is right.', view === 'apply' && now === x.id ? null : [['Open it', function () { open(x.id); }]]); } x = card(x.id) || x; if (x.state !== 'check') { delete busy[x.id]; return; } }
      var d = draft(x), answers = {}, agreed = {}, a, why;
      (x.asks || []).forEach(function (q) { answers[q.ask] = d.answers[q.ask]; }); (x.agrees || []).forEach(function (g) { agreed[g.id] = d.agreed[g.id]; }); report(); busy[x.id] = 'send'; paint(); if (nextUp(x.id).length) { passed = { to: nextUp(x.id)[0].id, words: 'Sending to ' + (x.company || 'the company') + '. Here is the next one.' }; onward(x.id); } await chain; var seen_ = d.seen || x.seen, left_ = root.navigator.onLine !== false;
      try { a = await o.calls.send(x.id, { seen: seen_, answers: answers, agreed: agreed, tomorrow: tomorrow || undefined, auto: self === true || undefined }); } catch (e) { a = /signed-out/.test(e.message) ? { why: NO.link } : root.navigator.onLine === false && e.message === 'Failed to fetch' && e.name === 'TypeError' && !left_ ? { why: 'No connection. It was not sent.' } : { ok: true }; }
      if (a.ok) { if (a.from) o.say('Kept. It goes out ' + dayOf(a.from) + '.'); gone[x.id] = { seen: seen_, at: Date.now() }; return soon(); }        // also when the answer got lost: the next look says how it stands
      if (a.reason !== 'daily') d.seen = ''; delete busy[x.id]; why = a.why || (a.reason === 'daily' ? full(a.next) : '') || (a.reason === 'closed' ? 'The company\u2019s form is not open any more. Fill it in again.' : NO[a.reason]) || 'It was not sent. Look at it once more.'; if (a.job && a.job.id === x.id) { jobs = jobs.map(function (z) { return z.id === x.id ? a.job : z; }); reopen(a.job, a.reason === 'questions'); }
      soon(); shown = ''; if (card(x.id) && card(x.id).state !== 'check') return paint(); paint(); if (view === 'apply' && now === x.id) page(true, why); else if (a.reason !== 'daily') o.say(name(x) + ' was not sent. ' + why, null, true);
      if (a.reason === 'daily') o.say(name(x) + ' was not sent. ' + why, [['Send it ' + (dayOf(a.next) === 'tomorrow' ? 'tomorrow' : 'then'), function () { sendNow(card(x.id) || x, true); }]], true);
    }
    function dialog(title) { var d = el('dialog', 'ap__dlg ck__paper'), h = el('h2', '', title), box = el('div'); h.id = 'ckPaper'; d.setAttribute('aria-labelledby', h.id); add(d, add(el('header'), h, button('jf-second', 'Close', function () { d.close(); })), box); d.box = box; return d; }
    async function shows(b, title, f) { b.disabled = true; var words = b.textContent; b.textContent = 'Opening'; var d = dialog(title); try { await f(d.box, function () { d.addEventListener('close', function () { d.remove(); if (b.isConnected) b.focus({ preventScroll: true }); }); document.body.append(d); d.showModal(); }); } catch (e) { d.remove(); o.say('It did not open. Try again.', null, true); } b.disabled = false; b.textContent = words; }
    function showResume(b, x) { shows(b, 'The resume we send', async function (box, up) { var a = await o.calls.resume(x.id), get; if (a.pdf) { up(); return o.paper(box, { pdf: a.pdf, label: 'Your resume' }); } get = el('a', 'jf-second', 'Open the Word file'); get.href = URL.createObjectURL(a.file); get.download = x.resume; add(box, el('p', '', 'It goes out as a Word file.'), get); up(); }); }
    function picture(b, x) { shows(b, 'The company\u2019s page', async function (box, up) { var i = el('img', 'ap-pic'); i.alt = 'The company\u2019s page after Send'; i.src = URL.createObjectURL(await o.calls.picture(x.id)); box.append(i); up(); }); }

    // ================================================================ the code the company emails after Submit
    function notice(x) { try { if (root.Notification.permission !== 'granted') return; var m = new root.Notification((x.company || 'The company') + ' emailed you a code', { body: 'Type it in ATSHack to finish your application.', tag: 'code' + x.id }); m.onclick = function () { root.focus(); m.close(); open(x.id); }; } catch (e) {} }
    function callFor(x) {      // once for each code and each wrong try, wherever in the dashboard they are
      var mark = (x.codeNew || 0) + '/' + (x.codeTries || 0), had = toldCode[x.id]; if (had === mark) return; toldCode[x.id] = mark; if (document.hidden) notice(x); if (view === 'apply' && now === x.id) return;
      line(); if (!x.codeTries) return;      // a new code is said by the number on Applications and, while it runs out, by the small card
      o.say('That code for ' + (x.company || 'the company') + ' did not work. Type the newest one.', [['Type the code', function () { open(x.id); }]], true);
    }
    function minutes(x) { var ms = x.codeTill - Date.now(); return !(x.codeTill > 0) ? '' : ms <= 0 ? 'Time is up. We are checking where it stands.' : ms < 60000 ? 'Less than a minute left' : 'About ' + n(Math.min(20, Math.round(ms / 60000)), 'minute') + ' left'; }
    function clockOf(x) { var s = Math.round((x.codeTill - Date.now()) / 1000); return !(x.codeTill > 0) ? '' : s <= 0 ? 'Time is up. We are checking where it stands.' : (s = Math.min(1200, s), Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2) + ' left'); }
    // a code pressed right before a refresh may not have arrived (Safari drops the request, which is no answer). Until the server has answered it stands in the box again, with a word about it
    var HELD = 'atshack:code:'; function of(x) { return (x.codeNew || 0) + '/' + (x.codeTries || 0); }
    function letGo() { try { Object.keys(root.sessionStorage).forEach(function (key) { if (key.indexOf(HELD)) return; var x = card(key.slice(HELD.length)), k = JSON.parse(root.sessionStorage.getItem(key)); if (!x || !wants(x) || !k || k.of !== of(x)) root.sessionStorage.removeItem(key); }); } catch (e) {} }
    function heldCode(x) { try { var k = JSON.parse(root.sessionStorage.getItem(HELD + x.id) || 'null'); if (k && k.of === of(x)) return { text: k.text, of: k.of, note: 'We could not tell if the code arrived. Press the button again.' }; } catch (e) {} return null; }
    function holdCode(id, k) { try { if (k) root.sessionStorage.setItem(HELD + id, JSON.stringify({ text: k.text, of: k.of })); else root.sessionStorage.removeItem(HELD + id); } catch (e) {} }
    function bare(v) { return String(v).replace(/[\s\u2010-\u2015-]/g, ''); }      // capitals stay as typed
    // the way to their own mail. We never read it
    function mailOf(x) {
      var to = String(x.codeSentTo || ''), at = to.split('@')[1] || '';
      if (/^(outlook|hotmail|live|msn)\./i.test(at)) return ['Open my Outlook', 'https://outlook.live.com/mail/']; if (/^(yahoo|ymail)\./i.test(at)) return ['Open my Yahoo mail', 'https://mail.yahoo.com/']; if (/^(icloud|me|mac)\./i.test(at)) return ['Open my iCloud mail', 'https://www.icloud.com/mail'];
      return ['Find it in Gmail', 'https://mail.google.com/mail/' + (to ? '?authuser=' + encodeURIComponent(to) : '') + '#search/' + encodeURIComponent('from:' + (/@([\w.-]+)$/.exec(x.codeFrom || '') || ['', 'greenhouse-mail.io'])[1] + ' newer_than:1d')];
    }
    function typeCode(x, c, h, facts, co) {
      var k = codes[x.id] = codes[x.id] || heldCode(x) || { text: '', note: '' }, kind = x.codeKind || {}, box = el('div', 'ap-type ap-code'), l = el('label', '', kind.length ? 'The ' + kind.length + (kind.letters === false ? '-digit' : '-character') + ' code from the email' : 'The code from the email'), i = el('input'), bad = el('p', 'jf-bad'), mail = mailOf(x), left = el('p', 'pn-left', clockOf(x)), go_, clock;
      if (k.of !== undefined && k.of !== of(x)) { k.text = ''; k.note = ''; } k.of = of(x);
      h.textContent = 'Type the code ' + co + ' emailed you'; left.setAttribute('role', 'timer'); c.clock = left; if (kind.length) i.placeholder = kind.length + (kind.letters === false ? ' numbers' : ' letters and numbers'); i.id = 'apCode'; l.htmlFor = i.id; i.type = 'text'; i.inputMode = kind.letters === false ? 'numeric' : 'text'; i.autocomplete = 'one-time-code'; i.setAttribute('autocapitalize', 'off'); i.setAttribute('autocorrect', 'off'); i.spellcheck = false; i.maxLength = 40; i.value = k.text;
      bad.id = 'apCodeBad'; bad.setAttribute('role', 'alert'); bad.textContent = k.note || (x.codeTries ? (x.codeSays ? co + ' says: \u201c' + String(x.codeSays).replace(/\.$/, '') + '\u201d. ' : 'That code did not work. ') + 'Use the newest email, and type it exactly as it stands there.' : ''); bad.hidden = !bad.textContent; if (!bad.hidden) { i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', bad.id); }
      i.addEventListener('input', function () { k.text = i.value; if (kind.length && bare(i.value).length === kind.length) sendCode(x, i, bad); });      // complete: no button needed
      i.addEventListener('paste', function (e) { var t = e.clipboardData && bare(e.clipboardData.getData('text')); if (!t || t.length > 40) return; e.preventDefault(); i.value = t; i.dispatchEvent(new Event('input', { bubbles: true })); });
      i.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); sendCode(x, i, bad); } });
      go_ = button('submit-btn', 'Finish', function () { sendCode(x, i, bad); }, 'code'); add(box, l, add(el('div', 'ap-code__in'), i, go_), bad); function ready_() { go_.classList.toggle('is-off', kind.length ? bare(i.value).length !== kind.length : bare(i.value).length < 3); } i.addEventListener('input', ready_); ready_();
      clock = setInterval(function () { if (!left.isConnected) return clearInterval(clock); var y_ = card(x.id) || x, t = clockOf(y_); left.classList.toggle('is-low', y_.codeTill - Date.now() < 120000); if (left.textContent !== t) { left.textContent = t; if (/^Time/.test(t)) look(); } }, 1000); left.classList.toggle('is-low', x.codeTill - Date.now() < 120000);
      var help = el('div', 'ap-help'); var known_ = [x.codeSentTo && ['Sent to', x.codeSentTo], x.codeFrom && ['From', x.codeFrom]].filter(Boolean), where = el('div', 'pn-wt'); known_.forEach(function (r) { where.append(add(el('div', 'pn-wt__l'), el('span', '', r[0]), el('b', '', r[1]))); });      // only what our server knows
      add(help, el('h2', '', known_.length ? 'Where to find it' : 'No email yet?'), known_.length && where,
        add(el('div', 'jf-acts'), mail && out('jf-second', mail[0], mail[1]), x.codeAgain && button('jf-second', 'Send me a new code', function (b) { newCode(b, x); })), el('p', 'ck__empty', 'Not there? It can take a few minutes. Look in Spam and Promotions too. ' + (x.codeFrom ? '' : 'It usually comes from no-reply@us.greenhouse-mail.io, with ' + co + ' in the subject. ') + 'If there are several, use the newest.' + (x.codeAgain ? ' If the time runs out, press Start again and they send a new code.' : '')), add(el('div', 'jf-acts ap-last'), x.live && button('jf-plain', 'Use the company\u2019s page', function (b) { live(b, x); }, 'live'), button('jf-plain', 'Leave it', function () { settle(x, false); })));
      add(c, h, facts, el('p', '', x.codeNew ? 'A new email is on its way. Only the newest code works.' : 'Your application is filled in. It goes through once you type this code.'), box, help);
    }
    var REFUSED = { fields: 'That does not look like the code. Type it as it stands in the email.', late: 'The time for this code is over.', off: 'Sending is stopped right now. Your code was not used. Try again later.', closed: 'The company\u2019s page is closed.' };
    async function sendCode(x, i, bad) {
      var k = codes[x.id], v = i.value.trim(), why = ''; if (busy[x.id]) return;
      if (bare(v).length < 3) { bad.textContent = 'Type the code from the email first.'; bad.hidden = false; i.setAttribute('aria-invalid', 'true'); i.focus(); return; }
      k.text = v; k.note = ''; holdCode(x.id, k); busy[x.id] = 'code'; paint();
      try { var a = await o.calls.code(x.id, { code: bare(v) }); holdCode(x.id, null); if (!a.ok && a.reason !== 'busy') why = REFUSED[a.reason] || 'That did not work. Try again.'; }
      catch (e) { why = /signed-out/.test(e.message) ? NO.link : 'We could not tell if the code arrived. If this page still asks for it, press the button again.'; }
      if (asking) await asking; k.note = why; await look();
      for (var z = card(x.id), was = of(x), i_ = 0; !why && i_ < 7 && z && wants(z) && of(z) === was; i_++) { await new Promise(function (y) { setTimeout(y, 700); }); await look(); z = card(x.id); }      // the server may need a moment before it says "checking"
      delete busy[x.id]; paint(); soon(1000);
    }
    // a new code means: the same form, filled in and submitted once more. The code before it stops working, and without one the company has nothing
    async function newCode(b, x) {
      var words = b.textContent; b.disabled = true; b.textContent = 'Starting'; var a = null; try { a = await o.calls.again(x.id); } catch (e) {}
      if (a && a.ok) { delete codes[x.id]; holdCode(x.id, null); if (asking) await asking; await look(); return; }
      b.disabled = false; b.textContent = words; look(); o.say(a && a.reason === 'closed' ? 'That is not possible any more. This page shows how it stands.' : 'That did not work. Try again in a minute.');
    }

    // ================================================================ the company's page, live, for a step only the person can do
    async function live(b, x) {
      var words = b.textContent; b.disabled = true; b.textContent = 'Opening'; try { var a = await o.calls.live(x.id), at = new URL(a.url || '', root.location.href); if (!a.ok || at.origin !== o.calls.origin) throw new Error('closed'); var bar_ = el('div', 'ap-live__bar'); iframe = el('iframe'); iframe.wrap = add(el('div', 'ap-live'), add(bar_, el('b', '', x.company || 'The company\u2019s page'), button('jf-second', 'Close', closeLive)), iframe); iframe.title = 'The company\u2019s page'; iframe.setAttribute('allow', ''); iframe.src = at.href; document.body.append(iframe.wrap); html.setAttribute('data-live', ''); iframe.focus(); }
      catch (e) { o.say(lost(e) ? 'No connection. Try again.' : 'The company\u2019s page is not open any more.', null, true); look(); } b.disabled = false; b.textContent = words;
    }
    function closeLive() { if (!iframe) return; iframe.wrap.remove(); iframe = null; html.removeAttribute('data-live'); look(); soon(2500); var b = o.view.querySelector('[data-key=live]'); if (b) b.focus({ preventScroll: true }); }
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeLive(); });
    root.addEventListener('message', function (e) { if (!iframe || e.origin !== o.calls.origin || e.source !== iframe.contentWindow || !e.data || e.data.atshack !== 'live' || !e.data.closed) return; closeLive(); });

    // seconds and taps while one application is open, so we can see what still takes the person time. No question and no answer goes along
    function counting() { var x = view === 'apply' && card(now); return !!x && (state(x) === 'check' || !!todo(x).length) && !document.hidden && Date.now() - seenAt < 60000; }
    function stepOf(x) { var t = todo(x)[0]; return t ? t.q ? 'ask' : 'agree' : wants(x) ? 'code' : 'check'; }
    function touch(taps) { seenAt = Date.now(); if (taps && counting()) spent.taps += taps; }
    function report(input) { var s = spent; quiet = 0; if (!s.of || !(s.seconds || s.taps || input)) return; spent = { seconds: 0, taps: 0 }; o.calls.effort(s.of, { seconds: s.seconds, taps: s.taps, step: s.step || 'check', input: input || undefined }).catch(function () {}); }
    setInterval(function () { letters(); if (jobs.some(wants)) { line(); kept_.forEach(drawRows); if (o.tick) o.tick(); } if (counting()) { var st = stepOf(card(now)); if (spent.of && (spent.of !== now || spent.step !== st)) report(); spent.of = now; spent.step = st; spent.seconds++; } if (++quiet >= 15) report(); }, 1000);

    // ================================================================ My answers: assets/answers-page.js draws them, what they are stays here
    var answers = root.ATSAnswersPage.make({ o: o, written: S, bar: bar, choice: choice, facts: facts, about: about, forSetup: forSetup, readMe: readMe, paint: paint, leave: leave, look: look, lookFirst: lookFirst, gently: gently, each: eachOne, signedOut: NO.link, CONTACT: CONTACT, STATES: STATES, PRIVATE: PRIVATE,
      now: { get me() { return me; }, set me(v) { me = v; }, get kept() { return kept; }, set kept(v) { kept = v; }, get form() { return form; }, set form(v) { form = v; }, get meState() { return meState; }, set meState(v) { meState = v; }, get jobs() { return jobs; }, set jobs(v) { jobs = v; }, set shown(v) { shown = v; },
        get meAsk() { return meAsk; }, get allow() { return allow; }, get view() { return view; }, get yesWords() { return yesWords; }, get choices() { return choices; }, get still() { return still; }, set still(v) { still = v; } } });

    // ================================================================ for the list and My jobs
    // only: the server takes just this one job for now (GET status), so the button stands on no other
    function place(url) { var m = /^https:\/\/(?:job-boards|boards)\.greenhouse\.io\/([\w-]+)\/jobs\/(\d+)\/?(?:[?#]|$)/.exec(String(url)); return m ? m[1] + '/' + m[2] : ''; }
    function takes(url) { return greenhouse(url) && (!o.only || place(url) === place(o.only)) && (!sites || sites.indexOf('greenhouse') >= 0); }
    // For Autopilot (assets/autopilot-page.js): the same resume and profile an application gets here, and the same one-time setup
    // easy: our server starts on what the resume itself says (name, email, phone, city), and asks when a form wants more (01-01)
    async function guess(resume) { var g = resume ? about(String(await o.text(resume) || '')) : null; return g && !CONTACT.some(function (k) { return k[3] && !g[k[0]]; }) ? g : null; }
    // a resume deleted in the dashboard may be the one Autopilot works with: our server lets go of its copy, pauses and asks for another one
    function letGoOf() { var ids = root.ATSResumesGone || []; root.ATSResumesGone = []; if (o.calls.auto) ids.forEach(function (id) { o.calls.auto.resumeGone(id).then(function (a) { if (a && a.used) o.say('Autopilot worked with that resume, so it is paused. Choose another one for it.', [['Open Autopilot', function () { go('#autopilot'); }]]); }, function () {}); }); }
    document.addEventListener('atshack:resumes-gone', letGoOf); letGoOf();
    async function kit(resume, easy) { await readMe(); if (!easy && !(me && me.approved)) throw new Error('setup'); var got = await Promise.all([o.file(resume), o.text(resume)]), text = String(got[1] || ''); if (!got[0] || text.trim().length < 50) throw new Error('resume'); var p = Object.assign({ country: 'US' }, about(text), me && me.profile); if (CONTACT.some(function (k) { return k[3] && !p[k[0]]; })) throw new Error('setup'); return { from: resume, profile: p, resume: got[0], resumeText: text, tz: root.Intl.DateTimeFormat().resolvedOptions().timeZone || '' }; }      // tz: so the day turns at midnight where the person is
    function setUp(resume, next) { return me && me.approved ? go('#answers') : o.setup(forSetup(resume, { next: next })); }
    // Where one application really stands, in one place, for anything that shows it (the Apply button, a card, a picture of the steps). It says what our server said last: no clock in here,
    // no guess. progress(id) or progress(0, feed number) -> null when there is no application, or
    //   { id, feed, step, done, of, order, names, words, ask, stale }      names: the words of the four steps, in that order
    //   step   line (waits for its turn, or is being handed over), later (kept for the next day), opening, answers, resume, sending, needs-you, confirmed, stopped, failed, unknown
    //   done   how many of the four real steps in `order` are behind it. The order is the one our server really takes for this job. -1 when it is not going on
    //   words  one short line for the person; ask: how many answers are open; stale: our server did not answer the last time, this is what we knew before
    // known() -> 'yes', 'lost' (our server did not answer yet) or '' (still asking): before 'yes' nobody can say that there is no application
    // Every change is told once: document 'atshack:apply', detail = all of them. confirmed only when the company's page confirmed it
    var toldSteps = '';
    function progress(id, feed) {
      var x = card(id) || mines[id] || !id && feed && jobs.concat(locals()).filter(function (z) { return +(z.feed || z.job && z.job.feed) === +feed; })[0]; if (!x || busy[x.id] === 'out') return null;
      var real = card(x.id), s = real ? state(x) : '', step, words, ask = real ? todo(x).length : 0, first = !!x.consent, order = first ? ['opening', 'resume', 'answers', 'sending'] : ['opening', 'answers', 'resume', 'sending'];      // with the box ticked the resume goes in first; without it, only after they pressed Send
      if (!real) { if (x.why) { step = 'failed'; words = x.why; } else if (x.unsure) { step = 'unknown'; words = waitsFor(x); } else if (x.need.length) { step = 'needs-you'; ask = x.need.length; words = 'Answer ' + n(ask, 'question'); } else { step = 'line'; words = x.tailoring ? 'Tailoring your resume' : 'Handing it over'; } }
      else if (s === 'sent') { step = x.practice ? 'stopped' : 'confirmed'; words = x.practice ? 'Test, nothing was sent' : 'Sent'; }
      else if (s === 'not confirmed') { step = 'unknown'; words = 'We could not confirm it. Check your email.'; }
      else if (stopped(x)) { step = 'stopped'; words = 'Stopped. ' + stopWords(x); }
      else if (later(x)) { step = 'later'; words = 'Kept for ' + dayOf(x.from); }
      else if (s === 'sending' && x.state === 'check') { step = 'line'; words = 'Handing it over'; }      // Send was pressed, our server has not said yes yet
      else if (inLine(x) || s === 'queued') { step = 'line'; words = waitsFor(x) || 'Starting'; }
      else if (letterOf(x) === 'wait') { step = 'letter'; order = ['opening', 'answers', 'letter', 'sending']; words = STEP_OF.letter; }
      else if (s === 'working') { step = { fill: first ? 'resume' : 'answers', attach: first ? 'answers' : 'resume' }[x.step] || 'opening'; words = STEP_OF[step]; }
      else if (s === 'sending') { step = x.step === 'attach' || x.step === 'fill' ? first ? 'answers' : 'resume' : x.step === 'open' ? 'opening' : 'sending'; words = STEP_OF[step]; }
      else if (s === 'checking') { step = 'sending'; words = 'Checking the code'; }
      else if (wants(x)) { step = 'needs-you'; words = 'Type the code they emailed you'; }
      else if (s === 'check') { step = 'needs-you'; words = ask ? 'Answer ' + n(ask, 'question') : letterOf(x) === 'ask' ? 'Your cover letter is not ready yet' : 'Look it over and send it'; }
      else if (s === 'failed') { step = 'failed'; words = x.why || 'It did not go through.'; }
      else { step = 'needs-you'; words = x.why || 'It needs you'; }
      return { id: x.id, feed: +(x.feed || x.job && x.job.feed) || 0, step: step, done: step === 'line' || step === 'later' ? 0 : step === 'confirmed' ? 4 : order.indexOf(step), of: 4, order: order, names: order.map(function (k) { return STEP_OF[k]; }), words: words, ask: ask, stale: !!trouble };
    }
    function tellSteps() { var all = jobs.concat(locals()).map(function (x) { return progress(x.id); }).filter(Boolean), s = JSON.stringify(all); if (s === toldSteps) return; toldSteps = s; document.dispatchEvent(new CustomEvent('atshack:apply', { detail: all })); }
    function stand(id) { if (!id) return null; if (mines[id] && !card(id)) { var q = wordOf(mines[id]); return { word: q[0], kind: q[1], id: id }; } var x = card(id); if (!x || busy[x.id] === 'out') return null; var w = word(x); return { word: w[0], kind: w[1], id: id }; }
    root.addEventListener('hashchange', function () { closeLive(); route(); }); root.addEventListener('online', look); root.addEventListener('pagehide', report); document.addEventListener('visibilitychange', function () { if (!document.hidden) look(); else { report(); if (!timer) soon(); } });
    new MutationObserver(function () { line(); }).observe(html, { attributes: true, attributeFilter: ['data-view', 'data-tab'] }); root.addEventListener('hashchange', function () { line(); });
    look().then(route); if (/^#(apply\/|answers$)/.test(root.location.hash)) route();
    return { each: eachOne, tailors: !!o.tailor, decides: !!o.decide, edited: edited, card: card, calls: o.calls, reread: readMe, paper: o.paper, look: look, press: press, stand: stand, progress: progress, known: function () { return loaded ? 'yes' : trouble ? 'lost' : ''; }, open: open, takes: takes, answers: function () { go('#answers'); }, kit: kit, guess: guess, setUp: setUp, field: field, rows: rows, cards: cards, stopAll: stopAll, today: today, spent: function () { return day && day.used >= day.limit ? full() : ''; }, agree: agreeBox, allowed: function () { return allow ? (allow.all ? 2 : 1) + allow.version : 0; }, more: function (id) { return n(nextUp(id).length, 'more application needs', 'more applications need') + ' you'; },
      // My jobs keeps these out of its own rows, and Jobs for you out of its list: they are in the part on top until they are over
      isOpen: function (id) { return openOnes().some(function (x) { return x.id === id; }); }, feeds: function () { return openOnes().filter(function (x) { return !/^(bad|wait)$/.test(wordOf(x)[1]); }).map(function (x) { return +(x.feed || x.job && x.job.feed) || 0; }).filter(Boolean).slice(0, 60); } };
  }
  root.ATSApply = { mount: mount, samePerson: samePerson };
})(window);
