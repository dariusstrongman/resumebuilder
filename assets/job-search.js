/* assets/job-search.js (12-31): what the person looks for: the form behind "Change search" and the first search of a new person. Moved out of assets/job-feed.js as it was.
 *
 * var search = ATSJobSearch.make(h)    h = { ask(body) -> the server's answer or an error with .why, say(text, actions), host, head, body, live: the parts of the Jobs tab, titles(prefs) -> list of job titles,
 *   had() -> true when a search is saved, prefs() -> the saved search,
 *   open(): the form takes the page, cancel(): back to the list, saved(): ask for the new list, cleared() -> Promise: start without a search, again(): the old search is back }
 * search.form(prefs)
 * The look: assets/job-search.css, on top of assets/glide.css and assets/job-feed.css. */
(function (root) {
  'use strict';
  var GO = 'g-btn g-btn--go', WRONG = {
    title: 'Type the job title you want, like "store manager".', titles: 'We look for up to 6 kinds of work. Take one out first.', long: 'Keep each job title under 60 letters.', nowhere: 'Type your city and state, or a ZIP code. For jobs from home, pick "Only remote jobs" below.', place: 'We could not find that place. Type a U.S. city and state, like "Dallas, TX", or a ZIP code.', pay: 'Type the pay as a number, or leave it empty.' };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; }
  function add(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.append(arguments[i]); return p; }
  function button(cls, words, f) { var b = el('button', cls, words); b.type = 'button'; if (f) b.addEventListener('click', f); return b; }

  function make(h) {
    var host = h.host, head = h.head, body = h.body, live = h.live;
    function form(p) {      // p: what stands in it
      var had = h.had(); h.open();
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
      var tags = h.titles(p), wanted = text('', 'store manager', 400); if (tags.length < 2) { wanted.value = tags[0] || p.title || ''; tags = []; }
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
      var go = el('button', GO, had ? 'Save and show jobs' : 'Show my jobs'), oops = el('p', 'jf-bad'); go.type = 'submit'; oops.hidden = true; oops.setAttribute('role', 'alert');
      add(f, oops, add(el('div', 'jf-acts'), go, had && button('jf-plain', 'Cancel', h.cancel)));
      add(f, had ? add(el('p', 'jf-hint jf-keeps', 'We keep this search for your next visit. '), button('jobs-more jobs-more--in', 'Clear my search', clear)) : el('p', 'jf-hint jf-keeps', 'We keep your search for your next visit. You can change or clear it here at any time.'));
      function far() { var only = get.remote.value === 'only'; place.disabled = only; get.miles.disabled = only; } get.remote.addEventListener('change', far); far();
      var wait, last = ''; place.addEventListener('input', function () {
        clearTimeout(wait); var q = place.value.trim(); if (q.length < 2 || /^\d/.test(q) || q === last) return;
        wait = setTimeout(async function () { last = q; try { var r = await h.ask({ action: 'places', q: q }); if (place.value.trim() === q) towns.replaceChildren.apply(towns, r.places.map(function (x) { var i = el('option'); i.value = x; return i; })); } catch (e) {} }, 220);
      });
      function wrong(name, why) { ['title', 'place', 'pay'].forEach(function (k) { var i = get[k], on = k === name; i.bad.hidden = !on; i.bad.textContent = on ? WRONG[why || k] : ''; if (on) { i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', i.bad.id); i.focus(); } else { i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); } }); }
      f.addEventListener('submit', async function (e) {
        e.preventDefault(); if (go.disabled) return; oops.hidden = true;
        var raw = amount.value.replace(/[$,\s]/g, ''), m = /^(\d+(?:\.\d+)?)(k?)$/i.exec(raw);
        var want = take(true); if (!want) return; if (!want.length || want.length === 1 && want[0].length < 2) return wrong('title'); if (!place.disabled && !place.value.trim()) return wrong('place', 'nowhere'); if (raw && !(m && +m[1] > 0)) return wrong('pay'); wrong('');
        go.disabled = true; go.textContent = 'Saving';
        try {
          await h.ask({ action: 'save', prefs: { title: want.join(', '), titles: want, place: place.value, miles: +get.miles.value, pay: m ? m[1] * (m[2] ? 1000 : 1) : null, pay_unit: get.pay_unit.value, remote: get.remote.value } });
          h.saved();
        } catch (x) { go.disabled = false; go.textContent = had ? 'Save and show jobs' : 'Show my jobs'; if (x.why === 'titles') wrong('title', 'titles'); else if (WRONG[x.why]) wrong(x.why); else { oops.textContent = x.why === 'sign-in' ? 'Not saved: you were signed out. Sign in again in another tab, then press the button again.' : 'Not saved. Try again in a minute.'; oops.hidden = false; } }
      });
      body.replaceChildren(f); if (had) get.title.focus();
    }
    form.n = 0;
    async function clear() {            // the server forgets the search; a press on Undo gives it back
      var b = this, was = h.prefs(); b.disabled = true; b.textContent = 'Clearing';
      try { await h.ask({ action: 'forget' }); } catch (e) { b.disabled = false; b.textContent = 'Clear my search'; return h.say('Your search was not cleared. Try again in a minute.'); }
      await h.cleared(); var first = host.querySelector('.jf-form input'); if (first) first.focus();
      h.say('Your search is cleared.', [['Undo', async function () { try { await h.ask({ action: 'save', prefs: was }); h.again(); } catch (e) { h.say('Your search did not come back. Type it again.'); } }]]);
    }
    return { form: form };
  }
  root.ATSJobSearch = { make: make };
})(window);
