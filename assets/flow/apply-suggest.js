/* assets/flow/apply-suggest.js (01-01): a written question of a company's form opens with an answer. First their own answer to the same question, else one written from their resume and what they
 * wrote before (h.ask: our writer, server/suggest). Only for who has it (h.on). It is made while the form is filled in, and it waits here: nothing is put into the application before they look at it and go on.
 *   S = ATSSuggest.make(h)
 *   S.is(q)                  a question that wants a few written sentences. Never pay, permits, private things, agreements, facts or a choice
 *   S.warm(x)                starts the answers of the job that is open. Never for one that only waits: each costs money
 *   S.box(f, q, x, put, old, skipped) draws it at a text box. old(): what the page does today; it takes over whenever there is nothing of ours. skipped(): they left this one out
 *   S.skip(q, x)             they left it out: nothing of ours comes any more. S.anew(x): the form is filled in again from the start
 *   S.unread(q, x, value)    true while an answer of ours was not on the screen for two seconds, nor touched. S.show(q, x): the page brought it there now
 *   S.said(x, what), S.sent(x)    an answer, and the press that sends it: only then, and only with the tick on, it is kept
 *   S.keep(x, what), S.drop(ask), S.list(), S.move()    what they wrote or said yes to, kept in me.facts.written (locked with their other answers). Never given to a form by our server on its own
 * h: { on(), who, ask(x) -> Promise of { texts, tap, why }, me(), save(me) -> Promise, kept(), forget(ask), ready() -> Promise, other(q), resume(x), form(x), big } */
(function (root) {
  'use strict';
  // the same words as server/suggest/suggest_answer.mjs (tests/suggest-page.test.mjs holds the two together)
  var WRITTEN = /\b(?:describe|explain|tell (?:us|me)|share|walk (?:us|me)|why|what (?:makes|interests|attracts|draws|motivates|excites|do you (?:like|enjoy|know|think|bring|hope)|does|is your (?:experience|greatest|biggest|approach|favou?rite)|are your|experience|skills|would you (?:do|bring)|sets|appeals)|how (?:do|did|would|have|has|will|does) (?:you|your)|an? (?:time|example|situation)|examples?|in your own words|about yourself|anything else|strengths?|summar\w*|experience (?:with|in|using)|what (?:[\w&+#-]+ ){1,4}(?:experience|skills|background) (?:do|did|have) you)\b/i;
  var YESNO = /^(?:do|does|did|are|is|have|has|can|could|will|would|were|was) (?:you|your|this)\b/i, MORE = /\b(?:describe|explain|tell|share|how|why|example|if (?:so|yes)|please)\b/i;
  var PRIVATE = [
    /\b(?:sponsor\w*|visas?|work permits?|permits?|citizen\w*|green card|immigration|authori[sz]ed to work|authori[sz]ation to work|work authori[sz]ation|legally (?:able|allowed|authori[sz]ed|eligible|entitled)|eligib\w* to work|right to work|u\.?s\.? person)\b/i,
    /\b(?:salary|salaries|compensation|wages?|hourly rate|pay (?:rate|range|expect\w*|requirement\w*)|(?:desired|expected|current|minimum|rate of|your) pay|how much (?:do|did|would|are|were) you (?:\w+ )?(?:earn\w*|make|making|paid|like to (?:earn|make)))\b/i,
    /\b(?:how old|your age|date of birth|birth ?date|(?:16|18|19|21|sixteen|eighteen|twenty-one) (?:years|or older|or over)|(?:over|under|at least) (?:the age|16|18|19|21))\b/i,
    /\b(?:convict\w*|felon\w*|misdemeanou?rs?|criminal\w*|crimes?|arrest\w*|background check|driving record|police|probation|lawsuits?|bankrupt\w*|credit (?:history|check|score))\b/i,
    /\b(?:disab\w*|accommodations?|pregnan\w*|illness\w*|injur\w*|medical (?:condition|history|leave|restriction)\w*|your (?:\w+ )?health|health (?:condition|problem|issue|status)s?|drug (?:test|screen|use)\w*|drugs|vaccin\w*|immuni[sz]\w*|physical(?:ly)? (?:limit|able|condition|restrict|requirement)\w*|lift (?:up to )?\d+)\b/i,
    /\b(?:veterans?|military (?:status|service)|gender|race|ethnic\w*|religio\w*|sexual\w*|orientation|pronouns?|marital|married|spouse|do you have (?:any )?(?:children|kids)|hispanic|latin[oax]|nationality|national origin)\b/i,
    /\b(?:why (?:did|are|do) you (?:\w+ )?(?:leave|leaving|left|quit)|reasons? for leaving|want to leave|terminated|been fired|laid off|dismissed|asked to resign|gaps? in (?:your )?(?:employment|work|resume))\b/i,
    /\b(?:social security|e-?mail|phone|full name|your name|(?:home|street|mailing|your) address|linkedin|website|portfolio|github (?:link|profile|url)|url|links? to|references?|referr\w*|(?:hear|heard|find out|learn) about (?:us|this|the)|relatives?|know anyone|related to)\b/i,
    /\b(?:commut\w*|relocat\w*|how far|live (?:near|from|within)|reliable transport\w*|availab\w*|start date|when can you|notice period|which (?:days|shifts|hours)|what (?:days|shifts|hours)|how long (?:do|would|will) you (?:\w+ )?(?:plan|stay|intend|expect)|see yourself|(?:career|long[- ]term|five[- ]year|5[- ]year) (?:goals?|plans?))\b/i
  ], AGREE = /\b(?:i (?:agree|certify|acknowledge|consent|understand|confirm|attest|authori[sz]e)|do you (?:agree|consent|acknowledge|certify)|signature|sign (?:here|below)|initials?|terms (?:and|&) conditions|privacy (?:policy|notice))\b/i;
  var EXTRA = /\b(?:anything else|additional (?:information|comments?|notes?)|cover letter)\b/i, WHY = /\bwhy\b|interest|attract|appeal|motivat|excite/i, THEIRS = /\b(?:us|our|this (?:role|job|company|position|team))\b/i;
  var OURS = 'Written from your resume. Change what is not right.', AGAIN = 'Your answer from last time. Change what is not right.', MOST = 30, ROOM = 12000;
  function flat(t) { return String(t == null ? '' : t).replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim(); }
  function key(ask) { return flat(ask).toLowerCase().replace(/[^a-z0-9+#' ]+/g, ' ').replace(/\b(?:please|briefly|kindly)\b/g, ' ').replace(/\s+/g, ' ').trim(); }
  function asksWords(ask) { var t = flat(ask); return t.length >= 8 && t.length <= 2000 && WRITTEN.test(t) && !(YESNO.test(t) && !MORE.test(t)) && !/^how (?:many|much|long)\b/i.test(t) && !EXTRA.test(t) && !AGREE.test(t) && !PRIVATE.some(function (p) { return p.test(t); }); }
  function wordy(t) { return typeof t === 'string' && flat(t).length >= 25 && flat(t).split(' ').length >= 5; }
  function lasting(ask) { return !WHY.test(ask) && !THEIRS.test(flat(ask).replace(/\b(?:tell|give|walk|share with) us\b/gi, ' ')); }      // as true at the next company. Why they want a job is not
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function button(cls, words, f) { var b = el('button', cls, words); b.type = 'button'; b.addEventListener('click', f); return b; }

  function make(h) {
    var C = {}, LOOK = 2000, STORE = 'atshack:suggest:', MINE = STORE + (h.who || '') + ':', box_ = null; try { box_ = root.sessionStorage || null; } catch (e) {}
    try { Object.keys(box_ || {}).forEach(function (k) { if (k.indexOf(STORE) === 0 && k.indexOf(MINE) !== 0) box_.removeItem(k); }); } catch (e) {}      // somebody else was here in this tab. The sign-out takes them all (assets/account-menu.js)
    // on the screen, and long enough to read: two seconds in a row in a tab they look at
    var seen = typeof IntersectionObserver === 'function' ? new IntersectionObserver(function (l) { l.forEach(function (e) { var f = e.target; clearTimeout(f.sugLook); if (e.isIntersecting && f.ofSuggest) looks(f); }); }, { threshold: .6 }) : null;
    function looks(f) { f.sugLook = setTimeout(function () { var D = f.ofSuggest; if (!D || !f.isConnected) return; if (root.document.hidden) return looks(f); D.read = true; hold(D); }, LOOK); }
    function is(q) { return h.on() && !(q.options || []).length && q.kind !== 'yesno' && q.kind !== 'many' && q.input !== 'number' && !q.type && !q.refused && asksWords(q.ask) && !h.other(q); }

    // ---- what they wrote before
    function held() { var w = h.me() && h.me().facts && h.me().facts.written; return w && Array.isArray(w.list) ? w.list.filter(function (e) { return e && e.ask && typeof e.text === 'string'; }) : []; }
    function write(list) {
      list = list.slice(-MOST); while (list.length > 1 && JSON.stringify(list).length > ROOM) list.shift();
      var me = Object.assign({ profile: {}, yes: null }, h.me()); me.facts = Object.assign({}, me.facts, { written: { list: list } }); return h.save(me);
    }
    function put_(list, ask, text, co) { var k = key(ask); return list.filter(function (e) { return key(e.ask) !== k; }).concat([{ ask: flat(ask).slice(0, 300), text: String(text).trim().slice(0, 1500), at: Date.now(), co: String(co || '').slice(0, 80) }]); }
    function keep(x, what) { if (!wordy(what.answer) || !lasting(what.ask)) return Promise.resolve(); var w = held(), had = w.filter(function (e) { return key(e.ask) === key(what.ask); })[0]; if (had && had.text === String(what.answer).trim()) return Promise.resolve(); return write(put_(w, what.ask, what.answer, x.company)); }
    function said(x, what) { var D = of(x, what); D.keep = what.remember && !what.skip && typeof what.answer === 'string' && what.answer.trim() ? { ask: what.ask, answer: what.answer } : null; hold(D); }
    async function sent(x) { var k = MINE + x.id + ':', all = Object.keys(C).filter(function (z) { return z.indexOf(k) === 0 && C[z].keep; }); for (var i = 0; i < all.length; i++) { var D = C[all[i]]; await keep(x, D.keep); D.keep = null; hold(D); } }
    function drop(ask) { var w = held(), k = key(ask), left = w.filter(function (e) { return key(e.ask) !== k; }); clear(k); return left.length === w.length ? Promise.resolve() : write(left); }
    /** Written answers they let our server remember come over here, because from there they would go into the next form unseen. One that stays there (a reason for one company) is theirs and is not touched.
     *  What they sent without the tick is not copied from anywhere. */
    async function move() {
      if (!h.on()) return; var w = held(), list = w, gone = [];
      h.kept().forEach(function (k) { if (!wordy(k.answer) || (k.options || []).length || !asksWords(k.ask) || h.other(k) || !lasting(k.ask)) return; gone.push(k.ask); if (!list.some(function (e) { return key(e.ask) === key(k.ask); })) list = put_(list, k.ask, k.answer, ''); });      // the same question stands here already: this one is the newer
      if (list !== w) await write(list); for (var i = 0; i < gone.length; i++) await h.forget(gone[i]);      // only after it is safe here
    }
    /** let go of what waits in this tab: all of it, or what came from one answer that is deleted now */
    function clear(k) { Object.keys(C).forEach(function (z) { if (!k || z.slice(-k.length - 1) === ':' + k && !C[z].put) delete C[z]; }); try { Object.keys(box_ || {}).forEach(function (z) { if (z.indexOf(MINE) === 0 && (!k || z.slice(-k.length - 1) === ':' + k && !C[z])) box_.removeItem(z); }); } catch (e) {} }
    function named(t, co) { co = flat(co).toLowerCase(); return co.length > 2 && flat(t).toLowerCase().indexOf(co) >= 0; }
    function before(q) { if (!lasting(q.ask)) return null; var e = held().filter(function (z) { return key(z.ask) === key(q.ask); })[0]; return e && !named(e.text, e.co) && !(q.max && e.text.length > q.max) ? e : null; }

    // ---- the answer of one question
    function fit(t, q) { t = String(t || '').trim(); return q.max && t.length > q.max ? (t.slice(0, q.max + 1).match(/^[\s\S]*[.!?](?=\s|$)/) || [''])[0].trim().slice(0, q.max) : t; }      // a whole sentence, or not at all
    function of(x, q) {
      var k = MINE + x.id + ':' + key(q.ask), was = null; if (C[k]) return C[k]; try { was = JSON.parse(box_ && box_.getItem(k) || 'null'); } catch (e) {}
      return C[k] = Object.assign({ texts: [], at: 0, taps: [], tap: null, label: OURS, read: false, put: false, own: false, got: false, why: '', keep: null }, was, { id: k, going: null, shown: 0, stop: null });
    }
    // in this tab only: a reload shows what was written already and does not pay again
    function hold(D) { try { if (!box_) return; var all = Object.keys(box_).filter(function (k) { return k.indexOf(STORE) === 0; }); if (all.length > 60) all.slice(0, 20).forEach(function (k) { box_.removeItem(k); }); box_.setItem(D.id, JSON.stringify({ texts: D.texts, at: D.at, taps: D.taps, tap: D.tap, label: D.label, read: D.read, put: D.put, own: D.own, got: D.got, why: D.why, keep: D.keep })); } catch (e) {} }
    function get(x, q, again) {
      var D = of(x, q); if (D.going && !again) return D.going; if (D.got && !again) return D.going = Promise.resolve(D);
      return D.going = Promise.resolve(h.ready()).catch(function () {}).then(function () {
        var e = !again && before(q); if (e) { D.texts = [e.text]; D.label = AGAIN; D.got = true; hold(D); return D; }
        return Promise.race([h.ask({ ask: q.ask, form: h.form ? h.form(x) : '', job: x.id, resume: h.resume(x), max: q.max || 0, required: q.optional !== true, taps: D.taps, earlier: held().slice(-12).map(function (z) { return { ask: z.ask, text: z.text }; }) }), new Promise(function (ok) { setTimeout(function () { ok(null); }, root.ATS_SUGGEST_WAIT || 45000); })]).then(function (r) {
          D.label = OURS; D.why = r && r.why || ''; D.tap = r && r.tap && (r.tap.choices || []).length > 1 ? r.tap : null; D.texts = (r && r.texts || []).map(function (t) { return fit(t, q); }).filter(function (t, i, l) { return t && l.indexOf(t) === i; }); if (r) { D.got = true; hold(D); } return D;
        });
      }).catch(function () { return D; });
    }
    function warm(x) { if (h.on()) (x.asks || []).forEach(function (q) { if (is(q) && !of(x, q).own) get(x, q); }); }

    function skip(q, x) { var D = of(x, q); D.own = true; D.put = false; D.keep = null; hold(D); if (D.stop) D.stop(); }
    function anew(x) { (x.asks || []).forEach(function (q) { if (!is(q)) return; var D = of(x, q); D.own = D.put = D.read = false; D.shown = 0; hold(D); }); }
    function box(f, q, x, put, old, skipped) {
      var D = of(x, q); if (f.value.trim() && D.texts.indexOf(f.value) < 0) return;      // theirs
      var tag = el('p', 'ap-draft', 'Writing an answer from your resume'), other = button('jf-plain ap-other', 'Show me another', function () { D.at = (D.at + 1) % D.texts.length; fill(); }), taps = null; tag.setAttribute('role', 'status'); tag.id = (f.dataset.key || 'ap') + 'from'; other.hidden = true; f.before(tag); f.after(other); D.stop = clean;
      if (D.put && !f.value.trim() && !D.own) { D.put = D.read = false; D.shown = 0; }      // a new, empty box: what stood in the old one was not seen here
      function clean() { tag.remove(); other.remove(); f.classList.remove('is-draft'); f.removeAttribute('aria-describedby'); if (taps) { taps.remove(); taps = null; } f.hidden = false; }
      function mine() { return D.texts.indexOf(f.value) >= 0; }
      function label() { tag.hidden = !mine(); tag.textContent = D.label; other.hidden = !mine() || D.texts.length < 2; f.setAttribute('aria-describedby', tag.id); if (mine()) { f.ofSuggest = D; if (seen) { clearTimeout(f.sugLook); seen.unobserve(f); seen.observe(f); } } }
      function fill() { f.value = D.texts[D.at]; f.classList.add('is-draft'); f.rows = Math.min(9, 2 + Math.ceil(f.value.length / 60)); D.put = true; D.read = false; D.shown = 0; hold(D); put(f.value); label(); }
      function tell(answer, what) { var t = D.tap; D.taps = D.taps.concat([{ ask: t.ask, answer: answer, what: what, skill: t.skill || '' }]).slice(-4); D.tap = null; hold(D); taps.remove(); taps = null; f.hidden = false; tag.hidden = false; tag.textContent = 'Writing it from what you said'; get(x, q, true).then(then_); }
      function asks() {
        var t = D.tap, said = '', words = el('p', 'ap-tap__q', t.ask), more = el('form', 'ap-tap__more'), what = el('input'), go = el('button', 'jf-second', 'Go on'), l = el('label', '', (t.more && t.more.ask || 'On what?') + ' You can leave this empty.'), end = el('div', 'ap-tap__end'); if (taps) taps.remove(); taps = el('div', 'ap-tap'); words.id = tag.id + 'q'; tag.hidden = false; tag.textContent = 'One quick question, then we write it for you'; f.hidden = true;
        more.hidden = true; what.type = 'text'; what.maxLength = t.more && t.more.max || 60; what.placeholder = t.more && t.more.hint || ''; what.autocomplete = 'off'; go.type = 'submit'; l.append(what); more.append(l, go); more.addEventListener('submit', function (e) { e.preventDefault(); e.stopPropagation(); tell(said, what.value.trim()); });
        if (t.skip) end.append(button('jf-plain', 'Skip, just write one', function () { tell(t.skip, ''); })); end.append(button('jf-plain', 'Write my own', function () { D.own = true; hold(D); clean(); f.focus(); }));
        taps.append(words, h.big(t.choices, '', function (w) { said = w; if (!t.more || /^just learning/i.test(w)) return tell(w, ''); more.hidden = false; what.focus(); }, words.id), more, end); tag.after(taps);
      }
      function then_() {
        if (!f.isConnected) return; if (skipped && skipped()) { D.own = true; hold(D); return clean(); } if (mine()) return label(); if (f.value.trim() || D.put || D.own) return clean();      // they were faster, or took ours out
        if (D.tap) return asks(); if (D.texts.length) return document.activeElement === f ? wait_() : fill(); clean(); if (!/^(?:no-ai|private|agreement)$/.test(D.why) && old) old();
      }
      function wait_() { f.addEventListener('blur', function () { setTimeout(then_, 0); }, { once: true }); }      // the cursor is in it: nothing appears under their fingers
      ['pointerdown', 'keydown', 'input'].forEach(function (e) { f.addEventListener(e, function () { if (D.put && !D.read) { D.read = true; hold(D); } }); });      // touched: they have it in hand
      f.addEventListener('input', function () { if (D.put && !f.value.trim() && !D.own) { D.own = true; hold(D); } if (taps) return; if (D.texts.length && D.put) label(); });
      if (D.put && mine()) { f.classList.add('is-draft'); return label(); } if (D.own) return clean(); get(x, q).then(then_);
    }
    function unread(q, x, value) { var D = C[MINE + x.id + ':' + key(q.ask)]; if (!D || !D.put || D.read || D.texts.indexOf(value) < 0) return false; return !(D.shown && Date.now() - D.shown >= LOOK); }
    function show(q, x) { var D = of(x, q); D.shown = D.shown || Date.now(); }
    return { is: is, warm: warm, box: box, skip: skip, anew: anew, clear: clear, unread: unread, show: show, said: said, sent: sent, keep: keep, drop: drop, change: function (ask, text) { var w = held(), k = key(ask), list = w.map(function (e) { return key(e.ask) === k ? Object.assign({}, e, { text: String(text).trim().slice(0, 1500), at: Date.now() }) : e; }); return write(list); }, list: held, move: move };
  }
  root.ATSSuggest = { make: make, asksWords: asksWords, lasting: lasting, key: key };
})(typeof window === 'undefined' ? globalThis : window);
