/* assets/app-panel.js (12-30): the side panel for one application, opened from a card on the Applications board. Full screen on a phone. Needs assets/glide.css and assets/app-panel.css.
 *
 *   ATSAppPanel.open(application, calls)    ATSAppPanel.close()    ATSAppPanel.update(application) when the board has newer facts about the open one
 *   document 'atspanel:change' -> detail { id, what, application }      what: moved, answer, code, send, stop, start, out, news
 *
 * application = the card our apply server gives (GET jobs), as it is, and with it
 *   job: the row of My jobs ({ stage, reason, interview_at, follow_up, applied, created_at, notes, url }), may be left out
 *   refused: the reason our server gave when it did not take the job (daily, closed, duplicate ...), next: the day after the limit      closed: true when the posting is gone
 * calls = what ATSApplyCalls.make(...) gives, and with it, each may be left out (its button is then not there)
 *   save(id, changes) -> Promise, the save of My jobs           restart(application, { tomorrow }) -> Promise, hands the job over once more
 *   question(slot, application, { answered(card), say(words) }) -> { update(application), close() } or nothing: the question screen, in place of the simple one here
 *   paper(node, { pdf, label }) shows a resume inside the panel (ATSPaper.pages)
 *   host: a node of the page (the dashboard: #jobPanel). Then the panel stands in it: the page shows it, keeps its address and its focus, and closes it with close()
 *   told(what, changes): the page keeps an answer of the person itself, closes the panel, moves the card and offers Undo. what: wait, interview, offer, no, up
 *   byHand: without Pro, so nothing here promises a reminder
 *   words: { sent, news, used }, top(node, state), end(node, state): what the page adds over and under the parts here      kept: { rows } the answers that stand in the notes of the job      again: true when a closed one can go back
 * A card says who it is with data-app="<id>": the focus goes back there, also when the board has drawn its cards again.
 * The panel says only what our server said. "Nothing was sent" needs fileOut: 0 from the server. What is not confirmed is never sent again from here.
 * The states, the calls and most of the words are those of assets/apply.js. Every text goes in as text, never as HTML. */
(function (root) {
  'use strict';
  var doc = root.document, EVERY = 3000, HOLD = 20000;
  var NO = { limit: 'That is all for today. You can apply again tomorrow.', daily: 'That is all for today. You can apply again tomorrow.', 'company-limit': 'You already have two applications at this company in 30 days. That is the most.', duplicate: 'You already applied to this job.', twin: 'You already applied to this job.', closed: 'This job has closed.', busy: 'We already have this one.',
    'server-off': 'We are busy right now. Try again in a few minutes.', 'line-full': 'You have as many applications open as we can hold. Finish or stop one, then try again.', site: 'We can\u2019t fill in this company\u2019s form.', fields: 'Something is missing in My answers. Look them over and try again.', resume: 'This resume has no file or text we can use. Choose another one.', approval: 'That took too long. Press Apply again.', changed: 'The company\u2019s form changed. Look at it once more.', questions: 'Something is still open.' };
  var REFUSED = { fields: 'That does not look like the code. Type it as it stands in the email.', late: 'The time for this code is over.', off: 'Sending is stopped right now. Your code was not used. Try again later.', closed: 'The company\u2019s page is closed.' };
  var SIGNED_OUT = 'You were signed out. Sign in again, then try once more.', OFFLINE = 'You are offline. That did not go through. Try again when you are back.';
  var STEPS = [['open', 'Opening their form'], ['fill', 'Filling in your answers'], ['attach', 'Adding your resume'], ['submit', 'Sending it']];      // the words of assets/apply.js
  var NEWS = [['question', 'They replied'], ['interview', 'Interview'], ['offer', 'Offer'], ['no', 'Turned down'], ['wait', 'Nothing yet'], ['up', 'Move it back to Sent']];
  var ASKED = /^(They asked a question|They replied|You answered them) on (.+)$/;

  // ---------------------------------------------------------------- small helpers
  function el(tag, cls, text) { var e = doc.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; }
  function add(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.append(arguments[i]); return p; }
  function n(count, one, more) { return count + ' ' + (count === 1 ? one : more || one + 's'); }
  function safe(v) { try { var u = new URL(v); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch (e) { return ''; } }
  function offline() { return root.navigator.onLine === false; }
  function pad(v) { return ('0' + v).slice(-2); }
  function dayKey(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  // a day alone ("2027-01-06") is that day here, not midnight in London
  function moment(v) { if (v === undefined || v === null || v === '') return null; var m = /^(\d{4})-(\d\d)-(\d\d)(?:T00:00:00(?:\.0+)?(?:\+00:00|Z))?$/.exec(v), d = m ? new Date(+m[1], m[2] - 1, +m[3]) : new Date(v); if (isNaN(d)) return null; d.only = !!m; return d; }
  function clock(d) { return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/\u202f/g, ' '); }
  function when(v, brief) {
    var d = moment(v), t = new Date(), y = new Date(), words; if (!d) return ''; y.setDate(y.getDate() - 1);
    words = d.toDateString() === t.toDateString() ? 'Today' : d.toDateString() === y.toDateString() ? 'Yesterday' : d.toLocaleDateString('en-US', Object.assign(brief ? { month: 'short', day: 'numeric' } : { weekday: 'long', month: 'long', day: 'numeric' }, d.getFullYear() === t.getFullYear() || Math.abs(d - t) < 15e9 ? {} : { year: 'numeric' }));
    return d.only ? words : words + (brief ? ', ' : ' at ') + clock(d);
  }
  function dayOf(ms) { var d = new Date(ms), t = new Date(); t.setDate(t.getDate() + 1); return !(ms > 0) || d.toDateString() === t.toDateString() ? 'tomorrow' : 'on ' + d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }); }
  function inAWeek() { var d = new Date(); d.setDate(d.getDate() + 7); while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1); return dayKey(d); }
  // the two sentences of the company's page that say it, not the whole page around them
  function heard(t) { t = String(t); var at = t.search(/thank(s| you)\b|(your )?(application|submission) (has been|was|is) (received|submitted|sent)/i), two = ((at < 0 ? t : t.slice(at)).match(/[^.!?]+[.!?]*/g) || [t]).slice(0, 2).join('').trim(); return two.length > 220 ? two.slice(0, 220).replace(/\s+\S*$/, '') + '\u2026' : two; }
  function bare(v) { return String(v).replace(/[\s\u2010-\u2015-]/g, ''); }
  function lost(e) { return offline() || !!e && (e.name === 'TypeError' || e.name === 'AbortError'); }
  function rowsOf(list) { return (Array.isArray(list) ? list : []).map(function (r) { return Array.isArray(r) ? r : [r.ask, r.answer]; }).filter(function (r) { return r[0]; }).map(function (r) { return [String(r[0]), Array.isArray(r[1]) ? r[1].join(', ') : r[1] === true ? 'Yes' : String(r[1] || '')]; }); }

  // ---------------------------------------------------------------- how an application stands. a = one application: { x: the facts, draft: what was typed, ... }
  function job(a) { return a.x.job || {}; }
  function co(a) { return a.x.company || job(a).company || 'the company'; }
  function Co(a) { return a.x.company || job(a).company || 'The company'; }
  function mark(x) { return (x.codeNew || 0) + '/' + (x.codeTries || 0); }
  function wants(x) { return x.code === 'emailed' && (x.state === 'confirm with employer' || x.state === 'sending' && !!x.live); }
  function todo(x) { return ['queued', 'working', 'check'].indexOf(x.state) < 0 ? [] : (x.asks || []).map(function (q) { return { q: q }; }).concat((x.agrees || []).map(function (g) { return { a: g }; })); }
  function later(x) { return /^(queued|sending)$/.test(x.state) && x.from > Date.now(); }
  function lined(x) { return !x.live && (x.state === 'queued' || x.state === 'sending') && (x.line > 0 || x.waits === 'company'); }
  function kindOf(a) {
    var x = a.x, j = job(a), s = x.state, told = j.stage === 'interview' ? 'interview' : j.stage === 'offer' ? 'offer' : j.stage === 'closed' ? 'no' : '';
    if (a.taken) return 'taken'; if (a.missing) return 'missing';
    if (!s && x.refused) return x.refused === 'closed' ? 'closed' : 'refused';
    if (s === 'check' && a.sending) return 'run';
    if (todo(x).length) return 'ask';
    if (wants(x)) return a.coding === mark(x) ? 'checking' : 'code';
    if (s === 'checking') return 'checking';
    if (later(x)) return 'later'; if (lined(x)) return 'line';
    if (s === 'sending' && x.live || s === 'confirm with employer' && x.live) return 'live';
    if (s === 'queued' || s === 'working' || s === 'sending') return 'run';
    if (s === 'check') return 'ready';
    if (told) return told;
    if (s === 'sent') return 'sent';
    if (s === 'not confirmed') return j.stage === 'applied' ? 'yours' : 'unsure';
    if (!s && j.stage === 'applied') return 'yours';
    if (x.closed) return 'closed';
    if (s === 'needs you' && x.code === 'stopped') return 'stopped';
    if (s === 'needs you' && x.code === 'nocode') return 'nocode';
    if (s === 'failed') return 'failed';
    return s ? 'hand' : 'none';
  }
  var CHIP = { ask: ['Needs an answer', 'you'], code: ['Code needed', 'you'], live: ['Needs you', 'you'], hand: ['Needs you', 'you'], ready: ['Ready for you', 'you'], checking: ['Checking the code', 'run'], run: ['Applying', 'run'], line: ['In line', 'run'], later: ['For later', 'run'], sent: ['Sent', 'sent'], yours: ['Sent', 'sent'], unsure: ['Not confirmed', 'you'],
    stopped: ['Stopped', 'off'], nocode: ['Not sent', 'bad'], failed: ['Not sent', 'bad'], refused: ['Not started', 'bad'], closed: ['Closed', 'off'], interview: ['Interview', 'good'], offer: ['Offer', 'good'], no: ['Closed', 'off'], taken: ['Taken out', 'off'], missing: ['Not here', 'off'], none: ['Saved', 'off'] };
  function chipOf(a, k) { if (k === 'run' && (a.sending || a.x.state === 'sending')) return ['Sending', 'run']; if (k === 'later' && dayOf(a.x.from) === 'tomorrow') return ['For tomorrow', 'run']; return CHIP[k]; }
  // what reached the company, as far as our server says it
  function reach(x) { var said = String(x.why || ''); if (/not submitted|nothing was sent|may already have/i.test(said)) return said; return [said, x.fileOut === 0 ? 'Nothing was sent.' : x.fileOut > 0 ? 'Your application was not submitted. The company may already have your resume file.' : said ? '' : 'Our server has not said if anything reached the company.'].filter(Boolean).join(' '); }
  function place(x) { return x.waits === 'company' ? 'After your other one at this company' : x.line === 1 ? 'Next in line' : x.line > 1 ? 'Number ' + x.line + ' in line' : ''; }
  function rough(x) { return x.waitTo > 0 ? x.waitFrom > 0 && x.waitFrom < x.waitTo ? 'About ' + x.waitFrom + ' to ' + n(x.waitTo, 'minute') : 'About ' + n(x.waitTo, 'minute') : ''; }
  function minutes(x) { var ms = x.codeTill - Date.now(); return !(x.codeTill > 0) ? '' : ms <= 0 ? 'Time is up. We are checking where it stands.' : ms < 60000 ? 'Less than a minute left' : 'About ' + n(Math.round(ms / 60000), 'minute') + ' left'; }
  function mailOf(x) {      // the way to their own mail. We never read it
    var to = String(x.codeSentTo || ''), at = to.split('@')[1] || '';
    if (/^(outlook|hotmail|live|msn)\./i.test(at)) return ['Open my Outlook', 'https://outlook.live.com/mail/']; if (/^(yahoo|ymail)\./i.test(at)) return ['Open my Yahoo mail', 'https://mail.yahoo.com/']; if (/^(icloud|me|mac)\./i.test(at)) return ['Open my iCloud mail', 'https://www.icloud.com/mail'];
    return ['Find it in Gmail', 'https://mail.google.com/mail/' + (to ? '?authuser=' + encodeURIComponent(to) : '') + '#search/' + encodeURIComponent('from:' + (/@([\w.-]+)$/.exec(x.codeFrom || '') || ['', 'greenhouse-mail.io'])[1] + ' newer_than:1d')];
  }

  // ================================================================ the panel itself
  var all = {}, cur = null, calls = null, box = null, inn = false, head, body, status, line, frame = null, shown = '', timer = 0, ticks = 0, from = null, fromId = '', ours = false, leaving = false, wantPush = false, told = 0, plug = null, under = null, pressed = false, kids = [];

  function build() {
    inn = !!calls.host; box = inn ? calls.host : el('dialog', 'pn'); if (inn) box.classList.add('pn', 'pn--in'); else box.setAttribute('aria-labelledby', 'pnTitle'); head = el('div', 'pn-head'); body = el('div', 'pn__body'); line = el('p', 'pn__off'); line.hidden = true; line.setAttribute('role', 'status');
    status = el('p', 'pn__say'); status.setAttribute('role', 'status'); status.setAttribute('aria-atomic', 'true');
    var shut = el('button', 'pn__close' + (inn ? ' view__back' : '')); shut.type = 'button'; shut.setAttribute('aria-label', 'Close'); shut.dataset.key = 'close'; shut.addEventListener('click', close);
    shut.insertAdjacentHTML('afterbegin', '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" aria-hidden="true"><path d="M4 4l16 16M20 4L4 20"/></svg>');
    kids = [add(el('div', 'pn__bar'), head, shut), line, body, status]; box.replaceChildren.apply(box, kids); setInterval(tick, 1000); if (inn) return; doc.body.append(box);
    box.addEventListener('cancel', function (e) { if (e.target !== box) return; e.preventDefault(); if (frame) closeLive(); else close(); });
    box.addEventListener('close', function (e) { if (e.target === box && cur && !box.open) close(); });      // the browser closed it by itself. The event comes late: by then it may be open again
    function outside(e) { var r = box.getBoundingClientRect(); return e.target === box && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom); }
    box.addEventListener('pointerdown', function (e) { pressed = outside(e); }); box.addEventListener('click', function (e) { if (pressed && outside(e)) close(); pressed = false; });
    root.addEventListener('popstate', function (e) {
      if (leaving) { leaving = false; if (wantPush) { wantPush = false; if (cur) push(); } return; }
      if (cur && !inn && !(e.state && e.state.atsPanel)) { ours = false; hide(); }      // one that stands in the page goes with the address, not with this: after an old #job/ link this came late and left it empty
    });
    root.addEventListener('online', function () { offLine(); look(); }); root.addEventListener('offline', offLine);
    doc.addEventListener('visibilitychange', function () { if (cur && !doc.hidden) look(); });
    root.addEventListener('message', function (e) { if (frame && e.origin === frame.origin && e.source === frame.contentWindow && e.data && e.data.atshack === 'live' && e.data.closed) closeLive(); });
  }
  function push() { var s = root.history.state; if (s && s.atsPanel) ours = true; else { root.history.pushState(Object.assign({}, s, { atsPanel: 1 }), ''); ours = true; } }

  function open(application, with_) {
    if (!application || !application.id) return; calls = with_ || calls || {}; if (!box) build(); else if (inn && !head.isConnected) box.replaceChildren.apply(box, kids);      // the page had its own words in there, like “This job is not in your list”
   
    var id = String(application.id), a = all[id] = all[id] || { id: id, draft: {}, busy: '' }, first = !cur;
    if (cur === a) return update(application); a.askDay = false;
    if (first) { from = doc.activeElement; fromId = id; } else { fromId = id; from = null; unplug(); closeLive(true); }
    a.x = Object.assign({}, application); a.at = Date.now(); a.taken = a.missing = ''; a.note = ''; a.askDay = false; a.news = null; a.sure = false; a.trouble = ''; cur = a; shown = ''; status.textContent = ''; body.scrollTop = 0;
    if (first && !inn) { lock(); if (leaving) wantPush = true; else push(); box.showModal(); }
    if (inn && job(a).stage === 'interview' && !job(a).interview_at) a.askDay = true;      // there is no day yet: it asks at once
    paint(true); if (root.innerWidth < 640 || first) focusTitle(); look();
  }
  function update(application) { var a = application && all[String(application.id)]; if (!a || a !== cur) return; told = Date.now(); take(a, application, application.job); paint(); }
  function close() { if (!cur) return; if (inn) return calls.close(); hide(); if (wantPush) wantPush = false; else if (ours) { ours = false; leaving = true; root.history.back(); } }
  function hide() {
    clearTimeout(timer); closeLive(true); unplug(); cur = null; if (inn) { head.replaceChildren(); body.replaceChildren(); from = null; return; } if (box.open) box.close(); unlock();
    var back = from && from.isConnected && from !== doc.body ? from : doc.querySelector('[data-app="' + root.CSS.escape(fromId) + '"]');
    if (!back && (back = doc.querySelector('main h1, h1'))) back.tabIndex = -1;
    if (back) back.focus({ preventScroll: true }); from = null;
  }
  // the page behind keeps its place and its width
  function lock() { var h = doc.documentElement, w = root.innerWidth - h.clientWidth; under = [h.style.overflow, doc.body.style.paddingRight]; if (w > 0) doc.body.style.paddingRight = (parseFloat(root.getComputedStyle(doc.body).paddingRight) || 0) + w + 'px'; h.style.overflow = 'hidden'; if (h.clientWidth < root.innerWidth) doc.body.style.paddingRight = under[1]; }      // a page that always keeps room for its scroll bar needs nothing
  function unlock() { if (!under) return; doc.documentElement.style.overflow = under[0]; doc.body.style.paddingRight = under[1]; under = null; }
  function focusTitle() { var t = box.querySelector('#pnTitle'); if (t) t.focus({ preventScroll: true }); }
  function say(words) { if (!cur) return; status.textContent = ''; root.requestAnimationFrame(function () { status.textContent = words; }); clearTimeout(say.t); say.t = setTimeout(function () { status.textContent = ''; }, 9000); }
  function changed(a, what) { doc.dispatchEvent(new CustomEvent('atspanel:change', { detail: { id: a.id, what: what, application: a.x } })); }
  function offLine() { if (!cur) return; var t = clock(new Date(cur.at)), w = offline() ? 'You are offline. This is how it stood at ' + t + '. It goes on when you are back.' : cur.trouble ? cur.trouble + ' This is how it stood at ' + t + '.' : ''; if (line.textContent !== w) line.textContent = w; line.hidden = !w; }

  // ---------------------------------------------------------------- asking the server
  function live_(a) { var k = kindOf(a); return /^(ask|code|checking|run|line|later|live|ready)$/.test(k); }
  async function look() {
    var a = cur; clearTimeout(timer); if (!a || !a.x.state || !calls.jobs || offline()) { offLine(); return; }
    if (a.looking) return a.looking; a.looking = (async function () {
      try {
        var r = await calls.jobs(); if (!r || !Array.isArray(r.jobs)) throw new Error('server'); a.trouble = ''; a.at = Date.now();
        var c = r.jobs.filter(function (z) { return z && z.id === a.id; })[0]; if (c) take(a, c); else if (live_(a) && !a.busy && !a.taken) a.missing = 'yes';
      } catch (e) { a.trouble = /signed-out/.test(e.message) ? 'Sign in again to see where it stands.' : 'Our server did not answer. Nothing is lost.'; }
    })(); await a.looking; a.looking = null; if (cur === a) { paint(); soon(); }
  }
  function soon(ms) { clearTimeout(timer); if (cur && live_(cur) && !doc.hidden) timer = setTimeout(function () { if (Date.now() - told < 6000) soon(); else look(); }, ms || (kindOf(cur) === 'checking' ? 1500 : EVERY)); }      // the board that keeps telling us needs no second asking
  function take(a, card, row) {
    var was = JSON.stringify(a.x), x = Object.assign({}, card, { job: row || a.x.job }); a.missing = '';
    if (a.sending && x.state !== 'check') a.sending = null; if (a.sending && (a.sending.seen !== x.seen || Date.now() - a.sending.at > HOLD)) { a.note = a.sending.seen !== x.seen ? NO.changed : 'It was not sent. Press Send again.'; a.sending = null; }
    if (a.coding && (!wants(x) || a.coding !== mark(x) || Date.now() - a.codeAt > 12000)) { if (wants(x) && a.coding === mark(x)) a.codeNote = 'We could not tell if the code arrived. Press the button again.'; a.coding = ''; }
    if (a.codeOf !== undefined && wants(x) && a.codeOf !== mark(x)) { a.draft.code = ''; a.codeNote = ''; } if (wants(x)) a.codeOf = mark(x);
    a.x = x; if (JSON.stringify(x) !== was) changed(a, 'moved');
  }
  // one press at a time for one application. A second tap, on this button or another, does nothing until the first is answered
  async function act(a, b, words, f) {
    if (a.busy) return; if (offline()) { offLine(); return say(OFFLINE); }
    var had = b && b.lastChild && b.lastChild.nodeValue; a.busy = '1'; status.textContent = ''; if (b) { b.setAttribute('aria-disabled', 'true'); if (words) b.lastChild.nodeValue = words; }
    try { await f(); } catch (e) { if (cur === a) say(/signed-out/.test(e.message) ? SIGNED_OUT : e.say || (lost(e) ? 'We could not tell if that went through. We are checking where it stands.' : 'That did not work. Try again.')); }
    a.busy = ''; if (b && b.isConnected) { b.removeAttribute('aria-disabled'); if (words) b.lastChild.nodeValue = had; } if (cur === a) paint();
  }
  function fail(words) { var e = new Error('told'); e.say = words; return e; }
  async function fresh(a) { if (a.looking) await a.looking; if (cur === a) await look(); }

  // ---------------------------------------------------------------- what the buttons do
  function stop(a, b) { act(a, b, 'Stopping', async function () {
    var late = a.x.state === 'sending' && !lined(a.x) && !later(a.x), r; try { r = await calls.stopOne(a.id); } catch (e) { if (/signed-out/.test(e.message)) throw e; await fresh(a); if (!/^(run|line|later)$/.test(kindOf(a))) return; throw fail('Stop did not reach our server. Check your connection and press Stop again.'); }
    if (!r || !r.ok && r.reason !== 'closed') throw fail('Stop did not reach our server. Check your connection and press Stop again.');
    await fresh(a); if (r.ok && !late && kindOf(a) === 'stopped') say('Stopped. ' + reach(a.x)); else say('Stop came after Send. This shows how it ends.'); changed(a, 'stop');
  }); }
  // Our server stops it when the yes is taken back. "We ask you" is said only once it is filled in again for a look (as lookFirst in assets/apply.js)
  function askFirst(a, b) { act(a, b, null, async function () {
    var r; try { r = await calls.unconsent(a.id); if (!r.ok && r.reason !== 'closed') throw new Error('server'); } catch (e) { throw /signed-out/.test(e.message) ? e : fail('That did not reach our server. Press Stop if it should not go out.'); }
    if (!r.ok) { await fresh(a); return say('It is being sent already.'); }
    for (var n = 0, sure = false; n < 20 && !sure && cur === a; n++) {
      if (n) await new Promise(function (ok) { setTimeout(ok, 1000); }); await fresh(a); var x = a.x;
      if (x.state === 'needs you' && x.code === 'stopped') { if (x.canAgain) try { sure = (await calls.again(a.id)).ok === true; } catch (e) {} else if (x.canAgain === false) break; } else if (!/^(queued|working)$/.test(x.state)) break;
    }
    if (cur !== a) return; await fresh(a); say(sure ? 'We ask you before we send it.' : 'We stopped it, and it does not go out. Press Start again, and we ask you before we send it.');
  }); }
  function restart(a, b, more) { act(a, b, 'Starting', async function () { try { await calls.restart(a.x, more || {}); } catch (e) { throw e.say ? e : fail(e.message && NO[e.message] || 'It could not be started. Try again.'); } a.draft = {}; a.taken = a.missing = ''; delete a.x.refused; if (!a.x.state) a.x.state = 'queued'; await fresh(a); changed(a, 'start'); }); }
  function newCode(a, b) { act(a, b, 'Starting', async function () { var r = await calls.again(a.id); if (!r || !r.ok) { await fresh(a); throw fail(r && r.reason === 'closed' ? 'That is not possible any more. This shows how it stands.' : 'That did not work. Try again in a minute.'); } a.draft.code = ''; a.codeNote = ''; await fresh(a); changed(a, 'code'); }); }
  function sendCode(a, input) {
    var v = bare(a.draft.code || ''); if (a.busy) return; if (v.length < 3) { a.codeNote = 'Type the code from the email first.'; paint(); var i = body.querySelector('#pnCode'); if (i) i.focus(); return; }
    act(a, body.querySelector('[data-key=code]'), 'Checking', async function () {
      var x = a.x, r; a.codeNote = ''; try { r = await calls.code(a.id, { code: v }); } catch (e) { a.codeNote = /signed-out/.test(e.message) ? SIGNED_OUT : 'We could not tell if the code arrived. If this still asks for it, press the button again.'; return fresh(a); }
      if (!r.ok && r.reason !== 'busy') { a.codeNote = REFUSED[r.reason] || 'That did not work. Try again.'; return fresh(a); }
      a.coding = mark(x); a.codeAt = Date.now(); paint(); await fresh(a); changed(a, 'code');
    });
  }
  function send(a, b, tomorrow) { act(a, b, 'Sending', async function () {
    var x = a.x, r; a.note = ''; a.full = 0;
    try { r = await calls.send(a.id, { seen: x.seen, answers: {}, agreed: {}, tomorrow: tomorrow || undefined }); } catch (e) { if (/signed-out/.test(e.message)) throw e; r = { ok: true }; }      // an answer that got lost says nothing: the next look tells, and Send stays away until then
    if (r.ok) { a.sending = { seen: x.seen, at: Date.now() }; await fresh(a); return changed(a, 'send'); }
    if (r.job && r.job.id === a.id) take(a, r.job); a.full = r.reason === 'daily' ? r.next || 1 : 0;
    a.note = r.reason === 'daily' ? 'You used all your applications for today. You can go on ' + dayOf(r.next) + '.' : r.reason === 'closed' ? 'The company\u2019s form is not open any more. Fill it in again.' : NO[r.reason] || 'It was not sent. Look at it once more.'; await fresh(a);
  }); }
  // taken off our server. Only its answer says how it really ended
  function takeOut(a, b, mine) { act(a, b, mine ? 'Saving' : 'Taking it out', async function () {
    var j = job(a), r, zero = a.x.fileOut === 0; if (mine && calls.save && (!j.stage || j.stage === 'saved')) { try { await calls.save(a.id, { stage: 'applied' }); } catch (e) { throw fail('That was not saved. Check your connection and try again.'); } a.x.job = Object.assign({}, j, { stage: 'applied', applied: j.applied || dayKey(new Date()) }); }
    try { r = await calls.remove(a.id); } catch (e) { throw /signed-out/.test(e.message) ? e : fail(e.message === 'closing' ? 'We are still closing this one. Try again in a minute.' : 'That did not reach our server. Check your connection and try again.'); }
    if (!mine && r.sent === 'yes' && calls.save && (!j.stage || j.stage === 'saved')) await Promise.resolve(calls.save(a.id, { stage: 'applied' })).catch(function () {});
    if (mine) a.x = { id: a.id, title: a.x.title, company: a.x.company, place: a.x.place, pay: a.x.pay, link: a.x.link, job: a.x.job };
    else a.taken = r.sent === 'yes' ? 'It had already gone out. It is with your sent ones.' : r.sent === 'maybe' ? 'We can\u2019t be sure it was stopped. Check your email.' : r.file || a.x.fileOut > 0 ? 'Your application was not submitted. The company may already have your resume file. The job stays in your list.' : zero && r.sent === '' ? 'Nothing was sent. The job stays in your list.' : 'The job stays in your list.';
    a.sure = false; if (mine) say('Marked as sent.'); changed(a, 'out');
  }); }
  function went(a, b) { act(a, b, 'Saving', async function () { try { await calls.save(a.id, { stage: 'applied' }); } catch (e) { throw fail('That was not saved. Check your connection and try again.'); } a.x.job = Object.assign({}, a.x.job, { stage: 'applied', applied: job(a).applied || dayKey(new Date()) }); say('Marked as sent.'); changed(a, 'news'); }); }

  // ---------------------------------------------------------------- Any news? One tap, saved in My jobs, with a way back
  function news(a, kind, b) { if (calls.told) return calls.told(kind); act(a, b, null, async function () {
    var j = job(a), c, asked = 'They replied on ' + new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }), day = inAWeek(), keep = j.follow_up && j.follow_up > dayKey(new Date());
    c = kind === 'wait' ? { follow_up: keep ? j.follow_up : day } : kind === 'interview' ? { stage: 'interview', reason: '' } : kind === 'question' ? { notes: (j.notes ? j.notes + '\n\n' : '') + asked } : kind === 'offer' ? { stage: 'offer', reason: '' } : { stage: 'closed', reason: 'rejected' };
    var was = {}; Object.keys(c).concat(kind === 'interview' ? 'interview_at' : []).forEach(function (k) { was[k] = j[k] || ''; }); if ('stage' in was && !was.stage) was.stage = 'applied';
    await store(a, c); a.news = { kind: kind, was: was, line: asked, words: kind === 'wait' ? keep ? 'No news yet. Your reminder stays on ' + when(j.follow_up) + '.' : 'No news yet. We remind you on ' + when(day) + '.' : kind === 'interview' ? 'Good news. It stands as an interview now.' : kind === 'question' ? 'Noted. Answer them where they asked, in your email or on their page.' : kind === 'offer' ? 'Congratulations. It stands as an offer now.' : 'Noted. It is under Closed now.' }; a.more = false; a.askDay = kind === 'interview'; toSaid(a);
  }); }
  async function store(a, c) { try { await calls.save(a.id, c); } catch (e) { throw fail('That was not saved. Check your connection and try again.'); } a.x.job = Object.assign({}, a.x.job, c); changed(a, 'news'); }
  function undo(a, b) { act(a, b, null, async function () { var k = a.news, c = Object.assign({}, k.was), now = String(job(a).notes || ''); if (k.kind === 'question') { var at = now.lastIndexOf(k.line); c = { notes: at < 0 ? now : (now.slice(0, at).replace(/\n+$/, '') + now.slice(at + k.line.length)).replace(/^\n+/, '') }; } await store(a, c); a.news = { words: 'Undone. It stands as before.' }; a.askDay = false; toSaid(a); }); }
  function saveDay(a, b, input) {
    var d = a.draft.day || '', t = a.draft.time || ''; if (!d) { a.dayNote = 'Choose the day first, or skip it.'; paint(); var i = body.querySelector('[data-key=day]'); if (i) i.focus(); return; } var at = t ? new Date(d + 'T' + t) : null, had = job(a).interview_at || '';
    act(a, b, 'Saving', async function () { var day_ = at ? at.toISOString() : d; if (calls.told) { a.askDay = false; a.dayNote = a.draft.day = a.draft.time = ''; return calls.told('day', day_, when(day_)); } await store(a, { interview_at: day_ }); a.askDay = false; a.dayNote = ''; a.draft.day = a.draft.time = ''; a.news = Object.assign({ was: { interview_at: had } }, a.news, { words: 'Saved. The interview is on ' + when(job(a).interview_at) + '.' }); toSaid(a); });
  }
  function toSaid(a) { a.focus = 'said'; }

  // ================================================================ drawing
  var A = null, chip = null;      // the one being drawn
  function button(words, f, key, cls) { var a = A, b = el('button', 'g-btn' + (cls ? ' ' + cls : ''), words); b.type = 'button'; b.dataset.key = key || words; b.addEventListener('click', function () { f(a, b); }); return b; }
  function go(words, f, key) { return button(words, f, key, 'g-btn--main'); }
  function plain(words, f, key) { return button(words, f, key, 'pn-plain'); }
  function out(words, url, cls) { url = safe(url); if (!url) return null; var l = el('a', 'g-btn' + (cls ? ' ' + cls : ''), words); l.href = url; l.target = '_blank'; l.rel = 'noopener noreferrer'; l.dataset.key = words; return l; }
  function acts() { var d = el('div', 'pn-acts'); for (var i = 0; i < arguments.length; i++) if (arguments[i]) d.append(arguments[i]); return d.firstChild ? d : null; }
  function p(words, cls) { return words ? el('p', cls || '', words) : null; }
  function section(title, key) { var s = el('section', 'pn-part'), h = el('h3', '', title); h.id = 'pn-' + key; s.setAttribute('aria-labelledby', h.id); return add(s, h); }
  function table(rows, bare_) { var dl = el('dl', 'pn-rows'); rows.forEach(function (r) { dl.append(add(el('div'), el('dt', '', r[0]), el('dd', r[1] ? '' : 'is-empty', r[1] || 'Left empty'))); }); return dl; }
  function bye() {      // two taps on purpose: it can't be brought back
    var a = A; if (!calls.remove) return null; if (!a.sure) return plain('Take it out', function () { a.sure = true; a.focus = 'yes'; paint(); }, 'out');
    var d = el('div', 'pn-sure'); return add(d, el('b', '', 'Take this application out?'), acts(button('Yes, take it out', function (z, b) { takeOut(z, b); }, 'yes'), button('Keep it', function () { a.sure = false; a.focus = 'out'; paint(); }, 'keep')));
  }

  function paint(top) {
    var a = cur; if (!a || a.busy && !top && a.drawn === kindOf(a) && !a.focus) return; A = a; var k = kindOf(a), x = a.x, c = chipOf(a, k); offLine();
    var slot = k === 'ask' && calls.question;      // the question screen of the other builder keeps itself up to date
    if (slot && plug && plug.id === a.id && !top) { if (plug.api && plug.api.update) plug.api.update(x); return; }
    var key = JSON.stringify([a.id, k, k === 'ask' ? [todo(x).length, todo(x)[0]] : k === 'code' ? [mark(x), x.codeAgain, x.live, x.codeSentTo, x.codeSays, a.codeNote] : x, x.job, calls.facts && calls.facts(), a.sure, a.askDay, a.news, a.more, a.note, a.taken, a.show, !!a.copy, a.copyBad, a.resumeAt, a.dayNote, a.full, !!a.sending]); if (key === shown && !a.focus) return;
    var was = a.drawn, first = top || !shown, held = body.contains(doc.activeElement) && doc.activeElement !== doc.body && doc.activeElement.dataset.key, inside = body.contains(doc.activeElement) || head.contains(doc.activeElement), sel = null, y = body.scrollTop; shown = key; a.drawn = k; unplug();
    try { if (held && doc.activeElement.selectionStart !== undefined) sel = [doc.activeElement.selectionStart, doc.activeElement.selectionEnd]; } catch (e) {}
    var title = x.title || job(a).title || 'Your application', firm = [x.company || job(a).company, x.place].filter(Boolean).join(', '), top_ = JSON.stringify([title, firm, x.pay]);
    if (head.dataset.was !== top_ || !head.firstChild) {      // who it is stands still while the rest changes
      var held_ = head.contains(doc.activeElement), name = el(inn ? 'h1' : 'h2', '', title), tile = el('span', 'pn-tile', root.ATSTile.letter(co(a) === 'the company' ? title : co(a)) || '?'); head.dataset.was = top_; name.id = 'pnTitle'; name.tabIndex = -1; tile.setAttribute('aria-hidden', 'true'); head.replaceChildren(); add(head, tile, add(el('div'), name, p(firm), p(x.pay))); if (held_) name.focus({ preventScroll: true }); [].forEach.call(head.querySelectorAll('p,h1,h2'), function (z) { z.dir = 'auto'; });
    }
    var card = el('section', 'pn-card pn-card--' + k), over = /^(sent|yours|interview|offer|no|none)$/.test(k), h = el('h3', over && k !== 'offer' ? 'pn-sr' : ''); chip = el('p', 'pn__chip pn__chip--' + c[1], c[0]); card.append(chip); h.id = 'pnState'; card.setAttribute('aria-labelledby', 'pnState'); card.append(h); var tell = function (w) { h.textContent = tell.words = w; }; VIEW[k](a, x, card, tell);
    body.replaceChildren(); add(body, card); if (calls.top) calls.top(body, k); add(body, /^(sent|yours|interview|offer|no)$/.test(k) && calls.save && newsPart(a, k), over && sentPart(a, k), linePart(a, k)); if (calls.end) calls.end(body, k);
    [].forEach.call(body.querySelectorAll('dt,dd,p,h2'), function (z) { z.dir = 'auto'; });
    body.scrollTop = first ? 0 : y; var want = a.focus; a.focus = '';
    if (want || !first) {
      var f = want && body.querySelector('[data-key="' + want + '"]') || held && body.querySelector('[data-key="' + root.CSS.escape(held) + '"]');
      if (f) { f.focus({ preventScroll: !want }); if (want) f.scrollIntoView({ block: 'nearest' }); if (sel && !want) try { f.setSelectionRange(sel[0], sel[1]); } catch (e) {} } else if (inside && was !== k) { h.tabIndex = -1; h.focus({ preventScroll: true }); body.scrollTop = 0; } else if (inside && !head.contains(doc.activeElement)) focusTitle();
      if (was !== k && !inside && !first) say(h.textContent);
    }
  }
  function unplug() { if (plug && plug.api && plug.api.close) try { plug.api.close(); } catch (e) {} plug = null; }
  function tick() { if (!cur) return; var t = body.querySelector('.pn-left'); if (!t) return; var w = minutes(cur.x); if (t.textContent !== w) { t.textContent = w; if (/^Time/.test(w)) look(); } }

  // each state: what stands in the card on top
  var VIEW = {
    ask: function (a, x, c, h) {
      var list = todo(x), t = list[0]; h(n(list.length, 'question') + ' left'); var slot = el('div', 'pn-slot');
      if (x.consentStop) c.append(p('We did not send it by itself, because the company asks for something only you can decide.')); c.append(slot);
      if (calls.question) plug = { id: a.id, api: calls.question(slot, x, { say: say, answered: function (card) { if (card) take(a, card); changed(a, 'answer'); paint(); if (!card) look(); } }) || null }; else simple(a, x, t, slot);
      c.append(p('Your answers are kept if you leave.', 'pn-soft')); if (calls.stopOne) c.append(acts(plain('Stop this one', stop, 'stop')));
    },
    code: function (a, x, c, h) {
      var kind = x.codeKind || {}, l = el('label', '', kind.length ? 'The ' + kind.length + (kind.letters === false ? '-digit' : '-character') + ' code from the email' : 'The code from the email'), i = el('input', 'pn-code'), bad = el('p', 'pn-bad'), left = p(minutes(x), 'pn-left'), mail = mailOf(x); h(Co(a) + ' emailed you a code');
      i.id = l.htmlFor = 'pnCode'; i.dataset.key = 'codebox'; i.type = 'text'; i.inputMode = kind.letters === false ? 'numeric' : 'text'; i.autocomplete = 'one-time-code'; i.setAttribute('autocapitalize', 'off'); i.setAttribute('autocorrect', 'off'); i.spellcheck = false; i.maxLength = 40; i.value = a.draft.code || '';
      bad.id = 'pnCodeBad'; bad.setAttribute('role', 'alert'); bad.textContent = a.codeNote || (x.codeTries ? (x.codeSays ? Co(a) + ' says: \u201c' + String(x.codeSays).replace(/\.$/, '') + '\u201d. ' : 'That code did not work. ') + 'Use the newest email, and type it exactly as it stands there.' : ''); bad.hidden = !bad.textContent; if (!bad.hidden) { i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', bad.id); }
      i.addEventListener('input', function () { a.draft.code = i.value; if (kind.length && bare(i.value).length === kind.length) sendCode(a); });      // complete: no button needed
      i.addEventListener('paste', function (e) { var t = e.clipboardData && bare(e.clipboardData.getData('text')); if (!t || t.length > 40) return; e.preventDefault(); i.value = t; i.dispatchEvent(new Event('input', { bubbles: true })); });
      i.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); sendCode(a); } });
      add(c, p(x.codeNew ? 'A new email is on its way. Only the newest code works.' : 'One step left. Type the code here and we finish your application.'), left, l, i, bad, acts(go('Finish my application', function () { sendCode(a); }, 'code'), out(mail[0], mail[1])));
      var help = el('div', 'pn-help'); add(c, add(help, el('h4', '', 'No email yet?'), p('It can take a few minutes. Look in spam and promotions too. ' + (x.codeFrom ? 'It comes from ' + x.codeFrom + '.' : 'It usually comes from no-reply@us.greenhouse-mail.io, with ' + co(a) + ' in the subject.') + ' If there are several, use the newest.'), x.codeSentTo && p('It went to ' + x.codeSentTo + '.'), acts(x.codeAgain && calls.again && button('Send me a new code', newCode), x.live && calls.live && button('Use the company\u2019s page', openLive, 'live'), bye())));
    },
    checking: function (a, x, c, h) { h('Checking the code'); add(c, steps([['one', 'Waiting for ' + co(a) + '\u2019s answer']], 'one'), p('This usually takes a few seconds. If the company\u2019s page is slow, it can take some minutes.'), p('You can close this. The answer will be here.', 'pn-soft')); },
    run: function (a, x, c, h) {
      var going = !!a.sending || x.state === 'sending'; h(going ? 'Sending it to ' + co(a) : 'Applying to ' + co(a)); if (x.state === 'queued') c.append(p(x.line > 0 || x.waits ? 'Waiting its turn' : 'Starting', 'pn-strong')); var first = !!x.consent, inOrder = first ? [STEPS[0], STEPS[2], STEPS[1], STEPS[3]] : STEPS;      // with the box ticked the resume goes in before the answers, without it only after they pressed Send: the order of progress() in assets/apply.js
      c.append(steps(inOrder, x.state === 'queued' ? '' : going && x.step !== 'submit' ? first ? 'fill' : 'attach' : going ? 'submit' : first ? { fill: 'attach', attach: 'fill' }[x.step] || 'open' : x.step || 'open'));
      add(c, p(going ? 'This takes up to a minute.' : 'This takes about a minute. You can close this page, we go on.'), !going && p(x.consent ? 'We send it when it is ready, as you agreed. You can stop it until then.' : 'Nothing is sent before you press Send.'), a.sending ? null : acts(calls.stopOne && button('Stop', stop, 'stop'), !going && x.consent && calls.unconsent && plain('Ask me before you send it', askFirst, 'first')));
    },
    line: function (a, x, c, h) {
      h(x.state === 'sending' ? 'In line to send' : 'Waiting in line'); var t = rough(x), w = place(x); c.append(add(el('div', 'pn-line'), w && add(el('div'), el('span', '', 'Your place'), el('b', '', w)), t && add(el('div'), el('span', '', 'Rough wait'), el('b', '', t))));
      add(c, p(x.state === 'sending' ? 'It goes out by itself, you can close this page. Stop works until it is sent.' : 'It starts by itself, you can close this page. ' + (x.consent ? 'We send it when it is ready, as you agreed.' : 'Nothing is sent before you press Send.')), acts(calls.stopOne && button('Stop', stop, 'stop'), x.state === 'queued' && x.consent && calls.unconsent && plain('Ask me before you send it', askFirst, 'first')));
    },
    later: function (a, x, c, h) { h('Kept for ' + (dayOf(x.from) === 'tomorrow' ? 'tomorrow' : 'later')); add(c, p((x.state === 'sending' ? 'It goes out ' : 'We start it ') + dayOf(x.from) + '. You can close this page. ' + (x.state === 'sending' ? 'Stop works until it is sent.' : x.consent ? 'We send it when it is ready, as you agreed.' : 'Nothing is sent before you press Send.')), acts(calls.stopOne && button('Stop', stop, 'stop'))); },
    ready: function (a, x, c, h) {
      h('Ready to send'); var rows = rowsOf(x.rows); add(c, p(a.note, 'pn-note'), a.full ? acts(button('Send it ' + (dayOf(a.full) === 'tomorrow' ? 'tomorrow' : 'then'), function (z, b) { send(z, b, true); }, 'tomorrow')) : null, p('This is everything we send.'), resumeRow(a, 'Your resume'), table(rows));
      (x.later || []).forEach(function (t) { c.append(p('After Send, on the company\u2019s page: ' + t, 'pn-soft')); });
      var foot = el('div', 'pn-foot'); add(c, add(foot, p(x.fileOut > 0 ? Co(a) + '\u2019s page already has your resume. Your application goes when you press Send.' : 'Your resume goes to ' + co(a) + ' when you press Send.'), acts(go('Send', function (z, b) { send(z, b); }, 'send'), button('Later', close, 'later'), bye())));
      var fix = el('a', '', 'Change it in My answers'); fix.href = '#answers'; fix.dataset.key = 'answers'; if (calls.restart) c.append(add(el('p', 'pn-soft pn-fix'), 'Something not right? ', fix, ', then ', plain('fill it in again', function (z, b) { restart(z, b); }, 'again'), '.'));
    },
    live: function (a, x, c, h) { h(Co(a) + ' needs one more step'); add(c, p(x.why || 'They may have emailed you a code. Type it on their page.'), p('Their page is open and filled in. Finish it right here.'), acts(calls.live && go('Finish it here', openLive, 'live'), bye())); },
    sent: function (a, x, c, h) { h('Sent to ' + co(a)); said(word_('Sent'), x.at); },
    yours: function (a, x, c, h) { var d = job(a).applied; h(x.state ? 'You told us it went through' : 'You sent this one'); said(word_('Sent'), d); add(c, x.state && p('The company\u2019s page showed no confirmation. Their email is your proof, so keep it.'), calls.end ? null : acts(out('Open the job', x.link || job(a).url))); },
    unsure: function (a, x, c, h) {
      h('We are not sure it arrived'); var l = el('ol', 'pn-do'); [['Look in your email for a message from ' + co(a) + '. Check spam too.'], ['If it is there, press \u201cIt went through\u201d.'], ['If nothing comes, open the job and look there, or ask the company.']].forEach(function (t) { l.append(el('li', '', t[0])); });
      add(c, p(x.why || 'We pressed Submit, but the company\u2019s page showed no confirmation.'), el('h4', '', 'What to do'), l, p('We will not send it a second time.', 'pn-strong'), acts(x.picture && calls.picture && go('See the company\u2019s page', picture, 'picture'), out('Open the job', x.link || job(a).url, x.picture && calls.picture ? '' : 'g-btn--main'), calls.save && button('It went through', went, 'went')));      // look first: nobody says it arrived by habit pictureBox(a, c);
    },
    stopped: function (a, x, c, h) { h('You stopped this one'); add(c, p(reach(x)), acts(calls.restart && go('Start again', restart, 'again'), out('Open the company\u2019s page', x.link || job(a).url), bye())); },
    failed: function (a, x, c, h) { h('It was not sent'); add(c, p(reach(x.why ? x : Object.assign({}, x, { why: 'Something went wrong on the company\u2019s page.' }))), acts(calls.restart && go('Start again', restart, 'again'), out('Open the company\u2019s page', x.link || job(a).url), bye())); },
    nocode: function (a, x, c, h) { h('The code was not typed in time'); add(c, p(x.why || 'Not sent. The code was not typed in time.'), p(x.canAgain ? 'Your answers are kept. Start again and they email you a new code.' : 'You can still apply on their page. The form there starts empty.'), acts(x.canAgain && calls.again ? go('Start again', newCode, 'again') : out('Open the company\u2019s page', x.link || job(a).url, 'g-btn--main'), !x.canAgain && button('I sent it myself', function (z, b) { takeOut(z, b, true); }, 'mine'), bye())); },
    hand: function (a, x, c, h) { h('This one needs you'); add(c, p(x.why || 'We could not finish this form.'), p('On the company\u2019s page the form starts empty.'), acts(out('Open the company\u2019s page', x.link || job(a).url, 'g-btn--main'), calls.remove && button('I sent it myself', function (z, b) { takeOut(z, b, true); }, 'mine'), bye())); },
    refused: function (a, x, c, h) {
      var full = /^(daily|limit)$/.test(x.refused), done = /^(duplicate|twin|company-limit|site)$/.test(x.refused); h(full ? 'That is all for today' : done ? 'We did not start this one' : 'It did not start');
      add(c, p(full && x.next ? 'You used all your applications for today. You can go on ' + dayOf(x.next) + '.' : NO[x.refused] || 'Our server could not take this one.'), acts(calls.restart && !done && (full ? go('Keep it for tomorrow', function (z, b) { restart(z, b, { tomorrow: true }); }, 'again') : go('Try again', function (z, b) { restart(z, b); }, 'again')), x.refused === 'fields' && myAnswers(), out('Open the job', x.link || job(a).url)));
    },
    closed: function (a, x, c, h) { h('This job has closed'); add(c, p('The company is not taking applications for it any more.'), x.state && p(reach(x)), acts(out('Open the posting', x.link || job(a).url), x.state && bye())); },
    interview: function (a, x, c, h) { var at = job(a).interview_at, d = moment(at), past = d && (d.only ? dayKey(d) < dayKey(new Date()) : d < Date.now()); h(past ? 'You had an interview' : 'You have an interview'); if (a.askDay && calls.save) return void c.append(dayForm(a)); add(c, add(el('div', 'pn-box'), el('b', '', at ? when(at) : 'When is it?'), p(at ? inDays(d) : 'No day yet.'), calls.save && acts(at && !past && calendar(a, d), button(at ? 'Change the day' : 'Add the day and time', function () { if (d && !a.draft.day) { a.draft.day = dayKey(d); a.draft.time = d.only ? '' : pad(d.getHours()) + ':' + pad(d.getMinutes()); } a.askDay = true; a.news = null; a.focus = 'day'; paint(); }, 'editday')))); },
    offer: function (a, x, c, h) { c.classList.add('is-box'); h('They made you an offer'); add(c, p(x.state ? 'What you sent them is below, if you want to look at it again.' : 'It is with your offers now.')); },
    no: function (a, x, c, h) { var r = job(a).reason; if (never(a)) { h('This job closed'); chip.textContent = 'Closed'; add(c, p('You had not applied yet, so there is nothing to do.')); return; } var stays = x.state ? 'It stays here with what you sent.' : 'It stays here.'; h(r === 'accepted' ? 'You took the job' : r === 'ghosted' ? 'No reply' : r === 'withdrawn' ? 'You withdrew' : r === 'rejected' ? 'They said no' : 'This one is closed'); chip.textContent = h.words; add(c, p(r === 'accepted' ? 'Congratulations.' : r === 'rejected' ? 'This one is over. ' + stays : stays)); },
    taken: function (a, x, c, h) { h('Taken out'); add(c, p(a.taken), acts(button('Close', close, 'done'))); },
    missing: function (a, x, c, h) { h('This application is not here any more'); add(c, p('Our server does not have it now. You can look it up in your list.'), acts(button('Close', close, 'done'))); },
    none: function (a, x, c, h) { h('Not applied yet'); if (calls.end) return said('Saved', job(a).created_at && dayKey(new Date(job(a).created_at))); add(c, p('This job is in your list.'), acts(out('Open the job', x.link || job(a).url))); }
  };
  // the chip of one that is out: the word and the day in one, as on the card
  function word_(w) { return calls.words && calls.words.sent || w; }
  function said(w, at) { var t = at ? when(at, true) : ''; chip.textContent = w + (t ? ' ' + t.replace(/^(T|Y)/, function (z) { return z.toLowerCase(); }) : ''); }
  function inDays(d) { var a = new Date(d.getFullYear(), d.getMonth(), d.getDate()), b = new Date(), k = Math.round((a - new Date(b.getFullYear(), b.getMonth(), b.getDate())) / 864e5); return k === 0 ? 'Today' : k === 1 ? 'Tomorrow' : k > 1 ? 'In ' + k + ' days' : ''; }
  // the day of the interview as a file every calendar opens. It is made here, nothing is asked of a server
  function calendar(a, d) {
    function z(v) { return String(v).replace(/([\\;,])/g, '\\$1').replace(/\s*\n\s*/g, ' '); } function utc(t) { return t.toISOString().replace(/[-:]|\.\d+/g, ''); } function bare_(t) { return dayKey(t).replace(/-/g, ''); }
    var next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1), name = 'Interview, ' + [a.x.title || job(a).title, a.x.company || job(a).company].filter(Boolean).join(' at '), l = el('a', 'g-btn', 'Add to my calendar');
    var text = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ATSHack//EN', 'BEGIN:VEVENT', 'UID:' + a.id.replace(/[^\w-]/g, '') + '@atshack.com', 'DTSTAMP:' + utc(new Date()), d.only ? 'DTSTART;VALUE=DATE:' + bare_(d) : 'DTSTART:' + utc(d), d.only ? 'DTEND;VALUE=DATE:' + bare_(next) : 'DTEND:' + utc(new Date(+d + 36e5)), 'SUMMARY:' + z(name), 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
    l.href = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(text); l.download = 'interview.ics'; l.dataset.key = 'calendar'; return l;
  }
  function myAnswers() { var l = el('a', 'g-btn', 'My answers'); l.href = '#answers'; l.dataset.key = 'answers'; return l; }
  function steps(list, at) { var l = el('ol', 'pn-steps'), i = list.findIndex(function (s) { return s[0] === at; }); list.forEach(function (s, k) { var li = el('li', k < i ? 'is-done' : k === i ? 'is-now' : '', s[1]); if (k < i) li.append(el('span', 'pn-sr', ', done')); if (k === i) li.setAttribute('aria-current', 'step'); l.append(li); }); return l; }

  // ---------------------------------------------------------------- the simple question screen, until the other one is there. It keeps nothing for other companies
  function simple(a, x, t, slot) {
    var q = t.q || t.a, text = String(t.q ? q.ask : q.text), id = (t.q ? 'q:' : 'a:') + text, hold = a.draft[id], options = (q.options || []).length ? q.options : q.kind === 'yesno' ? ['Yes', 'No'] : [], h = el(t.q ? 'h4' : 'p', t.q ? 'pn-ask' : 'pn-text', text), f, next; h.id = 'pnAsk';
    function give(b, v) { act(a, b, null, async function () {
      var r; try { r = await calls.answer(a.id, t.q ? { ask: q.ask, answer: v, remember: false, kind: q.kind, options: q.options } : { agree: q.id, value: v }); if (!r || !r.ok) throw new Error('server'); } catch (e) { if (/signed-out/.test(e.message)) throw e; await fresh(a); if (JSON.stringify(todo(a.x)[0]) !== JSON.stringify(t)) return; throw fail('That did not reach our server. Your answer is still here, try again.'); }
      delete a.draft[id]; if (r.job && r.job.id === a.id) take(a, r.job); else await fresh(a); a.focus = todo(a.x).length ? 'first' : ''; changed(a, 'answer');
    }); }
    if (!t.q) { slot.append(el('h4', 'pn-ask', Co(a) + ' asks you to agree')); } slot.append(h);
    if (!t.q) (q.links || []).forEach(function (l) { var o = out(l.text || 'Read it', l.url, 'pn-plain'); if (o) slot.append(o); });
    if (q.now && t.q) slot.append(p('The company\u2019s page filled this in. Is it right?', 'pn-soft'));
    if (options.length && options.length <= 8 && q.kind !== 'many') { var g = el('div', 'pn-picks' + (options.length === 2 && options.join('').length < 24 ? ' pn-picks--two' : '')); g.setAttribute('role', 'group'); g.setAttribute('aria-labelledby', 'pnAsk'); options.forEach(function (v, i) { var b = button(v, function (z, b) { give(b, v); }, i ? 'pick' + i : 'first'); g.append(b); }); slot.append(g); return; }
    if (t.a && q.kind !== 'sign') { slot.append(acts(go('I agree', function (z, b) { give(b, true); }, 'first'))); return; }
    f = el('form', 'pn-form'); f.noValidate = true; next = el('button', 'g-btn g-btn--main', t.a ? 'Sign' : 'Next'); next.type = 'submit'; next.dataset.key = 'next';
    function set(v) { a.draft[id] = v; next.disabled = !(v || '').length; }
    if (q.kind === 'many') { slot.append(p('Choose all that fit.', 'pn-soft')); var many = el('div', 'pn-many'); many.setAttribute('role', 'group'); many.setAttribute('aria-labelledby', 'pnAsk'); options.forEach(function (v, i) { var l = el('label'), c = el('input'); c.type = 'checkbox'; c.checked = (hold || []).indexOf(v) >= 0; c.dataset.key = i ? 'many' + i : 'first'; c.value = v; c.addEventListener('change', function () { set([].filter.call(many.querySelectorAll('input'), function (z) { return z.checked; }).map(function (z) { return z.value; })); }); many.append(add(l, c, el('span', '', v))); }); f.append(many); }
    else {
      var i; if (options.length) { i = el('select'); [''].concat(options).forEach(function (v) { var o = el('option', '', v || 'Choose'); o.value = v; i.append(o); }); } else if (q.kind === 'long' || t.q && text.length > 50) { i = el('textarea'); i.rows = q.kind === 'long' ? 5 : 3; } else { i = el('input'); i.type = 'text'; }
      i.value = hold || q.now || ''; if (q.max) i.maxLength = q.max; i.autocomplete = 'off'; i.dataset.key = 'first'; i.addEventListener(options.length ? 'change' : 'input', function () { set(i.value.trim() ? i.value : ''); });
      if (t.a) { var s = el('label', '', 'Type your full name to sign'); i.id = s.htmlFor = 'pnSign'; i.setAttribute('aria-describedby', 'pnAsk'); f.append(s); } else i.setAttribute('aria-labelledby', 'pnAsk'); f.append(i);
      if (q.max && q.kind === 'long') f.append(p('Up to ' + n(q.max, 'character') + '.', 'pn-soft'));
    }
    next.disabled = !(hold || q.now || '').length; f.append(next); f.addEventListener('submit', function (e) { e.preventDefault(); var v = a.draft[id] || q.now || ''; if (!v.length) return; give(next, Array.isArray(v) ? v : (q.kind === 'long' ? v : v.replace(/\s*\n\s*/g, ' ')).trim()); }); slot.append(f);
  }

  // ---------------------------------------------------------------- the parts under it
  // it closed while it was only saved: nobody can write back about it
  function never(a) { var j = job(a); return j.stage === 'closed' && !j.reason && !j.applied && !a.x.state; }
  function newsPart(a, k) {
    if (never(a)) return null;
    var s = section(k === 'offer' ? 'Did that change?' : k === 'no' ? 'Did they write back?' : 'Any news?', 'news'), m = a.news, list = NEWS.filter(function (z) { return !(k === 'interview' && z[0] === 'interview' || k === 'offer' && z[0] === 'offer' || k === 'no' && (z[0] === 'no' && job(a).reason === 'rejected' || z[0] === 'wait') || z[0] === 'wait' && calls.byHand || z[0] === 'up' && !(k === 'no' && calls.told)); });
    if (calls.newsSay && !m && /^(interview|sent|yours)$/.test(k)) s.append(el('p', 'pn-soft pn-news__p', calls.newsSay));
    if (m) { var w = el('p', '', m.words); w.tabIndex = -1; w.dataset.key = 'said'; s.append(add(el('div', 'pn-said'), w, m.was && button('Undo', undo, 'undo'))); }
    if ((k === 'offer' || k === 'no' && !calls.told) && !a.more) { s.append(acts(button('Change it', function () { a.more = true; a.focus = 'news-' + list[0][0]; paint(); }, 'more'))); return s; }
    // the two that count as buttons, the rest one press away
    var g = el('div', 'pn-news'), q = el('div', 'pn-news pn-news--quiet'), first = /^(interview|sent|yours)$/.test(k) ? ['question', 'interview', 'offer', 'no'] : list.map(function (z) { return z[0]; }); [g, q].forEach(function (z) { z.setAttribute('role', 'group'); z.setAttribute('aria-labelledby', 'pn-news'); });
    list.forEach(function (z) { var main = first.indexOf(z[0]) >= 0; (main ? g : q).append(button(z[0] === 'up' && calls.byHand ? 'Move it back to Applied' : z[1], function (y, b) { news(y, z[0], b); }, 'news-' + z[0], main ? '' : 'pn-plain')); }); if (g.children.length === 4) g.classList.add('pn-news--4'); s.append(g); if (q.firstChild && !a.other) s.append(button('Something else', function () { a.other = true; a.focus = q.firstChild.dataset.key; paint(); }, 'other', 'pn-plain')); else if (q.firstChild) s.append(q); return s;
  }
  // when the interview is, asked in the box on top. In the person's own page there is no Skip: leaving it empty is that
  function dayForm(a) {
    var f = el('form', 'pn-box pn-day'), d = el('input'), t = el('input'), ld = el('label', '', 'Day'), lt = el('label', '', 'Time'), ok = el('button', 'g-btn g-btn--main', 'Save the date'), bad = p(a.dayNote, 'pn-bad'); f.noValidate = true; d.type = 'date'; t.type = 'time'; d.value = a.draft.day || ''; t.value = a.draft.time || ''; d.dataset.key = 'day'; t.dataset.key = 'time'; ok.type = 'submit'; ok.dataset.key = 'saveday';
    if (bad) { bad.id = 'pnDayBad'; bad.setAttribute('role', 'alert'); d.setAttribute('aria-invalid', 'true'); d.setAttribute('aria-describedby', bad.id); }
    ['input', 'change'].forEach(function (e) { d.addEventListener(e, function () { a.draft.day = d.value; }); t.addEventListener(e, function () { a.draft.time = t.value; }); }); f.addEventListener('submit', function (e) { e.preventDefault(); a.draft.day = d.value; a.draft.time = t.value; saveDay(a, ok); });
    return add(f, el('b', '', 'When is it?'), add(el('div', 'pn-two'), add(ld, d), add(lt, t)), bad, acts(ok, (!inn || job(a).interview_at) && button(inn ? 'Cancel' : 'Skip', function () { a.askDay = false; a.dayNote = ''; a.draft.day = a.draft.time = ''; a.focus = a.news ? 'said' : 'editday'; paint(); }, 'skip')));
  }
  // one line of the box: what it is, what we know of it, and the way to it
  function lineOf(name, words, b) { return add(el('div', 'pn-wt__l'), el('span', '', name), el('b', '', words), b); }
  function linkTo(words, f, key, open_) { var b = button(words, f, key, 'pn-open'); if (open_ !== undefined) b.setAttribute('aria-expanded', String(!!open_)); return b; }
  function resumeRow(a, label) {
    var x = a.x; if (!x.resume) return null; var w = el('div', 'pn-wt'), b = calls.resume && linkTo(a.resumeAt ? 'Hide' : 'Open', resume, 'resume', a.resumeAt); if (b) b.setAttribute('aria-label', (a.resumeAt ? 'Hide' : 'Open') + ' the resume'); w.append(lineOf(label, String(x.resume), b)); if (a.resumeAt && a.resumeNode) w.append(a.resumeNode); return w;
  }
  function resume(a, b) {
    if (a.resumeAt) { a.resumeAt = 0; return paint(); }
    act(a, b, 'Opening', async function () { var g, node = el('div', 'pn-paper'); try { g = await calls.resume(a.id); } catch (e) { throw fail(offline() ? OFFLINE : 'It did not open. Try again.'); }
      if (g.pdf && calls.paper) { a.resumeNode = node; a.resumeAt = Date.now(); if (cur === a) paint(true), body.querySelector('[data-key=resume]').focus({ preventScroll: true }), node.scrollIntoView({ block: 'nearest' }); try { await calls.paper(node, { pdf: g.pdf, label: 'The resume that went' }); } catch (e) { a.resumeAt = 0; throw fail('It did not open. Try again.'); } return; }
      var file = g.file; if (!file) { var raw = root.atob(g.pdf), u = new Uint8Array(raw.length); for (var i = 0; i < raw.length; i++) u[i] = raw.charCodeAt(i); file = new Blob([u], { type: 'application/pdf' }); }
      var l = el('a', 'g-btn', g.pdf ? 'Open the PDF' : 'Open the Word file'); l.href = URL.createObjectURL(file); l.dataset.key = 'file'; if (g.pdf) l.target = '_blank'; else l.download = a.x.resume; node.append(l); a.resumeNode = node; a.resumeAt = Date.now(); a.focus = 'file'; });
  }
  function sentPart(a, k) {
    var x = a.x, keptOf = calls.kept, own = calls.resumeOf, ours = !!x.state, box_ = el('div', 'pn-wt'), s = section(calls.words && calls.words.used || (ours || keptOf ? 'What we sent' : 'Your resume'), 'sent'), rows = null, empty = [];
    if (ours && x.resume) { var r = resumeRow(a, 'Resume'); while (r.firstChild) box_.append(r.firstChild); } else if (own) { var o_ = linkTo('Open', function () { own.open(); }, 'res'); o_.setAttribute('aria-label', 'Open the resume'); box_.append(lineOf('Resume', own.name, o_)); }
    if (own && own.letter && !ours && !keptOf) {      // we never say that a letter went out: the company's form got the resume
      var l_ = linkTo('Open', function () { own.open(); }, 'letter'); l_.setAttribute('aria-label', 'Open the cover letter'); box_.append(lineOf('Cover letter', 'Saved with it', l_)); }
    if (ours && x.copy && calls.copy || keptOf) {
      if (a.copy) { rows = rowsOf(a.copy.answers); empty = rows.filter(function (z) { return !z[1]; }).map(function (z) { return z[0]; }).concat((Array.isArray(a.copy.leftEmpty) ? a.copy.leftEmpty : []).map(String).filter(Boolean)); }
      else if (keptOf) { rows = keptOf.map(function (z) { return z[1] === 'Left empty' ? [z[0], ''] : z; }); empty = rows.filter(function (z) { return !z[1]; }).map(function (z) { return z[0]; }); }
      var b_ = linkTo(a.show ? 'Hide' : 'Show', function (z, y) { if (a.show) { a.show = false; return paint(); } if (a.copy || keptOf) { a.show = true; return paint(); } act(a, y, 'Opening', async function () { var c; try { c = await calls.copy(a.id); if (!c || !Array.isArray(c.answers)) throw 0; } catch (e) { throw fail(offline() ? OFFLINE : 'It did not open. Try again.'); } a.copy = c; a.show = true; }); }, 'copy', a.show); b_.setAttribute('aria-label', (a.show ? 'Hide' : 'Show') + ' the answers');
      box_.append(lineOf('Answers', rows ? n(rows.length, 'question') : 'Every question', b_));
      if (a.show && rows) { var in_ = el('div', 'pn-wt__in'); add(in_, el('h4', '', 'Every question and your answer'), table(rows.filter(function (z) { return z[1]; })), empty.length && el('h4', '', 'Left empty'), empty.length && el('ul', 'pn-empty')); empty.forEach(function (q) { in_.querySelector('.pn-empty').append(el('li', '', q)); }); box_.append(in_); }
    }
    if (ours && x.picture && calls.picture) { var pic = linkTo(a.pic ? 'Hide' : 'Open', picture, 'picture', a.pic); pic.setAttribute('aria-label', (a.pic ? 'Hide' : 'Open') + ' the picture of their page'); box_.append(lineOf('Their page', 'After we sent it', pic)); if (a.pic) { var i_ = el('div', 'pn-wt__in'); pictureBox(a, i_); box_.append(i_); } }
    if (!box_.firstChild) return null; s.append(box_); if (ours && !x.copy && !keptOf) s.append(p('Our server has no list of the answers for this one.', 'pn-soft')); return s;
  }
  // what happened, the newest on top. A time stands there only when somebody told us one
  function linePart(a, k) {
    if (/^(taken|missing|none|refused)$/.test(k)) return null; var x = a.x, j = job(a), l = [], sent = x.state === 'sent', own = !x.state;
    function put(words, at, kind) { l.push([words, at ? when(at, true) : '', kind || '']); }
    if (j.created_at && !(j.applied && dayKey(moment(j.created_at)) > j.applied)) put('You added this job', String(j.created_at)); if (x.fileOut > 0) put('Your resume went to the company\u2019s page', x.fileOut); if (wants(x) || x.state === 'checking' || x.code === 'nocode') put('They emailed you a code');
    if (sent) { put('We filled in the form and sent it', x.at); put(x.proof ? 'Their page said \u201c' + heard(x.proof) + '\u201d' : 'Their page confirmed it', x.at, 'good'); } else if (x.state === 'not confirmed') { put('We pressed Submit, their page showed no confirmation'); if (j.stage && j.stage !== 'saved') put('You told us it went through'); } else if (own && j.applied) put(calls.kept ? 'We filled in the form and sent it' : 'You applied', j.applied, 'good');
    if (k === 'stopped') put('You stopped it'); if (k === 'failed') put('It did not go through'); if (k === 'closed') put('The job closed');
    String(j.notes || '').split('\n').forEach(function (t) { var m = ASKED.exec(t.trim()); if (m) put(m[1], dayKey(new Date(m[2]))); });
    if (j.interview_at && /^(interview|offer|closed)$/.test(j.stage)) put('Interview', j.interview_at, 'good'); else if (j.stage === 'interview') put('They want to talk to you', '', 'good'); if (j.stage === 'offer' || j.reason === 'accepted') put('They made you an offer', '', 'good'); if (k === 'no') put(j.reason === 'rejected' ? 'They said no' : j.reason === 'accepted' ? 'You took the job' : j.reason === 'withdrawn' ? 'You withdrew' : j.reason === 'ghosted' ? 'No reply, closed' : 'Closed');
    if (l.length < (inn ? 1 : 2)) return null; var s = section('What happened', 'line'), o = el('ol', 'pn-time'); l.reverse().forEach(function (z) { o.append(add(el('li', z[2] ? 'is-' + z[2] : ''), el('b', '', z[0]), z[1] && el('span', '', z[1]))); }); return add(s, o);
  }

  // ---------------------------------------------------------------- the company's page after Submit, as a picture, and live for a step only the person can do
  function picture(a, b) { if (a.pic) { a.pic = ''; shown = ''; return paint(); } act(a, b, 'Opening', async function () { try { a.pic = URL.createObjectURL(await calls.picture(a.id)); shown = ''; } catch (e) { throw fail(offline() ? OFFLINE : 'It did not open. Try again.'); } }); }
  function pictureBox(a, c) { if (!a.pic) return; var i = el('img', 'pn-pic'); i.alt = 'The company\u2019s page after Send'; i.src = a.pic; c.append(i); }
  function openLive(a, b) { act(a, b, 'Opening', async function () {
    var r, at; try { r = await calls.live(a.id); at = new URL(r.url || '', root.location.href); if (!r.ok || calls.origin && at.origin !== calls.origin) throw new Error('closed'); } catch (e) { if (/signed-out/.test(e.message)) throw e; var gone = !lost(e); fresh(a); throw fail(gone ? 'The company\u2019s page is not open any more.' : 'No connection. Try again.'); }
    if (cur !== a) return; frame = el('iframe'); frame.origin = at.origin; frame.title = 'The company\u2019s page'; frame.setAttribute('allow', ''); frame.src = at.href; var shut = el('button', 'g-btn', 'Back to your application'); shut.type = 'button'; shut.addEventListener('click', function () { closeLive(); }); frame.wrap = add(el('div', 'pn-live'), add(el('div', 'pn-live__bar'), shut), frame); box.append(frame.wrap); box.classList.add('is-wide'); shut.focus();
  }); }
  function closeLive(quiet) { if (!frame) return; frame.wrap.remove(); frame = null; box.classList.remove('is-wide'); if (quiet) return; var b = body.querySelector('[data-key=live]'); if (b) b.focus(); else focusTitle(); look(); }

  root.ATSAppPanel = { open: open, close: close, update: update, hide: function () { if (cur) hide(); } };      // hide: the page took the panel away itself
})(window);
