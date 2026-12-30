/* assets/apply-calls.js (12-30): EVERY call "Jobs for you" makes to our apply server, in one place. The runner is fitted to this file, and
 * scripts/job_feed/apply_stub.mjs (the stand-in) answers the same calls. OFF: nothing loads it until window.ATS_APPLY holds the server's address (account.html).
 *
 * "there" = answers like this today in apply-runner/src/phone.mjs on branch apply-phone-1230.      "NEW" = the page needs it, the runner does not have it yet.
 * Every call carries the person's own sign-in:  Authorization: Bearer <token>.   No or old sign-in: status 401.   All bodies are JSON.
 *
 * GET    jobs                    there   { jobs: [card], sites: ['greenhouse', ...] the systems we can fill in,
 *                                NEW       quick: ['lever', ...] systems whose forms usually leave the person two questions or fewer (from the runner's own counts, never guessed),
 *                                NEW       today: { sent, limit } in the person's own time zone }
 * POST   jobs                    there   { facts: {}, applications: [application] } -> { ok, jobs: [card], refused: [{ id, reason }] }. The page hands over one at a time
 * POST   jobs/:id/send           there   { seen, answers: { question: answer or [answers] }, agreed: { id: true | choice | typed name } } -> { ok } or { ok: false, reason, job: card }
 *                                NEW       use: 'tailored' | 'own'   which resume goes out
 * POST   jobs/:id/later          there   to the end of the line
 * DELETE jobs/:id                there   take it out; what we filled in is deleted
 * GET    jobs/:id/resume         there   the file itself (application/pdf).      NEW  ?use=own   the resume as the person has it, not the tailored one
 * POST   stop                    there   nothing that was not sent yet goes out. What waits ends as { state: 'needs you', code: 'stopped' }
 * GET    answers                 NEW     { answers: [kept] }     kept = { ask, answer, options: [..] or [], kind }
 * PUT    answers                 NEW     { answers: [kept] } -> { ok }     adds or replaces by "ask". The runner uses them for the same question on the next form
 * DELETE answers                 NEW     { ask } or { all: true } -> { ok }
 *
 * application  there  { id (the row in My jobs), url, title, company, country, resume: { name, type, base64 }, resumeText, letter?, profile, approvedAt, mode: 'review', strong, show: { place, pay } }
 *              NEW    tailor: true    write a version of this resume for this job, only with what is already in it, and show what changed before it goes
 *              NEW    show.feed       the job's number in the feed (server/job-feed), so the list can say how it stands. Given back as card.feed
 * card         there  { id, title, company, place, pay, link, resume (file name), state, code, why, proof, at, seen, rows: [[question, answer]], asks: [ask], agrees: [agree] }
 *              NEW    feed;  tailored: { from (name of the resume it was made of), changes: [{ was, now }] } or null (then "resume" is their own)
 *   state      queued | working | check (waits for the person's Send) | sending | sent (only with the company's own confirmation, its words in proof) |
 *              confirm with employer | not confirmed | needs you (code says why: stopped, ...) | failed
 *   ask        { ask, kind: 'yesno' | 'choice' | 'many' | 'text' | 'long', options, max?, now? (the form's own value), aboutUs? (only the person can say) }
 *   agree      { id, text (the company's words, all of them), kind: 'tick' | 'choice' | 'sign', options?, links: [{ text, url }] }
 *   reason     link, limit, daily, company-limit, duplicate, approval, fields, busy, server-off, chrome-only (= not from our server), changed, questions, closed
 *
 * From the feed (server/job-feed, same names as cloud/feed-server-1230) this page asks status, list, job, check, needs, save and places; see assets/job-feed.js.
 *              NEW    in each job of "list":  system  and  top: up to 3 things the job asks for that are on the resume. Both are in core.mjs on this branch */
(function (root) {
  'use strict';
  function make(o) {      // o: { base, token() -> Promise of the sign-in }
    async function call(method, path, body, ms) {
      if (root.navigator.onLine === false) throw new TypeError('Failed to fetch');
      var token = await o.token(), stop = new AbortController(), t = setTimeout(function () { stop.abort(); }, ms || 20000);
      try {
        var r = await fetch(o.base + '/' + path, { method: method, signal: stop.signal, headers: Object.assign({ Authorization: 'Bearer ' + token }, body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined });
        if (r.status === 401) throw new Error('signed-out');
        if (r.status >= 500) throw new Error('server');
        if (/^application\/pdf/.test(r.headers.get('Content-Type') || '')) return new Uint8Array(await r.arrayBuffer());
        return await r.json();
      } finally { clearTimeout(t); }
    }
    function one(id, part) { return 'jobs/' + encodeURIComponent(id) + (part ? '/' + part : ''); }
    return {
      jobs: function () { return call('GET', 'jobs'); },
      hand: function (application, facts) { return call('POST', 'jobs', { facts: facts || {}, applications: [application] }, 60000); },
      send: function (id, said) { return call('POST', one(id, 'send'), said); },
      later: function (id) { return call('POST', one(id, 'later')); },
      remove: function (id) { return call('DELETE', one(id)); },
      resume: async function (id, use) { var b = await call('GET', one(id, 'resume') + (use === 'own' ? '?use=own' : '')), text = ''; if (!(b instanceof Uint8Array)) throw new Error('no file'); for (var i = 0; i < b.length; i += 8192) text += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return root.btoa(text); },
      stop: function () { return call('POST', 'stop'); },
      answers: function () { return call('GET', 'answers'); },
      keep: function (list) { return call('PUT', 'answers', { answers: list }); },
      forget: function (ask) { return call('DELETE', 'answers', ask ? { ask: ask } : { all: true }); }
    };
  }
  root.ATSApplyCalls = { make: make };
})(window);
