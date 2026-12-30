/* find-jobs.js (12-30): "Find jobs like this". Opens a job site in a new tab, already searching. Styles: assets/job-match.css.

   var f = ATSFindJobs.mount(host, { title, place });
   f.update({ title, place })   a value that did not change leaves what the person typed alone.
   f.destroy()

   Only the title and the place go into an address, encoded, and the site is not told which page they came from.
   Nothing is requested from here: the links are plain links. */
(function (root) {
  'use strict';
  // The ATSHack browser button is not released yet. Set to true on the day it is.
  var BROWSER_BUTTON = false;

  // The public search page of each site, looked up December 30, 2026. "far": how the site is asked for remote work,
  // as a place, or as a word in the search because the site only knows towns and states.
  var SITES = [
    { name: 'LinkedIn', at: 'https://www.linkedin.com/jobs/search/', title: 'keywords', place: 'location' },
    { name: 'Indeed', at: 'https://www.indeed.com/jobs', title: 'q', place: 'l', far: true },
    { name: 'Glassdoor', at: 'https://www.glassdoor.com/Job/jobs.htm', title: 'sc.keyword', place: 'locKeyword' },
    { name: 'USAJOBS', at: 'https://www.usajobs.gov/Search/Results', title: 'k', place: 'l' }
  ];

  /** One line of plain text, at most 100 characters, safe to encode (half an emoji would throw). */
  function tidy(v) {
    var s = (typeof v === 'string' ? v : '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]+/g, ' ').replace(/\s+/g, ' ').trim();
    return Array.from(s).filter(function (c) { return !/^[\ud800-\udfff]$/.test(c); }).slice(0, 100).join('').trim();
  }
  function addresses(title, place) {
    title = tidy(title);
    // "Dallas, TX (Hybrid)": a map does not know the last part.
    place = tidy(place).replace(/\s*\((?:hybrid|remote|on-?\s?site|in[- ]person)\)$/i, '');
    if (!title) return [];
    var remote = /^(?:fully |100% )?remote\b/i.test(place);
    return SITES.map(function (s) {
      var words = title, where = place;
      if (remote) { if (s.far) where = 'Remote'; else { words = /\bremote\b/i.test(title) ? title : title + ' remote'; where = ''; } }
      return { name: s.name, url: s.at + '?' + s.title + '=' + encodeURIComponent(words) + (where ? '&' + s.place + '=' + encodeURIComponent(where) : '') };
    });
  }

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function arrow() {
    var ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
    s.setAttribute('viewBox', '0 0 12 12'); s.setAttribute('aria-hidden', 'true');
    p.setAttribute('d', 'M4 2.5h5.5V8M9.5 2.5 2.5 9.5'); s.append(p);
    return s;
  }
  var serial = 0;

  function mount(host, start) {
    var given = { title: null, place: null }, id = 'fj' + (++serial), gone = false;
    function field(key, name, auto) {
      var w = el('div', 'fj-f'), l = el('label', '', name), i = el('input');
      i.type = 'text'; i.id = l.htmlFor = id + key; i.maxLength = 100; i.autocomplete = auto; i.spellcheck = false;
      i.addEventListener('input', fill);
      w.append(l, i);
      return { wrap: w, input: i };
    }
    var title = field('t', 'Job title', 'organization-title'), place = field('p', 'City and state', 'off');
    var fields = el('div', 'fj-in'), go = el('div', 'fj-gos'), say = el('p', 'fj-say'), sayId = id + 's';
    say.id = sayId;
    var links = SITES.map(function (s) {
      var a = el('a', 'fj-go', s.name);
      a.target = '_blank'; a.rel = 'noopener noreferrer'; a.referrerPolicy = 'no-referrer';
      a.append(el('span', 'jmx-sr', ', opens in a new tab'), arrow());
      a.addEventListener('click', function (e) { if (!a.hasAttribute('href')) { e.preventDefault(); title.input.focus(); } });
      go.append(a);
      return a;
    });
    fields.append(title.wrap, place.wrap);

    function fill() {
      var to = addresses(title.input.value, place.input.value);
      links.forEach(function (a, i) {
        if (to[i]) { a.href = to[i].url; a.removeAttribute('role'); a.removeAttribute('aria-disabled'); }
        else { a.removeAttribute('href'); a.setAttribute('role', 'link'); a.setAttribute('aria-disabled', 'true'); }
      });
      say.textContent = to.length ? 'Each site opens in a new tab with only this title and place. They are separate from ATSHack.' : 'Add a job title first.';
    }
    function update(next) {
      if (gone) return;
      next = next || {};
      [['title', title], ['place', place]].forEach(function (f) {
        if (next[f[0]] === undefined) return;
        var v = tidy(next[f[0]]);
        if (v !== given[f[0]]) { given[f[0]] = v; f[1].input.value = v; }
      });
      fill();
    }

    host.classList.add('fj');
    host.replaceChildren(el('h3', 'fj-h', 'Find jobs like this'), fields, go, say);
    if (BROWSER_BUTTON) host.append(el('p', 'fj-say', 'Found one you like? The ATSHack browser button can bring it back here.'));
    update(start);
    return { update: update, destroy: function () { if (gone) return; gone = true; host.replaceChildren(); host.classList.remove('fj'); } };
  }

  root.ATSFindJobs = { mount: mount, addresses: addresses };
})(typeof window === 'undefined' ? globalThis : window);
