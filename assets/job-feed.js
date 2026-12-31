/* assets/job-feed.js (12-30): the "Jobs for you" tab of the dashboard. What the person looks for, the open jobs that fit, and one job with what is
 * on their resume and what is not. The server (api.atshack.com/job-feed, server/job-feed) decides who sees it and what a plan may see; this file only draws its answers.
 *
 * var feed = ATSJobFeed.mount(o)    o = { host, ask(body) -> Promise of the server's answer, on(yes, total), resumes() -> rows, nameOf(r), text(id) -> Promise,
 *   store: the person's jobs (assets/jobs.js) or null, tailor({ job, posting, resume }), plan(), say(text, actions),
 *   price() -> ' for $1', ', 1 credit' or '',   offer() -> { kind: 'pro' | 'pack' | 'one', left } or null when the plan did not load }
 * The look: assets/glide.css (g-*), the page's own names are jf-*.
 * feed.show(id)   the tab was opened; id: one job (phone)      feed.stale()   the resumes changed: ask again when it is next shown
 *
 * The employer's own text is not shown here, only our short facts and a link to it. All job text is untrusted: it goes in as text, never as HTML. */
(function (root) {
  'use strict';
  var PRO = 'Go Pro, $15 a month', PHONE = '(max-width:900px)', WRONG = {
    title: 'Type the job title you want, like "store manager".', nowhere: 'Type your city and state, or a ZIP code. For jobs from home, pick "Only remote jobs" below.', place: 'We could not find that place. Type a U.S. city and state, like "Dallas, TX", or a ZIP code.', pay: 'Type the pay as a number, or leave it empty.' };
  var FAILED = { gone: 'This job is no longer listed.', limit: 'This job is not one of your free jobs today.' }, GO = 'g-btn g-btn--go';
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; }
  function add(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.append(arguments[i]); return p; }
  function button(cls, words, f) { var b = el('button', cls, words); b.type = 'button'; if (f) b.addEventListener('click', f); return b; }
  function cap(t) { t = String(t); return t.charAt(0).toUpperCase() + t.slice(1); }
  function n(x) { return Number(x).toLocaleString('en-US'); }
  function many(x, one) { return n(x) + ' ' + (x === 1 ? one : one + 's'); }
  function money(v, unit) { return '$' + (unit === 'hour' && v % 1 ? v.toFixed(2) : n(Math.round(v))); }
  function pay(j) {
    if (!j.pay_unit || !(j.pay_min || j.pay_max)) return '';
    var a = j.pay_min, b = j.pay_max, u = j.pay_unit;
    return (a && b && a !== b ? money(a, u) + ' to ' + money(b, u) : a && !b ? 'From ' + money(a, u) : (b && !a ? 'Up to ' : '') + money(b || a, u)) + (u === 'year' ? ' a year' : u === 'hour' ? ' an hour' : ' a ' + u);
  }
  function ago(v) {
    var p = v.split('-'), d = new Date(+p[0], p[1] - 1, +p[2]), t = new Date(), days = Math.round((new Date(t.getFullYear(), t.getMonth(), t.getDate()) - d) / 86400000);
    return days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : days < 30 ? days + ' days ago' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  function posted(v) { var a = v && ago(v); return !a ? 'Date not given' : 'Posted ' + (/^[TY]/.test(a) ? a.toLowerCase() : a); }
  // the company's first letter on a colour of its own: the same company always has the same one. White on each of them reads (4.5 : 1 or more)
  var COLORS = ['#28548F', '#2B7550', '#A65A33', '#6A4C93', '#8A3B4A', '#A33C5B', '#24727F', '#3A5FC0'];
  function tile(name) { var t = String(name || ''), c = /[\p{L}\p{N}]/u.exec(t), h = 0; for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0; var e = el('span', 'g-tile jf-tile', c ? c[0].toUpperCase() : '?'); e.style.background = COLORS[h % COLORS.length]; e.setAttribute('aria-hidden', 'true'); return e; }
  function where(j) { return j.remote ? 'Remote' + (j.place ? ' (' + j.place + ')' : '') : j.place || ''; }
  // near + remote = all, over the whole search. Null: the server does not say it yet, or there is only one side to look at
  function sides(l) { var c = l.counts, f = function (x) { return typeof x === 'number' && x > 0; }; return c && f(c.near) && f(c.remote) && f(c.all) && l.prefs.remote !== 'no' && l.prefs.remote !== 'only' ? c : null; }
  function link(v) { try { var u = new URL(v); return u.protocol === 'https:' ? u.href : ''; } catch (e) { return ''; } }
  function out(cls, words, url) { var a = el('a', cls, words); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; }

  function mount(o) {
    var host = o.host, list = null, open = 0, jobs = {}, sort = 'best', adding = false, editing = false, turn = 0, seen = false, picked = {}, top = 0, wide = root.matchMedia(PHONE);
    var head = el('div', 'jf-head'), body = el('div', 'jf-body'), live = el('p', 'jf-live'); live.setAttribute('role', 'status'); host.replaceChildren(head, body, live);
    var phone = function () { return wide.matches; }, tells = { kind: true, shift: true };      // tells: which facts this server sends, so a waiting job keeps room for those only
    host.classList.add('jf');
    var KEEP = 'atsJobSide:' + (o.me || ''), side = 'all'; try { var kept = root.localStorage.getItem(KEEP); if (kept === 'near' || kept === 'remote') side = kept; } catch (e) {}      // All, Near you or Remote, as this person left it
    function query(page) { var q = { action: 'list', sort: sort }; if (side !== 'all') q.where = side; if (page) q.page = page; var busy_ = underWay(); if (busy_.length) q.not = busy_; return q; }
    // jobs they are applying to right now: the server leaves them out of the list and every number, like applied ones, for as long as it goes on
    function underWay() { var ap = o.apply && o.apply(); return ap && ap.feeds ? ap.feeds().sort(function (a, b) { return a - b; }) : []; }
    var wayWas = '';
    function sideOf(l) { return sides(l) && (l.where === 'near' || l.where === 'remote') ? l.where : 'all'; }

    async function ask(body) {
      var r = await o.ask(body); if (r && r.ok) return r;
      var e = new Error((r && r.why) || 'server'); e.why = r && r.why; throw e;
    }

    // ================================================================ loading, and what can go wrong
    function bones() {
      var g = el('div', 'jf-grid'), a = el('div', 'g-card jf-card jf-list'), b = el('div', 'g-card jf-card jf-one'); a.setAttribute('aria-hidden', 'true'); b.setAttribute('aria-hidden', 'true');
      if (document.documentElement.hasAttribute('data-pro')) a.append(el('i', 'jf-b jf-b--ways')); for (var i = 0; i < 6; i++) add(a, add(el('div', 'jf-bone'), el('i'), add(el('span'), el('i'), el('i'), el('i'))));
      add(b, add(el('div', 'jf-t'), el('i', 'jf-tile jf-b'), add(el('div', 'jf-t__w'), el('i', 'jf-b jf-b--h'), el('i', 'jf-b')))); add(b, waiting()); add(g, a, b); return g;
    }
    function waiting() { var w = el('div', 'jf-wait'); w.setAttribute('aria-hidden', 'true'); return add(w, el('i', 'jf-b jf-b--up'), add(el('div', 'jf-acts'), el('i', 'jf-b jf-b--btn'), el('i', 'jf-b jf-b--btn')), el('i', 'jf-b'), add(el('div', 'jf-acts'), el('i', 'jf-b jf-b--chip'), el('i', 'jf-b jf-b--chip'), el('i', 'jf-b jf-b--chip'))); }
    function signIn(to) { var a = el('a', GO, 'Sign in'); a.href = '/login.html?next=' + encodeURIComponent('/account.html' + to); return a; }
    function offline() { return root.navigator.onLine === false; }
    function box(title, words, buttons) { var c = el('section', 'g-card jf-card jf-say'); add(c, el('h2', '', title), el('p', '', words)); if (buttons) c.append(add(el('div', 'jf-acts'), buttons[0], buttons[1], buttons[2])); return c; }
    function broken(e) {
      if (e.why === 'off') { o.on(false); return; }
      head.replaceChildren(el('h1', '', 'Jobs for you'));
      if (e.why === 'sign-in') { return body.replaceChildren(box('You were signed out', 'Sign in again to see your jobs.', [signIn('#feed')])); }
      var off = offline();
      body.replaceChildren(box('The jobs did not load', off ? 'You are offline. Connect to the internet, then try again.' : e.why === 'often' ? 'That was a lot of searches in a short time. Wait half a minute, then try again.' : e.why === 'slow' || e.why === 'busy' ? 'The job list is very busy right now. Try again in a minute.' : 'The job list is not answering right now. The rest of your dashboard works. Try again in a few minutes.', [button(GO, 'Try again', function () { load(); })]));
    }
    async function load(calm) {      // calm: only the order changes, so everything stays on the page until the new list is here
      var mine = ++turn; seen = true; behind = false; wayWas = underWay().join(); body.setAttribute('aria-busy', 'true'); calm = calm === true && !!list && !!host.querySelector('.jf-side');
      if (!calm) host.classList.remove('is-job'); if (!calm) head.replaceChildren(add(el('div', 'jf-title'), el('h1', '', 'Jobs for you'), el('p', '', 'Looking for jobs that fit')), el('i', 'jf-b jf-b--btn')); if (!calm) body.replaceChildren(bones());
      var late = setTimeout(function () { if (!calm && mine === turn && head.querySelector('.jf-title p')) head.querySelector('.jf-title p').textContent = live.textContent = 'Still looking. Your first search can take some seconds, because every job is checked against your resume.'; }, 2500);
      try {
        for (var go = 0; ; go++) {
          var r = await ask(query()); if (mine !== turn) return;
          if (!r.checking) break;
          if (go > 30) throw Object.assign(new Error('slow'), { why: 'slow' });
          if (!calm) head.querySelector('.jf-title p').textContent = 'Checking ' + many(r.checking, 'job') + ' against your resume';
        }
        if (r.need === 'search') { list = null; o.on(true, 0); form(r.start || {}); return; }
        r.sorted = sort; r.asked = side;
        if (calm && list.asked !== side && !phone() && r.jobs.length && !r.jobs.some(function (j) { return j.id === open; })) { await Promise.race([fetchJob(r.jobs[0].id), new Promise(function (y) { setTimeout(y, 900); })]); if (mine !== turn) return; }      // the first job of this side comes with its list, not after it
        var turned = calm && list.asked !== side; list = r; editing = false; if (!calm) jobs = {}; if (!calm && open && !has(r, open)) { await bring(open); if (mine !== turn) return; if (!jobOf(open)) lostJob(open); } o.on(true, sides(r) ? r.counts.all : r.total); draw(calm, turned);
      } catch (e) {
        if (mine !== turn) return; if (!calm || e.why === 'off' || e.why === 'sign-in') return broken(e);
        sort = list.sorted; side = list.asked; remember(); draw(true); o.say(e.why === 'often' ? 'That was a lot of searches in a short time. Wait half a minute, then try again.' : 'The list did not change. Try again in a minute.');
      }
      finally { clearTimeout(late); if (mine === turn) { body.removeAttribute('aria-busy'); if (behind) renew(); } }
    }

    // ================================================================ a job they applied to leaves this list, and comes back when that is undone
    var out_ = {}, behind = false, instead = {}, left = [], wish = null;      // out_: rows of My jobs that are past Saved, as the server has them too. behind: the list here is older than that. instead: the job that opened in the place of one that left. left: said when this tab is looked at
    function past() { var now = {}, open_ = {}; if (!o.store) return now; o.store.unsaved().forEach(function (id) { open_[id] = 1; }); o.store.jobs().forEach(function (x) { if (open_[x.id] ? out_[x.id] : x.stage !== 'saved') now[x.id] = x; }); Object.keys(out_).forEach(function (id) { if (o.store.isLeaving(id)) now[id] = out_[id]; }); return now; }
    function moved() { var now = past(), a = Object.keys(now).sort().join(), same = a === Object.keys(out_).sort().join(), way = underWay().join(); out_ = now; if (way !== wayWas) { wayWas = way; same = false; } if (!same && list) { behind = true; renew(); } else if (list && !editing) marks(); }
    function has(l, id) { return l.jobs.some(function (j) { return j.id === id; }); }
    function low(t) { return String(t || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); }
    function rowFor(j, all, sure) { var d = jobs[j.id], url = link(j.url || '') || d && d.data && link(d.data.job.url); return all.filter(function (x) { return d && d.row === x.id || (url && x.url ? link(x.url) === url : !sure && low(x.company) === low(j.company) && low(x.title) === low(j.title)); })[0]; }
    async function renew() {      // the same pages again, from the server: numbers, order and free jobs are its answer, nothing is only hidden here
      if (!list || editing || adding || body.hasAttribute('aria-busy')) return; behind = false; var failed = false, mine = ++turn, old = list, next = null, pages = list.page || 0; body.setAttribute('aria-busy', 'true');
      try {
        for (var p = 0, go = 0; p <= pages;) {
          var r = await ask(query(p || undefined)); if (mine !== turn) return; if (r.need) throw new Error('need'); if (r.checking) { if (++go > 30) throw new Error('slow'); continue; }
          if (!next) next = r; else { r.jobs.forEach(function (j) { if (!has(next, j.id)) next.jobs.push(j); }); next.page = r.page; next.more = r.more; } p++; if (!(r.more > 0)) break;
        }
        next.sorted = sort; next.asked = side; var gone = old.jobs.filter(function (j) { return !has(next, j.id); }), went = Object.keys(out_).map(function (id) { return out_[id]; });
        gone.forEach(function (j, i) { var row = rowFor(j, went); if (row) left.push(row); else if (underWay().indexOf(j.id) < 0) return; for (var k = old.jobs.indexOf(j) + 1; k < old.jobs.length && !has(next, old.jobs[k].id); k++); instead[j.id] = k < old.jobs.length ? old.jobs[k].id : next.jobs.length ? next.jobs[next.jobs.length - 1].id : 0; });
        var to = open && !has(next, open) && instead[open] !== undefined ? instead[open] : open; if (wish) { if (wish.at !== open) wish = null; else if (has(next, wish.id)) { to = wish.id; delete instead[to]; wish = null; } else wish.at = to; }      // taken back: the job they were on opens again
        if (to && to !== open) { await Promise.race([fetchJob(to), new Promise(function (y) { setTimeout(y, 900); })]); if (mine !== turn) return; }
        var held = document.activeElement, at = held && host.contains(held) ? (held.closest('.jf-job') || { dataset: {} }).dataset.id || 'one' : '', moved_ = to !== open; list = next; o.on(true, sides(next) ? next.counts.all : next.total);
        if (moved_) { open = to; if (/^#feed\/\d/.test(root.location.hash)) root.history.replaceState(root.history.state, '', to ? '#feed/' + to : '#feed'); }
        draw(!moved_ && !phone()); if (at) { var f = host.querySelector(at === 'one' || moved_ ? '.jf-one h2' : '.jf-job[data-id="' + at + '"]'); if (f && (moved_ || at !== 'one')) f.focus({ preventScroll: true }); } tell();
      } catch (e) { behind = failed = true; if (e.why === 'off' || e.why === 'sign-in') broken(e); }      // not reached: the next look at this tab asks again
      finally { if (mine === turn) { body.removeAttribute('aria-busy'); if (behind && !failed) renew(); } }      // another job was marked meanwhile
    }
    function tell() {
      if (!left.length || !host.getClientRects().length) return; var x = left[left.length - 1], many_ = left.length > 1, id = x.id; left = [];
      o.say(many_ ? 'Your applied jobs are in Applications now.' : x.stage === 'closed' ? 'This job is in Applications now, under Closed.' : 'Applied. It\u2019s in Applications now.', [['See it', function () { root.location.hash = many_ ? '#jobs' : '#job/' + encodeURIComponent(id); }]]);
    }
    // a job they saved or started stays in the list and says so, with its next step
    function markOf(j) { var x = o.store && rowFor(j, o.store.jobs(), true), ap = o.apply && o.apply(), how = x && ap && ap.stand(x.id); return !x ? null : how ? el('span', 'jf-mine jf-mine--' + how.kind, how.word) : x.stage === 'saved' ? el('span', 'jf-mine', 'Saved') : null; }
    function marks() { host.querySelectorAll('.jf-job').forEach(function (b) { var j = list.jobs.filter(function (x) { return x.id === +b.dataset.id; })[0], was = b.querySelector('.jf-mine'), now = j && markOf(j); if ((was ? was.className + was.textContent : '') === (now ? now.className + now.textContent : '')) return; if (was) was.remove(); if (now) b.querySelector('.jf-when').append(now); }); }

    // one job by its address: from a link, or back from Tailor. The server decides if this person may see it
    async function bring(id) { await Promise.race([fetchJob(id), new Promise(function (y) { setTimeout(y, 6000); })]); return !!jobOf(id); }
    function lostJob(id) { var d = jobs[id], f = d && d.failed; open = 0; if (root.location.hash === '#feed/' + id) root.history.replaceState(root.history.state, '', '#feed'); if (f === 'gone' || f === 'limit') o.say(FAILED[f]); }
    function jobOf(id) { var d = jobs[id]; return (list ? list.jobs.filter(function (x) { return x.id === id; })[0] : null) || (d && d.data ? d.data.job : null); }      // one that is not on the pages loaded so far too
    function remember() { try { if (side === 'all') root.localStorage.removeItem(KEEP); else root.localStorage.setItem(KEEP, side); } catch (e) {} }
    async function more(btn) {      // the next page, under the last job
      if (adding || body.hasAttribute('aria-busy')) return; adding = true; btn.disabled = true; btn.textContent = 'Loading'; var had = list.jobs.length, mine = turn;
      try {
        for (var go = 0, r; go < 30; go++) { r = await ask(query((list.page || 0) + 1)); if (!r.checking) break; }
        if (mine !== turn || r.checking) return; if (sideOf(r) !== sideOf(list)) return load(true); var here = {}; list.jobs.forEach(function (j) { here[j.id] = 1; });
        list.page = r.page; list.more = r.more; list.jobs = list.jobs.concat(r.jobs.filter(function (j) { return !here[j.id]; })); draw(); var next = host.querySelectorAll('.jf-job')[had]; if (next) next.focus({ preventScroll: true });
      } catch (e) { btn.disabled = false; btn.textContent = 'Not loaded. Try again'; } finally { adding = false; if (behind) renew(); }
    }

    // ================================================================ what they look for
    function form(p) {
      var had = !!list; editing = true; if (had && body.hasAttribute('aria-busy')) { turn++; body.removeAttribute('aria-busy'); sort = list.sorted; side = list.asked; remember(); }      // a list still on its way may not close this form
      host.classList.remove('is-job');
      head.replaceChildren(el('h1', '', had ? 'What are you looking for?' : 'Find jobs that fit you'), el('p', '', had ? 'Your jobs change as soon as you save.' : 'Tell us once. We find open jobs and check each one against your resume.'));
      var f = el('form', 'g-card jf-card jf-form'), get = {}, no = ++form.n; f.noValidate = true;
      function field(name, label, input, hint) {
        var d = el('div', 'jf-field'), l = el('label', '', label), bad = el('p', 'jf-bad'); input.id = 'jf' + no + name; l.htmlFor = input.id; bad.id = input.id + 'bad'; bad.hidden = true; get[name] = input; input.bad = bad;
        return add(d, l, input, hint && el('p', 'jf-hint', hint), bad);
      }
      function text(v, ph, max) { var i = el('input'); i.type = 'text'; i.value = v || ''; i.placeholder = ph; i.maxLength = max; i.autocomplete = 'off'; return i; }
      function pick(items, v) { var s = el('select'); items.forEach(function (x) { var q = el('option', '', x[1]); q.value = x[0]; s.append(q); }); s.value = String(v); if (s.selectedIndex < 0) s.selectedIndex = 0; return s; }
      var place = text(p.place, 'Dallas, TX or 75201', 80), towns = el('datalist'); towns.id = 'jf' + no + 'towns'; place.setAttribute('list', towns.id);
      var amount = text(p.pay ? String(+p.pay) : '', 'Any', 12); amount.inputMode = 'decimal';
      add(f, field('title', 'Job title', text(p.title, 'store manager', 120), 'More than one? Put a comma between them.'),
        add(el('div', 'jf-two'), field('place', 'City or ZIP code', place), field('miles', 'How far', pick([[10, '10 miles'], [25, '25 miles'], [50, '50 miles'], [100, '100 miles']], p.miles || 25))),
        add(el('div', 'jf-two'), field('pay', 'Lowest pay (optional)', amount, 'Most jobs do not list their pay. Those still show.'), field('pay_unit', 'Paid by the', pick([['year', 'Year'], ['hour', 'Hour']], p.pay_unit || 'year'))),
        field('remote', 'Remote jobs', pick([['also', 'Show them too'], ['no', 'No remote jobs'], ['only', 'Only remote jobs']], p.remote || 'no')), towns);
      var go = el('button', GO, had ? 'Save and show jobs' : 'Show my jobs'), oops = el('p', 'jf-bad'); go.type = 'submit'; oops.hidden = true; oops.setAttribute('role', 'alert');
      add(f, oops, add(el('div', 'jf-acts'), go, had && button('jf-plain', 'Cancel', function () { editing = false; draw(); if (behind) renew(); var c = head.querySelector('.jf-change'); if (c) c.focus(); })));
      add(f, had ? add(el('p', 'jf-hint jf-keeps', 'We keep this search for your next visit. '), button('jobs-more jobs-more--in', 'Clear my search', clear)) : el('p', 'jf-hint jf-keeps', 'We keep your search for your next visit. You can change or clear it here at any time.'));
      function far() { var only = get.remote.value === 'only'; place.disabled = only; get.miles.disabled = only; } get.remote.addEventListener('change', far); far();
      var wait, last = ''; place.addEventListener('input', function () {
        clearTimeout(wait); var q = place.value.trim(); if (q.length < 2 || /^\d/.test(q) || q === last) return;
        wait = setTimeout(async function () { last = q; try { var r = await ask({ action: 'places', q: q }); if (place.value.trim() === q) towns.replaceChildren.apply(towns, r.places.map(function (x) { var i = el('option'); i.value = x; return i; })); } catch (e) {} }, 220);
      });
      function wrong(name, why) { ['title', 'place', 'pay'].forEach(function (k) { var i = get[k], on = k === name; i.bad.hidden = !on; i.bad.textContent = on ? WRONG[why || k] : ''; if (on) { i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', i.bad.id); i.focus(); } else { i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); } }); }
      f.addEventListener('submit', async function (e) {
        e.preventDefault(); if (go.disabled) return; oops.hidden = true;
        var raw = amount.value.replace(/[$,\s]/g, ''), m = /^(\d+(?:\.\d+)?)(k?)$/i.exec(raw);
        if (get.title.value.trim().length < 2) return wrong('title'); if (!place.disabled && !place.value.trim()) return wrong('place', 'nowhere'); if (raw && !(m && +m[1] > 0)) return wrong('pay'); wrong('');
        go.disabled = true; go.textContent = 'Saving';
        try {
          await ask({ action: 'save', prefs: { title: get.title.value, place: place.value, miles: +get.miles.value, pay: m ? m[1] * (m[2] ? 1000 : 1) : null, pay_unit: get.pay_unit.value, remote: get.remote.value } });
          open = 0; editing = false; live.textContent = 'Saved.'; load();
        } catch (x) { go.disabled = false; go.textContent = had ? 'Save and show jobs' : 'Show my jobs'; if (WRONG[x.why]) wrong(x.why); else { oops.textContent = x.why === 'sign-in' ? 'Not saved: you were signed out. Sign in again in another tab, then press the button again.' : 'Not saved. Try again in a minute.'; oops.hidden = false; } }
      });
      body.replaceChildren(f); if (had) get.title.focus();
    }
    form.n = 0;
    async function clear() {            // the server forgets the search; a press on Undo gives it back
      var b = this, was = list.prefs; b.disabled = true; b.textContent = 'Clearing';
      try { await ask({ action: 'forget' }); } catch (e) { b.disabled = false; b.textContent = 'Clear my search'; return o.say('Your search was not cleared. Try again in a minute.'); }
      open = 0; editing = false; list = null; await load(); var first = host.querySelector('.jf-form input'); if (first) first.focus();
      o.say('Your search is cleared.', [['Undo', async function () { try { await ask({ action: 'save', prefs: was }); editing = false; load(); } catch (e) { o.say('Your search did not come back. Type it again.'); } }]]);
    }
    async function widen(change) {      // one press on "50 miles" or "remote too"
      body.setAttribute('aria-busy', 'true');
      try { await ask({ action: 'save', prefs: Object.assign({}, list.prefs, change) }); open = 0; load(); } catch (e) { body.removeAttribute('aria-busy'); o.say('Your search was not changed. Try again in a minute.'); }
    }
    function wider(p, cls) { var to = p.miles < 25 ? 25 : p.miles < 50 ? 50 : 100; return p.remote === 'only' || p.miles >= 100 ? null : button(cls, 'Look within ' + to + ' miles', function () { widen({ miles: to }); }); }

    // ================================================================ the list
    // what they look for, in one line under the number, and the way to change it
    function chips(p) {
      var t = p.title.split(/\s*[,;/]\s*/).filter(Boolean), first = t[0] || p.title, say = cap(first) + (t.length > 1 ? ' and ' + (t.length - 1) + ' more' : '') + (p.remote === 'only' ? ', remote only' : ', within ' + p.miles + ' miles of ' + p.place + (p.remote === 'also' ? ', and remote jobs' : ''));
      return el('p', 'jf-chips', say + (p.pay ? ', ' + money(+p.pay, p.pay_unit) + (p.pay_unit === 'hour' ? ' an hour' : ' a year') + ' or more' : ''));
    }
    function change() { return button('g-btn jf-change', 'Change search', function () { form(list.prefs); }); }
    // other titles, when we did not understand the words or found nothing: one tap looks for that one instead
    function offers(list_) { if (!Array.isArray(list_) || !list_.length) return null; var d = el('div', 'jf-offer'); d.setAttribute('role', 'group'); d.setAttribute('aria-label', 'Other job titles'); list_.slice(0, 5).forEach(function (t) { d.append(button('g-btn', String(t), function () { widen({ title: String(t) }); })); }); return d; }
    function away(j) { if (j.remote) return ''; if (typeof j.miles === 'number' && j.miles >= 0) return j.miles < 1 ? 'under a mile away' : many(Math.round(j.miles), 'mile') + ' away'; return j.far > 0 ? many(Math.round(j.far), 'mile') + ' away' : ''; }
    // the match number, when the server gives one: words, number and a thin bar, so it reads without the colour too. Without it the count stands there as before
    function pctOf(x) { return x && typeof x.pct === 'number' && x.pct >= 0 && x.pct <= 100 ? Math.round(x.pct) : null; }
    function step(p) { return p >= 70 ? ['strong', 'Strong match'] : p >= 40 ? ['fair', 'Fair match'] : ['low', 'Low match']; }
    // the ring: the number the server gives, or the plain count when it gives none. The words are there for everybody who does not see the colour
    function ring(x, big) {
      var p = pctOf(x), have = Array.isArray(x.have) ? x.have.length : x.have, e, words; if (p === null && !(x.total > 0 && typeof have === 'number')) return null;
      var how = p !== null ? step(p) : [have / x.total >= .75 ? 'strong' : 'fair']; words = p !== null ? how[1] : 'matched';
      e = el('span', 'g-ring jf-ring jf-ring--' + how[0]); e.style.setProperty('--p', p !== null ? p : Math.round(have / x.total * 100)); if (p !== null) add(e, el('span', 'jf-sr', words + ' '), p + '%'); else { var seen = el('span', '', have + '/' + x.total); seen.setAttribute('aria-hidden', 'true'); add(e, seen, el('span', 'jf-sr', have + ' of ' + x.total + ' matched')); }
      if (!big) return e; var cap = el('span', 'jf-cap', words); cap.setAttribute('aria-hidden', 'true'); return add(el('div', 'jf-score'), e, cap);
    }
    // only what is quoted as the posting's own words, never a verdict about the person
    function reasons(m) { var l = [].concat(Array.isArray(m.gaps) ? m.gaps.map(function (g) { return g && g.text; }) : [], Array.isArray(m.unsure) ? m.unsure : []).filter(function (t) { return typeof t === 'string' && /^From the posting: \S/.test(t); }).slice(0, 3); if (!l.length) return null; var u = el('ul', 'jf-why'); l.forEach(function (t) { u.append(el('li', '', t)); }); return u; }
    function rowOf(j) {
      var b = button('jf-job', null, function () { choose(j.id, true); }), w = el('span', 'jf-job__w'), at = [where(j), away(j)].filter(Boolean).join(', '); b.dataset.id = j.id; if (!phone()) b.setAttribute('aria-current', j.id === open ? 'true' : 'false');
      add(w, el('b', '', j.title), el('span', 'jf-who', j.company), at && el('span', 'jf-at', at),
        add(el('span', 'jf-when'), el('span', 'jf-paid' + (pay(j) ? ' jf-pay' : ''), pay(j) || 'Pay not listed'), el('span', '', posted(j.posted) + (j.few ? '. Few details in this posting' : '') + (j.near === true ? '. Similar job' : '') + (j.level ? (j.level === 'lower' ? '. Below' : '. Above') + ' the level you look for' : '') + (j.other ? '. From your earlier search today' : '')), markOf(j)));
      return add(b, tile(j.company), w, ring(j));
    }
    // a row of buttons, one pressed. The page stays as it is until the new list is here
    function choice(cls, label, all, on, press) {
      var g = el('div', cls); g.setAttribute('role', 'group'); g.setAttribute('aria-label', label);
      all.forEach(function (x) {
        var b = button('', x[1], function () {
          if (b.getAttribute('aria-pressed') === 'true') return; press(x[0]); g.querySelectorAll('button').forEach(function (e) { e.setAttribute('aria-pressed', String(e === b)); });
          load(true).then(function () { var q = host.querySelector('.' + cls + ' [aria-pressed=true]'), at = document.activeElement; if (q && (!at || at === document.body)) q.focus({ preventScroll: true }); });
        });
        if (x[2] !== undefined) b.append(' ', el('span', '', n(x[2]))); b.setAttribute('aria-pressed', String(x[0] === on)); g.append(b);
      }); return g;
    }
    function draw(calm, turned) {
      if (!list || editing) return; host.classList.remove('is-job');
      var l = list, p = l.prefs, shown = l.jobs, wrap = el('div', 'jf-title'), two = sides(l), at = sideOf(l);
      add(wrap, el('h1', '', l.total ? (at === 'remote' ? many(l.total, 'remote job') + ' for you' : many(l.total, 'job') + (at === 'near' ? ' near you' : ' for you')) : 'No jobs fit yet'), chips(p));
      head.replaceChildren(wrap, change()); if (l.note && at === 'all') head.append(el('p', 'jf-note', l.note)); var offer = offers(l.offer); if (offer && shown.length) head.append(offer);
      if (!shown.length && !l.loaded_at) { head.replaceChildren(add(el('div', 'jf-title'), el('h1', '', 'Jobs for you'), chips(p)), change()); body.replaceChildren(box('The job list is being filled', 'Your search is saved. Look again in an hour.', [button(GO, 'Look again', function () { load(); })])); return; }
      if (!shown.length && !l.pro && l.total > 0 && (!two || at === 'all')) {      // free: today's jobs are used up, by applying to them
        body.replaceChildren(box('That was your last free job today', 'New ones come tomorrow. ' + many(l.total, 'more job') + (l.total === 1 ? ' fits' : ' fit') + ' your search, and Pro shows them all.', [button(GO, PRO, o.plan)])); return;
      }
      if (!shown.length && !two) {
        body.replaceChildren(box('Nothing fits this search right now', l.note ? '' : 'A wider area finds more.', [wider(p, GO), p.remote === 'no' && button('g-btn', 'Show remote jobs too', function () { widen({ remote: 'also' }); }), button('g-btn', 'Change my search', function () { form(p); })])); if (offer) body.querySelector('.jf-say p').after(offer); return;
      }
      var was = open, here_ = !!open && (has(l, open) || !turned && !!jobOf(open)), stay = calm === true && !turned && !phone() && !!open; if (!stay && !here_) open = phone() || !shown.length ? 0 : shown[0].id;
      var g = el('div', 'jf-grid' + (phone() && open ? ' is-one' : '')), col = el('div', 'jf-side'), card = el('div', 'g-card jf-card jf-list'), one = el('section', 'g-card jf-card jf-one'); one.setAttribute('aria-label', 'The job you picked'); host.classList.toggle('is-job', phone() && !!open);      // a phone shows the job alone, from its top
      if (!l.resumes.length) { var a = el('a', 'g-btn', 'Add my resume'); a.href = '/tailor/'; a.className = GO; col.append(add(el('div', 'g-card jf-card jf-few'), el('b', '', 'No saved resume yet'), el('p', '', 'Save one and every job here shows what you already have for it.'), a)); }
      var ways = el('div', 'jf-ways'); if (l.pro && l.resumes.length) {
        ways.append(choice('jf-sort', 'Sort the jobs', [['best', 'Best match'], ['new', 'Newest']], sort, function (v) { sort = v; }));
      }
      if (two) ways.append(choice('jf-where', 'Where the jobs are', [['all', 'All', two.all], ['near', 'Near you', two.near], ['remote', 'Remote', two.remote]], at, function (v) { side = v; remember(); }));
      if (ways.firstChild) card.append(ways);
      if (!shown.length) card.append(el('p', 'jf-end', (l.pro ? 'No job here right now' : 'None of your free jobs today is ' + (at === 'remote' ? 'remote' : 'near you')) + '.'));
      shown.forEach(function (j) { card.append(rowOf(j)); });
      if (l.pro && l.more > 0) card.append(button('jf-more', 'Show more (' + n(l.more) + ' left)', function () { more(this); }));
      if (!l.pro && l.more > 0) card.append(add(el('div', 'jf-lock'), el('b', '', n(l.more) + ' more ' + (l.more === 1 ? 'job fits' : 'jobs fit') + ' your search'), el('p', '', shown.length < l.free && at === 'all' ? 'New free jobs come tomorrow. Pro shows them all.' : 'Free shows ' + l.free + ' a day. Pro shows them all.'), button(GO, PRO, o.plan)));
      else if ((!l.note || at === 'near') && at !== 'remote' && l.total <= 3) card.append(add(el('div', 'jf-few'), el('b', '', 'Only ' + many(l.total, 'job') + (at === 'near' ? ' near you' : l.total === 1 ? ' fits' : ' fit') + ' right now'), wider(p, 'g-btn')));
      col.append(card); var old = calm === true && was === open && host.querySelector('.jf-side'); if (old) { old.replaceWith(col); return; }      // the job being read is not drawn again
      add(g, col, one); if (!shown.length) one.append(el('p', 'jf-count', l.pro ? 'Press All to see your jobs.' : 'Press All to see your free jobs of today.')); body.replaceChildren(g); if (open) detail(one, open, true);
    }

    // ================================================================ one job
    function choose(id) {
      if (phone()) { top = root.scrollY; root.location.hash = '#feed/' + id; return; }
      open = id; host.querySelectorAll('.jf-job').forEach(function (b) { b.setAttribute('aria-current', +b.dataset.id === id ? 'true' : 'false'); }); if (/^#feed\/\d/.test(root.location.hash)) address(id);
      var one = host.querySelector('.jf-one'), j = jobOf(id); detail(one, id, true); one.scrollTop = 0; if (one.getBoundingClientRect().top < 0) one.scrollIntoView({ block: 'start' }); live.textContent = j.title + ', ' + j.company + ' is open.';
    }
    function address(id) { if (root.location.hash !== '#feed/' + id) root.history.replaceState(root.history.state, '', '#feed/' + id); }
    function tags(title, items, cls) {
      if (!items.length) return null; var u = el('ul'), more = items.length > 14 ? items.length - 12 : 0;
      items.forEach(function (s, i) { var li = el('li', 'g-chip' + (cls ? ' ' + cls : ''), cap(s)); if (more && i >= 12) li.hidden = true; u.append(li); });
      if (more) { var li = el('li', 'jf-moretags'), b = button('', more + ' more', function () { u.querySelectorAll('[hidden]').forEach(function (x) { x.hidden = false; }); li.remove(); }); li.append(b); u.append(li); }
      return add(el('div', 'jf-tags'), el('h3', '', title), u);
    }
    // fresh: this job was just opened, so it comes in softly. Without it (another resume, a saved job) nothing moves
    function detail(one, id, fresh) {
      var j = jobOf(id); if (!j) return; var d = jobs[id], r = d && d.data, soft = fresh ? ' jf-in' : '', h = el('h2', j.title.length > 60 ? 'jf-long' : '', j.title), use = r && resumeFor(j, r), m = use ? r.matches.filter(function (x) { return x.resume === use; })[0] : null, place = where(j); h.tabIndex = -1;
      one.replaceChildren(); if (phone()) one.append(add(el('div', 'jf-top'), button('jf-back', 'All jobs', function () { root.location.hash = '#feed'; })));
      one.append(add(el('div', 'jf-t' + soft), tile(j.company), add(el('div', 'jf-t__w'), h, el('p', 'jf-sub', [j.company, place].filter(Boolean).join(', '))), ring(m || j, true)));
      if (d && d.failed) {
        one.removeAttribute('aria-busy'); var out_of = FAILED[d.failed], in_ = d.failed === 'sign-in';
        one.append(add(el('div', 'jf-part'), el('p', '', out_of || (in_ ? 'You were signed out. Sign in again to see this job.' : offline() ? 'You are offline. Connect to the internet, then try again.' : 'This job did not load.')), out_of ? null : in_ ? signIn('#feed/' + id) : button('g-btn', 'Try again', function () { delete jobs[id]; detail(one, id); }))); return;
      }
      one.append(facts(j, r, m, soft));
      if (r) return whole(one, j, r, m, use, soft);
      one.append(waiting()); one.setAttribute('aria-busy', 'true'); if (d && d.shown) return; fetchJob(id); jobs[id].shown = true;
      var mine = jobs[id], late = setTimeout(function () { if (open === id && jobs[id] === mine && one.isConnected && one.hasAttribute('aria-busy')) one.querySelector('.jf-wait').prepend(el('p', 'jf-count', live.textContent = 'Still loading this job.')); }, 4000);
      mine.coming.then(function () { clearTimeout(late); var now = host.querySelector('.jf-one'); if (now && open === id && !editing) { var at = now.contains(document.activeElement) && document.activeElement.className; detail(now, id); if (at !== false) { var f = now.querySelector(at === 'jf-back' ? '.jf-back' : 'h2'); if (f) f.focus({ preventScroll: true }); } } });
    }
    // the resume this job is looked at with: the one they picked, the one made for this job, or the best of the server
    function madeFor(j, r) {
      var have = saved(link(r.job.url)), x = have && have.resumeId && o.resumes().filter(function (q) { return q.id === have.resumeId; })[0]; if (!x || !r.matches.some(function (m) { return m.resume === x.id; })) return '';
      var a = low(x.target_role), b = low(j.title), c = low(r.job.original); return x.target_company && low(x.target_company) === low(j.company) && a && [b, c].some(function (t) { return t && ((' ' + t + ' ').indexOf(' ' + a + ' ') >= 0 || (' ' + a + ' ').indexOf(' ' + t + ' ') >= 0); }) ? x.id : '';
    }
    function resumeFor(j, r) { return picked[j.id] || madeFor(j, r) || r.best; }
    function fetchJob(id) {
      if (jobs[id]) return jobs[id].coming || Promise.resolve(); var all = jobs; all[id] = {};
      return (all[id].coming = ask({ action: 'job', id: id }).then(function (r) { all[id] = { data: r }; }, function (e) { all[id] = { failed: e.why || 'server' }; }));
    }
    function whole(one, j, r, m, use, soft) {
      one.removeAttribute('aria-busy'); tells = { kind: 'kind' in r.job, shift: 'shift' in r.job };
      var id = j.id, url = link(r.job.url), part = el('div', 'jf-know' + soft);
      if (r.job.state === 'closed') one.append(add(el('div', 'jf-closed'), el('b', '', 'This job has closed'), el('p', '', 'The company has taken it down.' + (list.pro ? '' : ' It does not count as one of your free jobs.')), button('g-btn', 'Show my list again', function () { root.location.hash = '#feed'; open = 0; load(); })));
      else one.append(actions(j, r, url, use));
      if (m) part.append(which(one, j, r, use)); var why = m && pctOf(m) !== null && reasons(m); if (why) part.append(why);
      if (m && m.total) add(part, tags('You have', m.have, ''), asksFor(m));
      else if (!m && r.asks && r.asks.length) part.append(tags('What this job asks for', r.asks, 'jf-chip'));
      else part.append(add(el('div', 'jf-tags'), el('h3', '', 'Few details in this posting'), el('p', '', 'It names no skills, licenses or years we can check. Read the full posting before you decide.')));
      one.append(part);
    }
    // plain facts, only from what the server sent. A posting that leaves one out: "Not listed". A fact this server does not send at all is not mentioned
    function facts(j, r, m, soft) {
      var q = r ? r.job : j, all = m ? m.have.concat(m.near, m.miss) : r && r.asks, years = all && all.filter(function (x) { return /\b(year|yr)s?\b/i.test(x); })[0], paper = all && all.filter(function (x) { return /licen[sc]e|certifi/i.test(x); })[0], NONE = 'Not listed', WAIT = {}, d = el('dl', 'jf-facts' + soft);
      var miles = [q.miles, j.miles, j.far > 0 ? j.far : null].filter(function (x) { return typeof x === 'number' && x >= 0; })[0];
      [['Pay', pay(j) || NONE], ['Hours', r ? 'kind' in q && (q.kind || NONE) : tells.kind && WAIT], ['Shift', r ? 'shift' in q && (q.shift || NONE) : tells.shift && WAIT], ['Experience', r ? all && (years ? cap(years) : NONE) : WAIT],
        ['Distance', j.remote ? 'Remote' : miles !== undefined ? (miles < 1 ? 'Under a mile' : 'About ' + many(Math.round(miles), 'mile')) : j.place ? '' : NONE], ['Posted', j.posted ? ago(j.posted) : NONE], ['License', paper]]
        .forEach(function (x) { if (x[1]) d.append(add(el('div'), el('dt', '', x[0]), x[1] === WAIT ? add(el('dd'), el('i', 'jf-b')) : el('dd', x[1] === NONE ? 'jf-nl' : '', String(x[1])))); });
      return d;
    }
    function which(one, j, r, use) {      // which resume this is checked against, and another one instead
      var s = el('select'), l = el('label', '', 'Checked against'), rows = o.resumes(), w = el('div', 'jf-resume'); s.id = 'jfResume'; l.htmlFor = s.id;
      rows.forEach(function (x) { var got = r.matches.filter(function (q) { return q.resume === x.id; })[0], q = el('option', '', o.nameOf(x) + (pctOf(got) !== null ? ' (' + pctOf(got) + '%)' : got && got.total ? ' (' + got.have.length + ' of ' + got.total + ')' : '')); q.value = x.id; s.append(q); });
      s.value = use; s.addEventListener('change', function () { swap(one, j, r, s.value); }); return add(w, l, s, el('span', 'jf-count'));
    }
    // ---- what they also ask for, and the person's own word on it. It is kept in this browser, under this person, and goes nowhere: no resume, no order, no company
    var OWN = 'atsJobOwn:' + (o.me || ''), own = {};
    try { Object.keys(root.localStorage).forEach(function (k) { if (/^atsJobOwn:/.test(k) && k !== OWN) root.localStorage.removeItem(k); }); own = JSON.parse(root.localStorage.getItem(OWN) || '{}') || {}; } catch (e) { own = {}; }
    root.addEventListener('pagehide', function () { try { if (!root.localStorage.getItem('sb-jjiizicwjldusuteffnb-auth-token')) root.localStorage.removeItem(OWN); } catch (e) {} });      // signed out: it does not stay behind
    function ownSay(label, text) {
      var k = low(label), was = own[k]; if (text) own[k] = { text: text, at: Date.now() }; else delete own[k];
      try { if (Object.keys(own).length) root.localStorage.setItem(OWN, JSON.stringify(own)); else root.localStorage.removeItem(OWN); return true; } catch (e) { if (was) own[k] = was; else delete own[k]; return false; }
    }
    function asksFor(m) {
      var all = m.miss.map(function (t) { return [t]; }).concat(m.near.map(function (t) { return [t, true]; })); if (!all.length) return null;
      var box_ = el('div', 'jf-tags jf-asks'), ul = el('ul'), note = el('p', 'jf-small', 'Your own answers stay in this browser. They are not on your resume, and we never add them by ourselves.');
      function tell() { note.hidden = !ul.querySelector('.is-said, form'); }
      function draw_(li, label, near, focus) {
        var said = own[low(label)]; li.className = said ? 'is-said' : ''; var chip = el('span', 'g-chip ' + (said ? 'jf-chip' : near ? 'jf-chip--near' : 'g-chip--no'), cap(label)), b = button('g-btn jf-did', said ? 'Change' : 'I have done this', function () { ask_(li, label, near); }); b.setAttribute('aria-label', (said ? 'Change your answer: ' : 'I have done this: ') + label);
        li.replaceChildren(chip); add(li, said ? el('span', 'jf-own', 'You said: ' + said.text) : near ? el('span', 'jf-own', 'Not clear on your resume') : null, b); tell(); if (focus) b.focus({ preventScroll: true });
      }
      function ask_(li, label, near) {
        var f = el('form', 'jf-ask'), i = el('input'), l = el('label', '', 'Where and when did you do this?'), bad = el('p', 'jf-bad'), said = own[low(label)], n_ = ++asksFor.n, line = el('div', 'jf-ask__line'), ok = el('button', 'g-btn', 'Keep'); ok.type = 'submit'; f.noValidate = true;
        i.type = 'text'; i.id = 'jfOwn' + n_; i.maxLength = 160; i.autocomplete = 'off'; i.placeholder = 'Brightline, 2021 to 2023'; i.value = said ? said.text : ''; l.htmlFor = i.id; bad.id = i.id + 'bad'; bad.hidden = true;
        add(line, i, ok, button('g-btn', 'Cancel', function () { draw_(li, label, near, true); }), said && button('g-btn', 'Remove', function () { if (!ownSay(label, '')) return no(LOST); draw_(li, label, near, true); live.textContent = 'Your answer is removed.'; }));
        var LOST = 'This browser does not let us keep it.'; function no(words) { bad.textContent = words; bad.hidden = false; i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', bad.id); i.focus(); }
        f.addEventListener('submit', function (e) { e.preventDefault(); var t = i.value.replace(/\s+/g, ' ').trim(); if (t.length < 2) return no('Type where and when, like "Brightline, 2021 to 2023".'); if (!ownSay(label, t)) return no(LOST); draw_(li, label, near, true); live.textContent = 'Kept. It is not on your resume.'; });
        f.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); draw_(li, label, near, true); } });
        li.className = 'is-asking'; li.replaceChildren(el('span', 'g-chip ' + (near ? 'jf-chip--near' : 'g-chip--no'), cap(label)), add(f, l, line, bad)); tell(); i.focus({ preventScroll: true });
      }
      all.forEach(function (x, i) { var li = el('li'); draw_(li, x[0], x[1]); if (all.length > 8 && i >= 6) li.hidden = true; ul.append(li); }); add(box_, el('h3', '', 'They also ask for'), ul);
      if (all.length > 8) box_.append(button('jf-plain', 'Show ' + (all.length - 6) + ' more', function () { var first = ul.querySelector('[hidden]'); ul.querySelectorAll('[hidden]').forEach(function (x) { x.hidden = false; }); this.remove(); first.querySelector('button').focus({ preventScroll: true }); }));
      tell(); return add(box_, note);
    }
    asksFor.n = 0;
    async function swap(one, j, r, to) {
      if (!r.matches.some(function (m) { return m.resume === to; })) {
        var s = one.querySelector('#jfResume'), now = one.querySelector('.jf-score'); s.disabled = true; if (now) now.replaceChildren(add(el('span', 'g-ring jf-ring is-wait'), el('span', 'jf-sr', 'Checking this resume')), el('span', 'jf-cap', 'Checking')); one.querySelector('.jf-resume .jf-count').textContent = 'Checking this resume'; one.querySelectorAll('.jf-know .jf-tags, .jf-know .jf-why').forEach(function (x) { x.classList.add('is-old'); });
        try { var a = await ask({ action: 'check', id: j.id, resume: to }); r.matches.push(a.match); } catch (e) { o.say(e.why === 'resume' ? 'That resume has no text to check.' : 'That resume was not checked. Try again.'); if (open === j.id) detail(host.querySelector('.jf-one'), j.id); return; }
      }
      picked[j.id] = to; if (open === j.id) { detail(host.querySelector('.jf-one'), j.id); var q = host.querySelector('#jfResume'); if (q) q.focus(); }
    }

    // ================================================================ save, tailor, open the company's page
    function saved(url) { return o.store && o.store.jobs().filter(function (x) { return x.url && link(x.url) === url; })[0]; }
    function needs(j) { var d = jobs[j.id]; return d.words ? Promise.resolve(d.words) : ask({ action: 'needs', id: j.id }).then(function (a) { return d.words = a; }); }
    async function keep(j, url, resume) {        // one row in My jobs, made once
      var have = saved(url); if (have) return have.id;
      if (jobs[j.id].row && o.store.get(jobs[j.id].row)) return jobs[j.id].row;      // taken out again (Undo, or in My jobs): a new row
      var words = await needs(j), id = o.store.newId(); if (saved(url)) return saved(url).id;
      await o.store.add(id, { title: jobs[j.id].data.job.original || j.title, company: j.company, url: url, posting: words.needs, stage: 'saved', resumeId: resume || '' }); jobs[j.id].row = id; return id;
    }
    function standing(url, have) { var ap = o.apply && o.apply(); return (ap && have && url && o.store && ap.takes(url) && ap.stand(have.id)) || null; }
    function nowOf(ap, how, have) { return JSON.stringify(o.offer ? o.offer() : 0) + !!ap + (how ? how.word : '') + (have ? have.stage : '') + (ap && ap.allowed ? ap.allowed() : 0); }
    // what tailoring costs this person, from the numbers their dashboard already has. Unknown (the plan did not load): nothing is said about it
    function deal() {
      var x = o.offer && o.offer(), price = (/\$\d+(\.\d\d)?/.exec(o.price()) || [])[0];
      return !x ? { line: '', word: '' } : x.kind === 'pro' ? { line: 'Included in your plan. ' + n(x.left) + ' left this month.' } : x.kind === 'pack' ? { line: 'Uses 1 of your ' + n(x.left) + ' left.' } : { line: price + ', one time. PDF and Word.', price: price };
    }
    // the real numbers, and a sensible line without them
    function fits(r, m) {
      var t = m ? m.total : 0, h = m ? m.have.length : 0, asks = r.asks ? r.asks.length : 0;
      if (!m) return (asks ? 'They ask for ' + many(asks, 'thing') + '. ' : '') + 'Add your resume, and what you have for this job goes up top, in their words.';
      if (!t) return 'Their posting gives few details. We put what fits this job up top.';
      if (!h) return 'They ask for ' + many(t, 'thing') + ' and your resume shows none of them yet. We only use what you have really done.';
      return 'They ask for ' + many(t, 'thing') + ' and you have ' + (h < t ? n(h) : t === 1 ? 'it' : 'all of them') + '. We put ' + (h === 1 ? 'that' : 'those') + ' up top, in their words.';
    }
    function actions(j, r, url, resume) {
      var bar = el('div', 'jf-bar'), up = el('div', 'jf-up'), words = el('div', 'jf-up__w'), acts = el('div', 'jf-acts'), under = el('div', 'jf-under'), have = saved(url), m = r.matches.filter(function (x) { return x.resume === resume; })[0], made = !!resume && madeFor(j, r) === resume, d = deal();
      function busy(b, say, f) { return async function () { if (b.disabled) return; var was = b.textContent; b.style.minWidth = b.offsetWidth + 'px'; b.disabled = true; b.textContent = say; try { await f(); } catch (e) { o.say(offline() ? 'You are offline. Connect to the internet, then try again.' : 'That did not work. Try again.'); } b.disabled = false; b.textContent = was; b.style.minWidth = ''; }; }
      // applying from here (assets/apply.js): only for accounts that can, and only where our server fills in the form. Without it no word about it
      var ap = o.apply && o.apply(), at = ap && url && ap.takes(url) && o.store ? url : '', how = standing(url, have), can = !!(at && !how && (!have || have.stage === 'saved') && resume), start = null, agree;
      if (can) {
        start = button(made ? GO : 'g-btn jf-asis', made ? 'Apply with my tailored resume' : 'Apply with my resume as it is'); agree = ap.agree && ap.agree({ company: j.company });
        start.addEventListener('click', busy(start, 'Adding', async function () { var after = function () { onto(j.id); }; if (await ap.press({ agree: agree, fresh: !have, after: after, feed: j.id, title: r.job.original || j.title, company: j.company, place: where(j), pay: pay(j), url: url, resume: resume, row: function () { return keep(j, url, resume); } }) === true) after(); }));
        var mine = el('a', '', 'My answers'); mine.href = '#answers'; under.append(add(el('p', 'jf-small jf-kept'), 'We fill in the form with your resume and ', mine, agree ? '.' : '. You press Send.')); if (agree) under.prepend(agree);
      }
      // to the Tailor page with this job; its way back leads to this very job (assets/from-dash.js takes the address of the page they left)
      var tailor = button(made ? 'g-btn' : GO, made ? 'Tailor again' + o.price() : d.price ? 'Tailor it for ' + d.price : can ? 'Tailor and apply' : 'Tailor my resume');
      tailor.addEventListener('click', busy(tailor, 'Opening', async function () {
        address(j.id); if (o.store && url) { var id = await keep(j, url, resume); await o.tailor({ job: o.store.get(id), posting: (await needs(j)).posting, resume: resume || undefined }); } else await o.tailor({ posting: (await needs(j)).posting, resume: resume || undefined });
      }));
      if (how) { add(words, el('b', '', 'Your application'), el('p', '', how.word)); add(up, words, button(GO, how.kind === 'you' ? 'Finish applying' : 'See how it stands', function () { ap.open(have.id); })); }
      else if (made) { add(words, el('b', '', 'Your resume is tailored to this job'), el('p', '', m && m.total ? 'It shows ' + n(m.have.length) + ' of the ' + many(m.total, 'thing') + ' they ask for.' : 'It is under Resumes too.')); add(up, words, start); }
      else { add(words, el('b', '', 'Tailor it to this job'), el('p', '', fits(r, m)), d.line && el('small', '', d.line)); add(up, words, tailor); }
      var save = null; if (o.store && url && !have) { save = button('g-btn', 'Save'); save.addEventListener('click', busy(save, 'Saving', async function () { await keep(j, url, resume); marks(); rebar(j.id); var a = host.querySelector('.jf-saved'); if (a) a.focus({ preventScroll: true }); live.textContent = 'Saved to Applications.'; })); }
      else if (have) { save = el('a', 'g-btn jf-saved', have.stage === 'saved' ? 'Saved' : 'In Applications'); save.href = '#job/' + encodeURIComponent(have.id); save.setAttribute('aria-label', (have.stage === 'saved' ? 'Saved. ' : '') + 'See this job in Applications'); }
      add(acts, made || how ? null : start, made && !how ? tailor : null, save, url ? out('g-btn', 'Full posting', url) : null);
      if (url && r.job.state === 'unknown') under.append(el('p', 'jf-small', 'We could not check if this job is still open. The full posting says so.'));
      bar.dataset.now = nowOf(ap, how, have); return add(bar, up, acts, under.firstChild ? under : null);
    }
    // the buttons again, when something about them changed. The rest of the job stays where it is
    function rebar(id) {
      var one = host.querySelector('.jf-one'), bar = one && one.querySelector('.jf-bar'), d = jobs[id], j = open === id && d && d.data && jobOf(id); if (!bar || !j || d.data.job.state === 'closed') return;
      var was = bar.contains(document.activeElement), next = actions(j, d.data, link(d.data.job.url), resumeFor(j, d.data)); bar.replaceWith(next); if (was) { var f = next.querySelector('button, a'); if (f) f.focus({ preventScroll: true }); }
    }
    // after Apply: the job stays in the list with how it stands, and the next one opens
    function onto(id) {
      if (open !== id || !list || editing || !host.getClientRects().length) return; var i = list.jobs.findIndex(function (x) { return x.id === id; }), to = list.jobs.slice(i + 1).filter(function (x) { return !markOf(x); })[0]; if (!to) return;
      if (phone()) { root.history.replaceState(root.history.state, '', '#feed/' + to.id); open = to.id; draw(); root.scrollTo(0, 0); } else choose(to.id);
      var h = host.querySelector('.jf-one h2'); if (h) h.focus({ preventScroll: true });
    }
    out_ = past(); wide.addEventListener('change', function () { if (!editing) draw(); });

    return {
      show: function (id) {
        id = +id || 0; var was = open; for (var hop = 0; list && id && !has(list, id) && instead[id] !== undefined && hop < 50; hop++) id = instead[id];
        if (/^#feed\/\d/.test(root.location.hash) && root.location.hash !== '#feed/' + id && instead[+root.location.hash.slice(6)] !== undefined) root.history.replaceState(root.history.state, '', id ? '#feed/' + id : '#feed'); setTimeout(tell); if (seen && behind) renew();
        if (!seen) { open = id; load(); return; }
        if (!list || editing) return;
        if (id && !jobOf(id)) { bring(id).then(function (g) { if (root.location.hash !== '#feed/' + id || !list || editing) return; if (!g) return lostJob(id); open = id; draw(); if (phone()) root.scrollTo(0, 0); }); return; }      // not on the pages loaded so far
        if (!phone()) { if (id && id !== open) { open = id; draw(); } return; }
        if (id === was) return; open = id; draw();
        if (id) { root.scrollTo(0, 0); var h = host.querySelector('.jf-one h2'); if (h) h.focus({ preventScroll: true }); }
        else { root.scrollTo(0, top); var b = host.querySelector('.jf-job[data-id="' + was + '"]'); if (b) b.focus({ preventScroll: true }); }
      },
      moved: moved,
      back: function (id) { id = +id; var at = id; for (var hop = 0; at && at !== open && instead[at] !== undefined && hop < 50; hop++) at = instead[at]; if (open && at === open) wish = { id: id, at: open }; },      // Undo: that job is about to come back
      paint: function () {
        if (!list || editing) return; if (underWay().join() !== wayWas) moved(); marks(); var d = open && jobs[open], url = d && d.data && link(d.data.job.url), bar = url && host.querySelector('.jf-bar'); if (!bar) return;
        var have = saved(url), ap = o.apply && o.apply(); if (bar.dataset.now !== nowOf(ap, standing(url, have), have)) rebar(open);
      },
      stale: function () { seen = false; }
    };
  }
  root.ATSJobFeed = { mount: mount };
})(window);
