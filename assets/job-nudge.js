/* job-nudge.js (12-30): on the dashboard: how many saved jobs still have the old resume, and one button that gets them ready.
 *
 *   var nudge = ATSJobNudge.mount(host, { jobs, plan, packUses, tailorAll: function (ids) {}, buyPack: function () {} });
 *   nudge.update({ jobs, packUses }); nudge.destroy();
 *
 * jobs       [{ id, stage, resumeId, posting }]. Only jobs with stage 'saved' (or no stage) count. A job is ready when it has resumeId, resume_id or resume.
 *            posting: '' or null means its text is not saved yet, so it cannot be matched and is left out of the button. Not passing the field at all is fine.
 * plan       'pro' or 'free'. packUses: resumes left on the 10-pack. For Pro you may pass what is left this month as proLeft.
 * tailorAll  gets exactly the ids the button named. With no uses left the host takes the payment first: $1 for each id. May return a Promise.
 *
 * Every number is counted from what is passed in. Nothing waits: the host is empty. No network calls. Needs ats-tokens.css and sell-lines.css.
 */
(function (root) {
  'use strict';
  var SHOW = 'a';   // the one switch: 'a' or 'b' is the wording, '' turns the block off

  var EACH = 1, PACK = { price: 5, uses: 10 }, PACK_LEADS_FROM = 5;

  function whole(v) { v = Math.floor(Number(v)); return v > 0 ? v : 0; }
  function has(v) { return !(v === undefined || v === null || v === '' || v === false); }
  function plural(n, one, many) { return n === 1 ? one : many; }

  function read(o) {
    var seen = {}, saved = (Array.isArray(o.jobs) ? o.jobs : []).filter(function (j) {
      if (!j || typeof j !== 'object' || !has(j.id) || seen['#' + j.id] || (has(j.stage) && j.stage !== 'saved')) return false;
      return (seen['#' + j.id] = true);
    });
    var old = saved.filter(function (j) { return !(has(j.resumeId) || has(j.resume_id) || has(j.resume)); });
    var can = old.filter(function (j) { return !('posting' in j) || (typeof j.posting === 'string' && j.posting.trim()); });
    var pro = o.plan === 'pro', left = pro ? (o.proLeft === undefined ? Infinity : whole(o.proLeft)) : whole(o.packUses);
    return { saved: saved.length, ready: saved.length - old.length, old: old.length, ids: can.map(function (j) { return j.id; }), pro: pro, left: left };
  }

  // the words, no page needed
  function say(o) {
    var c = read(o), n = c.ids.length, b = SHOW === 'b', out = { counts: c, state: '', head: [], line: '', main: null, side: null };
    if (!n || (c.pro && !c.left)) return null;
    out.head = b ? [[c.old], ' of your ', [c.saved], ' saved ' + plural(c.saved, 'job', 'jobs') + ' still ' + plural(c.old, 'has', 'have') + ' your old resume.']
      : [[c.saved], plural(c.saved, ' job saved. ', ' jobs saved. '), [c.ready || 'No'], plural(c.ready || 1, ' resume ready. ', ' resumes ready. '), [c.old], plural(c.old, ' still has your old resume.', ' still have your old resume.')];
    function all(k) { return k === 1 ? (c.old === 1 ? (b ? 'Match it' : 'Get it ready') : (b ? 'Match 1' : 'Get 1 ready')) : (b ? 'Match ' : 'Get ') + (k === c.old ? 'all ' : '') + k + (b ? '' : ' ready'); }
    if (c.left) {
      var k = Math.min(n, c.left);
      out.state = c.pro ? 'pro' : 'uses'; out.main = { text: all(k), ids: c.ids.slice(0, k) };
      out.line = c.pro ? 'Included in Pro.' : 'You have ' + c.left + plural(c.left, ' resume', ' resumes') + ' left on your pack.';
    } else if (n >= PACK_LEADS_FROM) {
      out.state = 'pack'; out.main = { text: 'Get ' + PACK.uses + ' resumes, $' + PACK.price, pack: true };
      out.line = n <= PACK.uses ? 'Covers all ' + n + (n < PACK.uses ? ', with ' + (PACK.uses - n) + ' left for your next jobs' : '') + '. ' + (n * EACH > PACK.price ? 'One at a time, that is $' + n * EACH + '.' : 'They never expire.') : 'Covers ' + PACK.uses + ' of the ' + n + ', at 50 cents each instead of $1.';
    } else {
      out.state = 'single'; out.main = { text: all(n) + ', $' + n * EACH, ids: c.ids.slice() };
      if (n > 1) out.side = { text: PACK.uses + ' resumes, $' + PACK.price, note: 'Better deal: 50 cents each', pack: true };
      out.line = 'One resume written for each job, from what is already on yours.';
    }
    if (n < c.old) out.missing = c.old - n === 1 ? '1 has no job posting saved. Add it to get that one ready too.' : c.old - n + ' have no job posting saved. Add it to get those ready too.';
    return out;
  }

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }

  // one sentence to a line
  function fillHead(head, parts) {
    var row = el('span', 'sl-row');
    parts.forEach(function (p) {
      if (typeof p !== 'string') return row.append(el('b', 'sl-num', String(p[0])));
      p.replace(/\. /g, '.\n').split('\n').forEach(function (s, i) { if (i) { head.append(row, ' '); row = el('span', 'sl-row'); } if (s) row.append(s); });
    });
    head.append(row);
  }

  function mount(host, opts) {
    var o = Object.assign({}, opts), box = null, key = '', seen = null, counted = '', busy = false, gone = false;
    function count(what, state) { try { root.ATSAnalytics.track('sell_line_' + what, { block: 'saved_jobs', wording: SHOW, state: state }); } catch (e) {} }
    function clear() { if (seen) seen.disconnect(); seen = null; if (box) box.remove(); box = null; key = ''; }

    function draw() {
      if (gone || busy) return;
      var t = SHOW ? say(o) : null;
      if (!t) return clear();
      var k = JSON.stringify([t, t.counts.ids]);
      if (k === key) return;   // the same words: nothing on the page moves
      clear(); key = k;
      box = el('section', 'sl sl-jobs is-' + t.state);
      var words = el('div', 'sl-words'), head = el('h3', 'sl-head'), acts = el('div', 'sl-acts'), note = el('p', 'sl-fine sl-status');
      note.setAttribute('role', 'status');
      fillHead(head, t.head);
      words.append(head);
      if (t.counts.saved <= 20) {   // one small page for each saved job
        var row = el('div', 'sl-pages'); row.setAttribute('aria-hidden', 'true');
        for (var i = 0; i < t.counts.saved; i++) row.append(el('i', i < t.counts.ready ? 'is-ready' : ''));
        words.append(row);
      }
      words.append(el('p', 'sl-line', t.line));
      function button(cls, what, name) {
        var b = el('button', 'btn sl-btn ' + cls, what.text);
        b.type = 'button';
        b.addEventListener('click', function () {
          if (busy) return;
          count('clicked', t.state + '_' + name); busy = true; note.textContent = '';
          acts.querySelectorAll('button').forEach(function (x) { x.disabled = true; });
          var done = function (failed) {
            busy = false;
            if (gone) return;
            acts.querySelectorAll('button').forEach(function (x) { x.disabled = false; });
            if (failed) { note.textContent = 'That did not go through. Please try again.'; return; }
            draw();
          };
          var r; try { r = what.pack ? o.buyPack() : o.tailorAll(what.ids.slice()); } catch (e) { return done(true); }
          Promise.resolve(r).then(function (v) { done(v === false); }, function () { done(true); });
        });
        return b;
      }
      acts.append(button('btn--main', t.main, 'main'));
      if (t.side) { var pair = el('div', 'sl-side'); pair.append(button('btn--out', t.side, 'pack'), el('p', 'sl-fine', t.side.note)); acts.append(pair); }
      box.append(words, acts);
      if (t.missing) words.append(el('p', 'sl-fine', t.missing));
      box.append(note); host.append(box);
      if (counted !== t.state && root.IntersectionObserver) {
        var watch = seen = new IntersectionObserver(function (e) { if (e.some(function (x) { return x.isIntersecting; })) { watch.disconnect(); counted = t.state; count('shown', t.state); } }, { threshold: 0.5 });
        watch.observe(acts);
      }
    }
    draw();
    return { update: function (more) { Object.assign(o, more); draw(); }, destroy: function () { gone = true; clear(); } };
  }

  root.ATSJobNudge = { mount: mount, say: say };
})(typeof window === 'undefined' ? globalThis : window);
