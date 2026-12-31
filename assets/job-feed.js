/* assets/job-feed.js (12-30): the "Jobs for you" tab of the dashboard. What the person looks for, the open jobs that fit, and one job with what is
 * on their resume and what is not. The server (api.atshack.com/job-feed, server/job-feed) decides who sees it and what a plan may see; this file only draws its answers.
 *
 * var feed = ATSJobFeed.mount(o)    o = { host, ask(body) -> Promise of the server's answer, on(yes, total), resumes() -> rows, nameOf(r), text(id) -> Promise,
 *   store: the person's jobs (assets/jobs.js) or null, price(), tailor({ job, posting, resume }), plan(), say(text, actions) }
 * feed.show(id)   the tab was opened; id: one job (phone)      feed.stale()   the resumes changed: ask again when it is next shown
 *
 * The employer's own text is not shown here, only our short facts and a link to it. All job text is untrusted: it goes in as text, never as HTML. */
(function (root) {
  'use strict';
  var PRO = 'Go Pro, $15 a month', PHONE = '(max-width:900px)', WRONG = {
    title: 'Type the job title you want, like "store manager".', titles: 'We look for up to 6 kinds of work. Take one out first.', long: 'Keep each job title under 60 letters.', nowhere: 'Type your city and state, or a ZIP code. For jobs from home, pick "Only remote jobs" below.', place: 'We could not find that place. Type a U.S. city and state, like "Dallas, TX", or a ZIP code.', pay: 'Type the pay as a number, or leave it empty.' };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; }
  function add(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.append(arguments[i]); return p; }
  function button(cls, words, f) { var b = el('button', cls, words); b.type = 'button'; if (f) b.addEventListener('click', f); return b; }
  function n(x) { return Number(x).toLocaleString('en-US'); }
  function many(x, one) { return n(x) + ' ' + (x === 1 ? one : one + 's'); }
  function money(v, unit) { return '$' + (unit === 'hour' && v % 1 ? v.toFixed(2) : n(Math.round(v))); }
  function pay(j) {
    if (!j.pay_unit) return '';
    var a = j.pay_min, b = j.pay_max, u = j.pay_unit;
    return (a && b && a !== b ? money(a, u) + ' - ' + money(b, u) : a && !b ? 'From ' + money(a, u) : (b && !a ? 'Up to ' : '') + money(b || a, u)) + (u === 'year' ? ' a year' : u === 'hour' ? ' an hour' : ' a ' + u);
  }
  function posted(v) {
    if (!v) return 'Date not given';
    var p = v.split('-'), d = new Date(+p[0], p[1] - 1, +p[2]), t = new Date(), days = Math.round((new Date(t.getFullYear(), t.getMonth(), t.getDate()) - d) / 86400000);
    return days <= 0 ? 'Posted today' : days === 1 ? 'Posted yesterday' : days < 30 ? 'Posted ' + days + ' days ago' : 'Posted ' + d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  function where(j) { return j.remote ? 'Remote' + (j.place ? ' (' + j.place + ')' : '') : j.place || ''; }
  // near + remote = all, over the whole search. Null: the server does not say it yet, or there is only one side to look at
  function sides(l) { var c = l.counts, f = function (x) { return typeof x === 'number' && x > 0; }; return c && f(c.near) && f(c.remote) && f(c.all) && l.prefs.remote !== 'no' && l.prefs.remote !== 'only' ? c : null; }
  function link(v) { try { var u = new URL(v); return u.protocol === 'https:' ? u.href : ''; } catch (e) { return ''; } }
  function out(cls, words, url) { var a = el('a', cls, words); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; }

  function mount(o) {
    var host = o.host, list = null, open = 0, jobs = {}, sort = 'best', adding = false, editing = false, turn = 0, seen = false, picked = {}, top = 0, wide = root.matchMedia(PHONE);
    var head = el('div', 'jf-head'), body = el('div', 'jf-body'), live = el('p', 'jf-live'); live.setAttribute('role', 'status'); host.replaceChildren(head, body, live);
    var phone = function () { return wide.matches; };
    var KEEP = 'atsJobSide:' + (o.me || ''), side = 'all'; try { var kept = root.localStorage.getItem(KEEP); if (kept === 'near' || kept === 'remote') side = kept; } catch (e) {}      // All, Near you or Remote, as this person left it
    function query(page) { var q = { action: 'list', sort: sort }; if (side !== 'all') q.where = side; if (type !== null) q.type = type; if (page) q.page = page; var busy_ = underWay(); if (busy_.length) q.not = busy_; return q; }
    // jobs they are applying to right now: the server leaves them out of the list and every number, like applied ones, for as long as it goes on
    function underWay() { var ap = o.apply && o.apply(); return ap && ap.feeds ? ap.feeds().sort(function (a, b) { return a - b; }) : []; }
    var wayWas = '';
    var type = null;      // several kinds of work: which one is looked at, null for all of them
    function kinds(l) { return Array.isArray(l.types) && l.types.length > 1 ? l.types : null; }
    function kindOf(l) { var t = kinds(l); return t && t.some(function (x) { return x.key === l.type; }) ? l.type : null; }
    function sumOf(l) { var t = kinds(l); return t ? t.reduce(function (a, x) { return a + (x.counts && x.counts.all || 0); }, 0) : sides(l) ? l.counts.all : l.total; }
    function asIt() { sort = list.sorted; side = list.asked; type = list.kind; remember(); }      // the buttons as the list on the page was asked
    function titles(p) { return Array.isArray(p.titles) && p.titles.length ? p.titles.slice() : String(p.title || '').split(/\s*[,;]\s*/).filter(Boolean); }
    function sideOf(l) { return sides(l) && (l.where === 'near' || l.where === 'remote') ? l.where : 'all'; }

    async function ask(body) {
      var r = await o.ask(body); if (r && r.ok) return r;
      var e = new Error((r && r.why) || 'server'); e.why = r && r.why; throw e;
    }

    // ================================================================ loading, and what can go wrong
    function bones() {
      var g = el('div', 'jf-grid'), a = el('div', 'jf-card jf-list'), b = el('div', 'jf-card jf-one'); a.setAttribute('aria-hidden', 'true'); b.setAttribute('aria-hidden', 'true');
      for (var i = 0; i < 5; i++) add(a, add(el('div', 'jf-bone'), el('i'), el('i'), el('i')));
      add(b, add(el('div', 'jf-bone jf-bone--big'), el('i'), el('i'), el('i'), el('i'), el('i'))); add(g, a, b); return g;
    }
    function box(title, words, buttons) { var c = el('section', 'jf-card jf-say'); add(c, el('h2', '', title), el('p', '', words)); if (buttons) c.append(add(el('div', 'jf-acts'), buttons[0], buttons[1], buttons[2])); return c; }
    function broken(e) {
      if (e.why === 'off') { o.on(false); return; }
      head.replaceChildren(el('h1', '', 'Jobs for you'));
      if (e.why === 'sign-in') { var a = el('a', 'submit-btn submit-btn--inline', 'Sign in'); a.href = '/login.html?next=' + encodeURIComponent('/account.html#feed'); return body.replaceChildren(box('You were signed out', 'Sign in again to see your jobs.', [a])); }
      var off = root.navigator.onLine === false;
      body.replaceChildren(box('The jobs did not load', off ? 'You are offline. Connect to the internet, then try again.' : e.why === 'often' ? 'That was a lot of searches in a short time. Wait half a minute, then try again.' : e.why === 'slow' || e.why === 'busy' ? 'The job list is very busy right now. Try again in a minute.' : 'The job list is not answering right now. The rest of your dashboard works. Try again in a few minutes.', [button('submit-btn submit-btn--inline', 'Try again', function () { load(); })]));
    }
    async function load(calm) {      // calm: only the order changes, so everything stays on the page until the new list is here
      var mine = ++turn; seen = true; behind = false; wayWas = underWay().join(); body.setAttribute('aria-busy', 'true'); calm = calm === true && !!list && !!host.querySelector('.jf-side');
      if (!calm) host.classList.remove('is-job'); if (!calm) head.replaceChildren(el('h1', '', 'Jobs for you'), el('p', '', 'Looking for jobs that fit')); if (!calm) body.replaceChildren(bones());
      var late = setTimeout(function () { if (!calm && mine === turn && head.lastChild.tagName === 'P') head.lastChild.textContent = live.textContent = 'Still looking. Your first search can take some seconds, because every job is checked against your resume.'; }, 2500);
      try {
        for (var go = 0; ; go++) {
          var r = await ask(query()); if (mine !== turn) return;
          if (!r.checking) break;
          if (go > 30) throw Object.assign(new Error('slow'), { why: 'slow' });
          if (!calm) head.lastChild.textContent = 'Checking ' + many(r.checking, 'job') + ' against your resume';
        }
        if (r.need === 'search') { list = null; o.on(true, 0); form(r.start || {}); return; }
        r.sorted = sort; r.asked = side; r.kind = type = kindOf(r);
        if (calm && (list.asked !== side || list.kind !== type) && !phone() && r.jobs.length && !r.jobs.some(function (j) { return j.id === open; })) { await Promise.race([fetchJob(r.jobs[0].id), new Promise(function (y) { setTimeout(y, 900); })]); if (mine !== turn) return; }      // the first job of this side comes with its list, not after it
        var turned = calm && (list.asked !== side || list.kind !== type); list = r; editing = false; if (!calm) jobs = {}; o.on(true, sumOf(r)); draw(calm, turned);
      } catch (e) {
        if (mine !== turn) return; if (!calm || e.why === 'off' || e.why === 'sign-in') return broken(e);
        asIt(); draw(true); o.say(e.why === 'often' ? 'That was a lot of searches in a short time. Wait half a minute, then try again.' : 'The list did not change. Try again in a minute.');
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
        next.sorted = sort; next.asked = side; next.kind = type = kindOf(next); var gone = old.jobs.filter(function (j) { return !has(next, j.id); }), went = Object.keys(out_).map(function (id) { return out_[id]; });
        gone.forEach(function (j, i) { var row = rowFor(j, went); if (row) left.push(row); else if (underWay().indexOf(j.id) < 0) return; for (var k = old.jobs.indexOf(j) + 1; k < old.jobs.length && !has(next, old.jobs[k].id); k++); instead[j.id] = k < old.jobs.length ? old.jobs[k].id : next.jobs.length ? next.jobs[next.jobs.length - 1].id : 0; });
        var to = open && !has(next, open) && instead[open] !== undefined ? instead[open] : open; if (wish) { if (wish.at !== open) wish = null; else if (has(next, wish.id)) { to = wish.id; delete instead[to]; wish = null; } else wish.at = to; }      // taken back: the job they were on opens again
        if (to && to !== open) { await Promise.race([fetchJob(to), new Promise(function (y) { setTimeout(y, 900); })]); if (mine !== turn) return; }
        var held = document.activeElement, at = held && host.contains(held) ? (held.closest('.jf-job') || { dataset: {} }).dataset.id || 'one' : '', moved_ = to !== open; list = next; o.on(true, sumOf(next));
        if (moved_) { var none = !open; open = to; if (/^#feed\/\d/.test(root.location.hash) || none && phone() && /^(#feed)?$/.test(root.location.hash)) root.history.replaceState(root.history.state, '', to ? '#feed/' + to : '#feed'); }
        draw(!moved_ && !phone()); if (at) { var f = host.querySelector(at === 'one' || moved_ ? '.jf-one h2' : '.jf-job[data-id="' + at + '"]'); if (f && (moved_ || at !== 'one')) f.focus({ preventScroll: true }); } tell();
      } catch (e) { behind = failed = true; if (e.why === 'off' || e.why === 'sign-in') broken(e); }      // not reached: the next look at this tab asks again
      finally { if (mine === turn) { body.removeAttribute('aria-busy'); if (behind && !failed) renew(); } }      // another job was marked meanwhile
    }
    function tell() {
      if (!left.length || !host.getClientRects().length) return; var x = left[left.length - 1], many_ = left.length > 1, id = x.id; left = [];
      o.say(many_ ? 'Your applied jobs are in My jobs now.' : x.stage === 'closed' ? 'This job is in My jobs now, under Closed.' : 'Applied. It\u2019s in My jobs now.', [['See it', function () { root.location.hash = many_ ? '#jobs' : '#job/' + encodeURIComponent(id); }]]);
    }
    // a job they saved or started stays in the list and says so, with its next step
    function markOf(j) { var x = o.store && rowFor(j, o.store.jobs(), true), ap = o.apply && o.apply(), how = x && ap && ap.stand(x.id); return !x ? null : how ? el('span', 'jf-mine jf-mine--' + how.kind, how.word) : x.stage === 'saved' ? el('span', 'jf-mine', 'Saved') : null; }
    function marks() { host.querySelectorAll('.jf-job').forEach(function (b) { var j = list.jobs.filter(function (x) { return x.id === +b.dataset.id; })[0], was = b.querySelector('.jf-mine'), now = j && markOf(j); if ((was ? was.className + was.textContent : '') === (now ? now.className + now.textContent : '')) return; if (was) was.remove(); if (now) b.append(now); }); }

    function remember() { try { if (side === 'all') root.localStorage.removeItem(KEEP); else root.localStorage.setItem(KEEP, side); } catch (e) {} }
    async function more(btn) {      // the next page, under the last job
      if (adding || body.hasAttribute('aria-busy')) return; adding = true; btn.disabled = true; btn.textContent = 'Loading'; var had = list.jobs.length, mine = turn;
      try {
        for (var go = 0, r; go < 30; go++) { r = await ask(query((list.page || 0) + 1)); if (!r.checking) break; }
        if (mine !== turn || r.checking) return; if (sideOf(r) !== sideOf(list) || kindOf(r) !== kindOf(list)) return load(true); var here = {}; list.jobs.forEach(function (j) { here[j.id] = 1; });
        list.page = r.page; list.more = r.more; list.jobs = list.jobs.concat(r.jobs.filter(function (j) { return !here[j.id]; })); draw(); var next = host.querySelectorAll('.jf-job')[had]; if (next) next.focus({ preventScroll: true });
      } catch (e) { btn.disabled = false; btn.textContent = 'Not loaded. Try again'; } finally { adding = false; if (behind) renew(); }
    }

    // ================================================================ what they look for
    function form(p) {
      var had = !!list; editing = true; if (had && body.hasAttribute('aria-busy')) { turn++; body.removeAttribute('aria-busy'); asIt(); }      // a list still on its way may not close this form
      host.classList.remove('is-job');
      head.replaceChildren(el('h1', '', had ? 'What are you looking for?' : 'Find jobs that fit you'), el('p', '', had ? 'Your jobs change as soon as you save.' : 'Tell us once. We find open jobs and check each one against your resume.'));
      var f = el('form', 'jf-card jf-form'), get = {}, no = ++form.n; f.noValidate = true;
      function field(name, label, input, hint) {
        var d = el('div', 'jf-field'), l = el('label', '', label), bad = el('p', 'jf-bad'); input.id = 'jf' + no + name; l.htmlFor = input.id; bad.id = input.id + 'bad'; bad.hidden = true; get[name] = input; input.bad = bad;
        return add(d, l, input, hint && el('p', 'jf-hint', hint), bad);
      }
      function text(v, ph, max) { var i = el('input'); i.type = 'text'; i.value = v || ''; i.placeholder = ph; i.maxLength = max; i.autocomplete = 'off'; return i; }
      function pick(items, v) { var s = el('select'); items.forEach(function (x) { var q = el('option', '', x[1]); q.value = x[0]; s.append(q); }); s.value = String(v); if (s.selectedIndex < 0) s.selectedIndex = 0; return s; }
      var place = text(p.place, 'Dallas, TX or 75201', 80), towns = el('datalist'); towns.id = 'jf' + no + 'towns'; place.setAttribute('list', towns.id);
      var amount = text(p.pay ? String(+p.pay) : '', 'Any', 12); amount.inputMode = 'decimal';
      var tags = titles(p), wanted = text('', 'store manager', 400); if (tags.length < 2) { wanted.value = tags[0] || p.title || ''; tags = []; }
      var titleField = field('title', 'Job title', wanted, 'Up to 6 kinds of work. Press Enter after each one.'), tagRow = el('ul', 'jf-picks'); tagRow.setAttribute('aria-label', 'Your job titles'); wanted.before(tagRow);
      function drawTags() { tagRow.hidden = !tags.length; tagRow.replaceChildren(); tags.forEach(function (t, i) { var b = button('jf-pick', t, function () { tags.splice(i, 1); drawTags(); wrong(''); live.textContent = t + ' taken out.'; var next = tagRow.querySelectorAll('button')[Math.min(i, tags.length - 1)] || wanted; next.focus(); }); b.setAttribute('aria-label', 'Take out ' + t); tagRow.append(add(el('li'), b)); }); wanted.placeholder = tags.length ? 'Add another title' : 'store manager'; }
      // what is typed becomes tags; false: one of them can't be taken, and it is said
      function take(quiet) {
        var fresh = wanted.value.split(/[,;\r\n]+/).map(function (t) { return t.replace(/\s+/g, ' ').trim(); }).filter(Boolean), now = tags.slice();
        fresh.forEach(function (t) { if (!now.some(function (x) { return x.toLowerCase() === t.toLowerCase(); })) now.push(t); });
        if (now.length > 6) { wrong('title', 'titles'); return false; } if (now.some(function (t) { return t.length > 60; })) { wrong('title', 'long'); return false; }
        if (!quiet) { tags = now; wanted.value = ''; drawTags(); wrong(''); if (fresh.length) live.textContent = fresh.join(', ') + ' added.'; } return now;
      }
      wanted.addEventListener('keydown', function (e) { if (e.isComposing) return; if ((e.key === 'Enter' || e.key === ',') && wanted.value.trim()) { e.preventDefault(); take(); } else if (e.key === 'Backspace' && !wanted.value && tags.length) { e.preventDefault(); wanted.value = tags.pop(); drawTags(); } });
      // only what stands before a separator becomes a tag, so the next title can be typed right on
      wanted.addEventListener('input', function () { var v = wanted.value, i = Math.max(v.lastIndexOf(','), v.lastIndexOf(';')), rest = v.slice(i + 1).replace(/^\s+/, ''); if (i < 0) return; if (/^[\s,;]*$/.test(v.slice(0, i))) { wanted.value = rest; return; } wanted.value = v.slice(0, i); wanted.value = take() ? rest : v; });
      // a pasted list, one title a line or with bullets: a one-line field would run them together. What can't be taken stays in the field, whole
      wanted.addEventListener('paste', function (e) {
        var got = e.clipboardData && e.clipboardData.getData('text') || '', parts = got.split(/[\r\n\t,;\u2022\u25CF\u25AA\u00B7]+/).map(function (t) { return t.replace(/^\s*(?:[-*\u2013\u2014]|\d{1,2}[.)])\s+/, '').trim(); }).filter(Boolean); if (parts.length < 2) return;
        e.preventDefault(); wanted.value = [wanted.value.slice(0, wanted.selectionStart).trim(), parts.join(', '), wanted.value.slice(wanted.selectionEnd).trim()].filter(Boolean).join(', '); take();
      }); drawTags();
      add(f, titleField,
        add(el('div', 'jf-two'), field('place', 'City or ZIP code', place), field('miles', 'How far', pick([[10, '10 miles'], [25, '25 miles'], [50, '50 miles'], [100, '100 miles']], p.miles || 25))),
        add(el('div', 'jf-two'), field('pay', 'Lowest pay (optional)', amount, 'Most jobs do not list their pay. Those still show.'), field('pay_unit', 'Paid by the', pick([['year', 'Year'], ['hour', 'Hour']], p.pay_unit || 'year'))),
        field('remote', 'Remote jobs', pick([['also', 'Show them too'], ['no', 'No remote jobs'], ['only', 'Only remote jobs']], p.remote || 'no')), towns);
      var go = el('button', 'submit-btn', had ? 'Save and show jobs' : 'Show my jobs'), oops = el('p', 'jf-bad'); go.type = 'submit'; oops.hidden = true; oops.setAttribute('role', 'alert');
      add(f, oops, add(el('div', 'jf-acts'), go, had && button('jf-plain', 'Cancel', function () { editing = false; draw(); if (behind) renew(); head.querySelector('.jf-change').focus(); })));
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
        var want = take(true); if (!want) return; if (!want.length || want.length === 1 && want[0].length < 2) return wrong('title'); if (!place.disabled && !place.value.trim()) return wrong('place', 'nowhere'); if (raw && !(m && +m[1] > 0)) return wrong('pay'); wrong('');
        go.disabled = true; go.textContent = 'Saving';
        try {
          await ask({ action: 'save', prefs: { title: want.join(', '), titles: want, place: place.value, miles: +get.miles.value, pay: m ? m[1] * (m[2] ? 1000 : 1) : null, pay_unit: get.pay_unit.value, remote: get.remote.value } });
          open = 0; editing = false; type = null; live.textContent = 'Saved.'; load();
        } catch (x) { go.disabled = false; go.textContent = had ? 'Save and show jobs' : 'Show my jobs'; if (x.why === 'titles') wrong('title', 'titles'); else if (WRONG[x.why]) wrong(x.why); else { oops.textContent = x.why === 'sign-in' ? 'Not saved: you were signed out. Sign in again in another tab, then press the button again.' : 'Not saved. Try again in a minute.'; oops.hidden = false; } }
      });
      body.replaceChildren(f); if (had) get.title.focus();
    }
    form.n = 0;
    async function clear() {            // the server forgets the search; a press on Undo gives it back
      var b = this, was = list.prefs; b.disabled = true; b.textContent = 'Clearing';
      try { await ask({ action: 'forget' }); } catch (e) { b.disabled = false; b.textContent = 'Clear my search'; return o.say('Your search was not cleared. Try again in a minute.'); }
      open = 0; editing = false; list = null; type = null; await load(); var first = host.querySelector('.jf-form input'); if (first) first.focus();
      o.say('Your search is cleared.', [['Undo', async function () { try { await ask({ action: 'save', prefs: was }); editing = false; load(); } catch (e) { o.say('Your search did not come back. Type it again.'); } }]]);
    }
    async function widen(change) {      // one press on "50 miles" or "remote too"
      body.setAttribute('aria-busy', 'true');
      try { await ask({ action: 'save', prefs: Object.assign({}, list.prefs, change) }); open = 0; type = null; load(); } catch (e) { body.removeAttribute('aria-busy'); o.say('Your search was not changed. Try again in a minute.'); }
    }
    function wider(p, cls) { var to = p.miles < 25 ? 25 : p.miles < 50 ? 50 : 100; return p.remote === 'only' || p.miles >= 100 ? null : button(cls, 'Look within ' + to + ' miles', function () { widen({ miles: to }); }); }

    // ================================================================ the list
    function chips(p) {
      var c = el('div', 'jf-chips'), t = titles(p);
      return add(c, add(el('div', 'jf-dots'), el('span', '', t.length > 1 ? t[0] + ' + ' + (t.length - 1) + ' more' : t[0]), p.remote === 'only' ? el('span', '', 'Remote only') : el('span', '', p.place + ', ' + p.miles + ' miles'),
        p.pay ? el('span', '', money(+p.pay, p.pay_unit) + (p.pay_unit === 'hour' ? ' an hour' : '') + ' or more') : null), button('jf-change', 'Change or clear', function () { form(list.prefs); }));
    }
    // other titles, when we did not understand the words or found nothing: one tap looks for that one instead
    function offers(list_) { if (!Array.isArray(list_) || !list_.length) return null; var d = el('div', 'jf-offer'); d.setAttribute('role', 'group'); d.setAttribute('aria-label', 'Other job titles'); list_.slice(0, 5).forEach(function (t) { d.append(button('jf-second', String(t), function () { var had = kinds(list) ? titles(list.prefs).slice(0, 5) : []; had.push(String(t)); widen({ title: had.join(', '), titles: had }); })); }); return d; }
    function away(j) { if (j.remote) return ''; if (typeof j.miles === 'number' && j.miles >= 0) return j.miles < 1 ? 'less than a mile away' : many(Math.round(j.miles), 'mile') + ' away'; return j.far > 0 ? many(Math.round(j.far), 'mile') + ' away' : ''; }
    // the match number, when the server gives one: words, number and a thin bar, so it reads without the colour too. Without it the count stands there as before
    function pctOf(x) { return x && typeof x.pct === 'number' && x.pct >= 0 && x.pct <= 100 ? Math.round(x.pct) : null; }
    function step(p) { return p >= 70 ? ['strong', 'Strong match'] : p >= 40 ? ['fair', 'Fair match'] : ['low', 'Low match']; }
    function score(p) { return el('span', 'jf-pct jf-pct--' + step(p)[0], step(p)[1] + ' ' + p + '%'); }
    function meter(p) { var b = el('span', 'jf-meter jf-meter--' + step(p)[0]), i = el('i'); i.style.width = p + '%'; b.setAttribute('aria-hidden', 'true'); b.append(i); return b; }
    // only what is quoted as the posting's own words, never a verdict about the person
    function reasons(m) { var l = [].concat(Array.isArray(m.gaps) ? m.gaps.map(function (g) { return g && g.text; }) : [], Array.isArray(m.unsure) ? m.unsure : []).filter(function (t) { return typeof t === 'string' && /^From the posting: \S/.test(t); }).slice(0, 3); if (!l.length) return null; var u = el('ul', 'jf-why'); l.forEach(function (t) { u.append(el('li', '', t)); }); return u; }
    function matched(j) {
      if (pctOf(j) !== null) return score(pctOf(j));
      if (j.have === null || j.have === undefined) return j.few ? el('span', 'jf-m jf-m--few', 'Few details in this posting') : null;
      return el('span', 'jf-m' + (j.have / j.total >= .75 ? ' jf-m--yes' : ''), j.have + ' of ' + j.total + ' matched');
    }
    function rowOf(j) {
      var b = button('jf-job', null, function () { choose(j.id, true); }); b.dataset.id = j.id; if (!phone()) b.setAttribute('aria-current', j.id === open ? 'true' : 'false');
      add(b, el('b', '', j.title), el('span', 'jf-who', j.company), (where(j) || away(j)) && el('span', 'jf-at', [where(j), away(j)].filter(Boolean).join(', ')), add(el('span', 'jf-line'), el('span', '', pay(j) || 'Pay not listed'), matched(j)), pctOf(j) !== null && meter(pctOf(j)), el('span', 'jf-when', (pctOf(j) !== null && j.few ? 'Few details in this posting. ' : '') + (j.near === true ? 'Similar job. ' : '') + posted(j.posted) + (j.level ? (j.level === 'lower' ? '. Below' : '. Above') + ' the level you look for' : '') + (j.other ? '. From your earlier search today' : '')), markOf(j));
      return b;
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
      var l = list, p = l.prefs, shown = l.jobs, wrap = el('div', 'jf-title'), two = sides(l), at = sideOf(l), some = kinds(l), kind = kindOf(l), mine = some && kind !== null ? some.filter(function (x) { return x.key === kind; })[0] : null;
      add(wrap, el('h1', '', l.total ? (at === 'remote' ? many(l.total, 'remote job') + ' for you' : many(l.total, 'job') + (at === 'near' ? ' near you' : ' for you')) : 'No jobs fit yet'), l.total && el('p', '', l.resumes.length ? 'Each one checked against your resume' : 'Add a resume to see how you match'));
      head.replaceChildren(wrap, chips(p)); if (l.note && at === 'all') head.append(el('p', 'jf-note', l.note)); var offer = offers(l.offer); if (offer && shown.length) head.append(offer);
      if (!shown.length && !l.loaded_at) { head.replaceChildren(el('h1', '', 'Jobs for you'), chips(p)); body.replaceChildren(box('The job list is being filled', 'Your search is saved. Look again in an hour.', [button('submit-btn submit-btn--inline', 'Look again', function () { load(); })])); return; }
      if (!shown.length && !l.pro && l.total > 0 && (!two || at === 'all') && !mine) {      // free: today's jobs are used up, by applying to them
        body.replaceChildren(box('That was your last free job today', 'New ones come tomorrow. ' + many(l.total, 'more job') + (l.total === 1 ? ' fits' : ' fit') + ' your search, and Pro shows them all.', [button('submit-btn submit-btn--inline', PRO, o.plan)])); return;
      }
      if (!shown.length && !two && !mine) {
        body.replaceChildren(box('Nothing fits this search right now', l.note ? '' : 'A wider area finds more.', [wider(p, 'submit-btn submit-btn--inline'), p.remote === 'no' && button('jf-second', 'Show remote jobs too', function () { widen({ remote: 'also' }); }), button('jf-second', 'Change my search', function () { form(p); })])); if (offer) body.querySelector('.jf-say p').after(offer); return;
      }
      var was = open, has = shown.some(function (j) { return j.id === open; }), stay = calm === true && !turned && !phone() && !!open; if (!stay && !has) open = phone() || !shown.length ? 0 : shown[0].id;
      var g = el('div', 'jf-grid' + (phone() && open ? ' is-one' : '')), col = el('div', 'jf-side'), card = el('div', 'jf-card jf-list'), one = el('section', 'jf-card jf-one'); one.setAttribute('aria-label', 'The job you picked'); host.classList.toggle('is-job', phone() && !!open);      // a phone shows the job alone, from its top
      if (!l.resumes.length) { var a = el('a', 'jf-second', 'Add my resume'); a.href = '/tailor/'; col.append(add(el('div', 'jf-card jf-few'), el('b', '', 'No saved resume yet'), el('p', '', 'Save one and every job here shows what you already have for it.'), a)); }
      if (l.pro && l.resumes.length) {
        card.append(choice('jf-sort', 'Sort the jobs', [['best', 'Best match'], ['new', 'Newest']], sort, function (v) { sort = v; }));
      }
      if (some) card.append(choice('jf-types', 'Kind of work', [[null, 'All kinds', sumOf(l)]].concat(some.map(function (x) { return [x.key, x.title, x.counts && x.counts[at]]; })), kind, function (v) { type = v; }));
      if (two) card.append(choice('jf-where', 'Where the jobs are', [['all', 'All', two.all], ['near', 'Near you', two.near], ['remote', 'Remote', two.remote]], at, function (v) { side = v; remember(); }));
      if (mine && mine.noResume) card.append(add(el('div', 'jf-few jf-none'), el('b', '', 'No saved resume shows this work yet'), el('p', '', 'Your matches here are low because of that. Tailor your resume to one of these jobs first.')));
      if (!shown.length) card.append(el('p', 'jf-end', (l.pro ? 'No job here right now' : 'None of your free jobs today is ' + (at === 'remote' ? 'remote' : 'near you')) + '.'));
      shown.forEach(function (j) { card.append(rowOf(j)); });
      if (l.pro && l.more > 0) card.append(button('jf-more', 'Show more (' + n(l.more) + ' left)', function () { more(this); }));
      if (!l.pro && l.more > 0) card.append(add(el('div', 'jf-lock'), el('b', '', n(l.more) + ' more ' + (l.more === 1 ? 'job fits' : 'jobs fit') + ' your search'), el('p', '', shown.length < l.free && at === 'all' ? 'New free jobs come tomorrow. Pro shows them all.' : 'Free shows ' + l.free + ' a day. Pro shows them all.'), button('submit-btn', PRO, o.plan)));
      else if ((!l.note || at === 'near') && at !== 'remote' && l.total <= 3) card.append(add(el('div', 'jf-few'), el('b', '', 'Only ' + many(l.total, 'job') + (at === 'near' ? ' near you' : l.total === 1 ? ' fits' : ' fit') + ' right now'), wider(p, 'jf-second')));
      col.append(card); var old = calm === true && was === open && host.querySelector('.jf-side'); if (old) { old.replaceWith(col); return; }      // the job being read is not drawn again
      add(g, col, one); if (!shown.length) one.append(el('p', 'jf-count', l.pro ? (mine ? 'Press All kinds to see your jobs.' : 'Press All to see your jobs.') : (mine ? 'Press All kinds to see your free jobs of today.' : 'Press All to see your free jobs of today.'))); body.replaceChildren(g); if (open) detail(one, open);
    }

    // ================================================================ one job
    function choose(id) {
      if (phone()) { top = root.scrollY; root.location.hash = '#feed/' + id; return; }
      open = id; host.querySelectorAll('.jf-job').forEach(function (b) { b.setAttribute('aria-current', +b.dataset.id === id ? 'true' : 'false'); });
      var one = host.querySelector('.jf-one'); detail(one, id); one.scrollTop = 0; if (one.getBoundingClientRect().top < 0) one.scrollIntoView({ block: 'start' });
    }
    function tags(title, items, cls) {
      if (!items.length) return null; var u = el('ul'), more = items.length > 14 ? items.length - 12 : 0;
      items.forEach(function (s, i) { var li = el('li', '', s); if (more && i >= 12) li.hidden = true; u.append(li); });
      if (more) { var li = el('li', 'jf-moretags'), b = button('', more + ' more', function () { u.querySelectorAll('[hidden]').forEach(function (x) { x.hidden = false; }); li.remove(); }); li.append(b); u.append(li); }
      return add(el('div', 'jf-tags ' + cls), el('h3', '', title), u);
    }
    function detail(one, id) {
      var j = list.jobs.filter(function (x) { return x.id === id; })[0]; if (!j) return;
      var h = el('h2', '', j.title), d = jobs[id], facts = el('ul', 'jf-top jf-dots'); h.tabIndex = -1;
      [[j.company, where(j), away(j)].filter(Boolean).join(', '), pay(j) || 'Pay not listed', posted(j.posted)].forEach(function (x) { facts.append(el('li', '', x)); });
      one.replaceChildren(); if (phone()) one.append(button('jf-back', 'All jobs', function () { root.location.hash = '#feed'; })); add(one, h, facts);
      if (d && d.data) return whole(one, j, d.data);
      if (d && d.failed) {
        var gone = d.failed === 'gone' || d.failed === 'limit';
        one.append(add(el('div', 'jf-part'), el('p', '', d.failed === 'gone' ? 'This job is no longer listed.' : d.failed === 'limit' ? 'This job is not one of your free jobs today.' : 'This job did not load.'), gone ? null : button('jf-second', 'Try again', function () { delete jobs[id]; detail(one, id); }))); return;
      }
      one.append(add(el('div', 'jf-bone jf-bone--big'), el('i'), el('i'), el('i'), el('i'))); one.setAttribute('aria-busy', 'true');
      if (d && d.shown) return; fetchJob(id); jobs[id].shown = true;
      jobs[id].coming.then(function () { var now = host.querySelector('.jf-one'); if (now && open === id && !editing) detail(now, id); });
    }
    function fetchJob(id) {
      if (jobs[id]) return jobs[id].coming || Promise.resolve(); var all = jobs; all[id] = {};
      return (all[id].coming = ask({ action: 'job', id: id }).then(function (r) { all[id] = { data: r }; }, function (e) { all[id] = { failed: e.why || 'server' }; }));
    }
    function whole(one, j, r) {
      one.removeAttribute('aria-busy');
      var id = j.id, url = link(r.job.url), closed = r.job.state === 'closed', use = picked[id] || r.best, m = r.matches.filter(function (x) { return x.resume === use; })[0], split = el('div', 'jf-split'), left = el('div'), right = el('div', 'jf-resume');
      if (closed) one.append(add(el('div', 'jf-closed'), el('b', '', 'This job has closed'), el('p', '', 'The company has taken it down.' + (list.pro ? '' : ' It does not count as one of your free jobs.')), button('jf-second', 'Show my list again', function () { root.location.hash = '#feed'; open = 0; load(); })));
      var p = m ? pctOf(m) : null; if (p !== null) left.append(add(el('div', 'jf-score'), add(el('div', 'jf-score__line'), score(p), m.total ? el('span', 'jf-count', m.have.length + ' of ' + m.total + ' matched') : null), meter(p), reasons(m)));
      if (m && m.total) add(left, tags('On your resume', m.have, 'jf-tags--yes'), tags('Not clear on your resume', m.near, 'jf-tags--near'), tags('Not on your resume', m.miss, 'jf-tags--no'));
      else if (!m && r.asks && r.asks.length) left.append(tags('What this job asks for', r.asks, ''));
      else left.append(add(el('div', 'jf-tags'), el('h3', '', 'Few details in this posting'), el('p', '', 'It names no skills, licenses or years we can check. Read it on the company\u2019s page before you decide.')));
      left.append(short(r, m)); if (url) left.append(add(el('p', 'jf-read'), out('', 'Read the full posting', url), el('span', '', ' on the company\u2019s page')));
      if (m) {
        var s = el('select'), l = el('label', '', r.matches.length > 1 && use === r.best ? 'Best resume for this job' : 'Resume for this job'); s.id = 'jfResume'; l.htmlFor = s.id;
        o.resumes().forEach(function (x) { var got = r.matches.filter(function (q) { return q.resume === x.id; })[0], q = el('option', '', o.nameOf(x) + (pctOf(got) !== null ? ' (' + pctOf(got) + '%)' : got && got.total ? ' (' + got.have.length + ' of ' + got.total + ')' : '')); q.value = x.id; s.append(q); });
        s.value = use; s.addEventListener('change', function () { swap(one, j, r, s.value); });
        add(right, l, s, p === null && m.total ? el('p', 'jf-count', m.have.length + ' of ' + m.total + ' matched') : null, paper(use));
      }
      if (m) add(split, left, right); else { split.className = 'jf-split jf-split--one'; add(split, left); }
      if (!closed) one.append(actions(j, r, url, use)); one.append(split);      // what to do stands under the title, never below the fold
    }
    function short(r, m) {      // plain facts, never the employer's sentences
      var d = el('dl', 'jf-facts'), all = m ? m.have.concat(m.near, m.miss) : r.asks || [], years = all.filter(function (x) { return /\b(year|yr)s?\b/i.test(x); })[0], paper = all.filter(function (x) { return /licen[sc]e|certifi/i.test(x); })[0], q = r.job;
      [['Hours', q.kind], ['Shift', q.shift], ['Experience', years && years.charAt(0).toUpperCase() + years.slice(1)], ['License', paper], ['Distance', q.remote ? 'Remote' : q.miles === null || q.miles === undefined ? '' : q.miles < 1 ? 'Under a mile' : 'About ' + many(q.miles, 'mile') + ' from ' + list.prefs.place]].forEach(function (x) { if (x[1]) d.append(add(el('div'), el('dt', '', x[0]), el('dd', '', x[1]))); });
      return d.childNodes.length ? d : '';
    }
    async function swap(one, j, r, to) {
      if (!r.matches.some(function (m) { return m.resume === to; })) {
        var s = one.querySelector('select'), now = one.querySelector('.jf-score .jf-pct'), c = now || one.querySelector('.jf-count'); s.disabled = true; if (now) { now.className = 'jf-pct jf-pct--low'; one.querySelectorAll('.jf-score .jf-count, .jf-score .jf-meter, .jf-score .jf-why').forEach(function (x) { x.hidden = true; }); } if (c) c.textContent = 'Checking this resume';
        try { var a = await ask({ action: 'check', id: j.id, resume: to }); r.matches.push(a.match); } catch (e) { o.say(e.why === 'resume' ? 'That resume has no text to check.' : 'That resume was not checked. Try again.'); if (open === j.id) detail(host.querySelector('.jf-one'), j.id); return; }
      }
      picked[j.id] = to; if (open === j.id) { detail(host.querySelector('.jf-one'), j.id); var q = host.querySelector('#jfResume'); if (q) q.focus(); }
    }
    function paper(id) {        // the resume they picked, in the look its file has (assets/paper.js), sharp at any size: it is text, scaled down
      var p = el('div', 'jf-paper'), sheet = el('div', 'jf-sheet'); p.append(sheet); p.setAttribute('aria-hidden', 'true');
      Promise.resolve(o.text(id)).then(function (t) { if (!String(t || '').trim()) return p.remove(); root.ATSPaper.wait(sheet, { text: String(t).replace(/\*\*/g, '') }).stop(); }, function () { p.remove(); });
      return p;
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
    function nowOf(ap, how, have) { return !!ap + (how ? how.word : '') + (have ? have.stage : '') + (ap && ap.allowed ? ap.allowed() : 0); }
    function actions(j, r, url, resume) {
      var bar = el('div', 'jf-bar'), main = el('div', 'jf-acts'), under = el('div', 'jf-under'), have = saved(url);
      function busy(b, words, f) { return async function () { var was = b.textContent; b.disabled = true; b.textContent = words; try { await f(); } catch (e) { o.say('That did not work. Try again.'); } b.disabled = false; b.textContent = was; }; }
      var tailor = button('submit-btn', 'Tailor my resume' + o.price()), save = o.store && url && !have ? button('jf-second', 'Save to My jobs') : null;
      tailor.addEventListener('click', busy(tailor, 'Opening', async function () {
        if (o.store && url) { var id = await keep(j, url, resume); await o.tailor({ job: o.store.get(id), posting: (await needs(j)).posting, resume: resume || undefined }); } else await o.tailor({ posting: (await needs(j)).posting, resume: resume || undefined });
      }));
      // applying from here (assets/apply.js): only for accounts that can, and only where our server fills in the form
      var ap = o.apply && o.apply(), at = ap && url && ap.takes(url) && o.store ? url : '', how = at && have && ap.stand(have.id), start = null;
      if (at && !how && (!have || have.stage === 'saved') && resume) { start = button('submit-btn', 'Apply for me'); tailor.className = 'jf-second'; var agree = ap.agree && ap.agree({ company: j.company }); start.addEventListener('click', busy(start, 'Adding', async function () { var after = function () { onto(j.id); }; if (await ap.press({ agree: agree, fresh: !have, after: after, feed: j.id, title: r.job.original || j.title, company: j.company, place: where(j), pay: pay(j), url: url, resume: resume, row: function () { return keep(j, url, resume); } }) === true) after(); })); var own = el('a', '', 'My answers'); own.href = '#answers'; under.append(add(el('p', 'jf-small jf-kept', 'We fill in the form with your resume and '), own, agree ? '.' : '. You press Send.')); if (agree) under.prepend(agree); }
      if (how) { start = button('submit-btn', how.kind === 'you' ? 'Finish applying' : 'See how it stands', function () { ap.open(have.id); }); tailor = null; under.append(add(el('p', 'jf-small'), 'Your application: ', el('b', '', how.word))); }
      if (save) save.addEventListener('click', busy(save, 'Saving', async function () { await keep(j, url, resume); draw(); var a = host.querySelector('.jf-kept a'); if (a) a.focus({ preventScroll: true }); live.textContent = 'Saved to My jobs.'; }));
      add(main, start, tailor, save, url ? out('jf-second', 'Open the company\u2019s page', url) : null);
      if (have) { var a = el('a', '', 'See it there'); a.href = '#job/' + encodeURIComponent(have.id); under.append(add(el('p', 'jf-small jf-kept', 'This job is in My jobs. '), a)); }
      if (url && r.job.state === 'unknown') under.append(el('p', 'jf-small', 'We could not check if this job is still open. The company\u2019s page says so.'));
      bar.dataset.now = nowOf(ap, how, have); return add(bar, main, under);
    }
    // after "Apply for me": the job stays in the list with how it stands, and the next one opens
    function onto(id) {
      if (open !== id || !list || editing || !host.getClientRects().length) return; var i = list.jobs.findIndex(function (x) { return x.id === id; }), to = list.jobs.slice(i + 1).filter(function (x) { return !markOf(x); })[0]; if (!to) return; instead[id] = to.id;      // Undo may come before the list was asked without this job, or the server keeps it in the list: the way back is known from here on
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
        if (!phone()) { if (id && id !== open) { open = id; draw(); } return; }
        if (id === was) return; open = id; draw();
        if (id) { root.scrollTo(0, 0); var h = host.querySelector('.jf-one h2'); if (h) h.focus({ preventScroll: true }); }
        else { root.scrollTo(0, top); var b = host.querySelector('.jf-job[data-id="' + was + '"]'); if (b) b.focus({ preventScroll: true }); }
      },
      moved: moved,
      back: function (id) { id = +id; var at = id; for (var hop = 0; at && at !== open && instead[at] !== undefined && hop < 50; hop++) at = instead[at]; if (id && at === open) { wish = { id: id, at: open }; if (id !== open && list && has(list, id)) { behind = true; renew(); } } },      // Undo: that job is about to come back
      paint: function () { if (!list || editing) return; if (underWay().join() !== wayWas) moved(); marks(); if (!open) return; var one = host.querySelector('.jf-one'), bar = one && one.querySelector('.jf-bar'), d = jobs[open], j = d && d.data && list.jobs.filter(function (x) { return x.id === open; })[0]; var url = d && d.data && link(d.data.job.url), have = url && saved(url), ap = o.apply && o.apply(), how = ap && have && ap.stand(have.id), now = nowOf(ap, how, have); if (bar && bar.dataset.now === now) return; if (bar && j && d.data.job.state !== 'closed') { var was = bar.contains(document.activeElement); bar.replaceWith(bar = actions(j, d.data, url, picked[open] || d.data.best)); bar.dataset.now = now; if (was) { var f = one.querySelector('.jf-bar button'); if (f) f.focus({ preventScroll: true }); } } },
      stale: function () { seen = false; }
    };
  }
  root.ATSJobFeed = { mount: mount };
})(window);
