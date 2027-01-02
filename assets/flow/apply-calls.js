/* assets/apply-calls.js (12-30): EVERY call the dashboard makes to our apply server, in one place. What goes in and comes back is written down in
 * apply-runner/DASHBOARD-CALLS.md; scripts/job_feed/apply_stub.mjs (the stand-in for tests) answers the same calls.
 * Every call carries the person's own sign-in: Authorization: Bearer <token>. No or old sign-in: status 401. */
(function (root) {
  'use strict';
  function whose(token) { try { return JSON.parse(root.atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub || ''; } catch (e) { return ''; } }
  function make(o) {      // o: { base, token() -> Promise of the sign-in, who: the id of the person whose page this is }
    async function call(method, path, body, ms) {
      if (root.navigator.onLine === false) throw new TypeError('Failed to fetch');
      var token = await o.token(); if (o.who && whose(token) && whose(token) !== o.who) throw new Error('signed-out');      // somebody else signed in in another tab: this page still holds the first person's answers and resume
      var stop = new AbortController(), t = setTimeout(function () { stop.abort(); }, ms || 20000);
      try {
        var r = await fetch(o.base + '/' + path, { method: method, keepalive: method === 'DELETE' || /\/(answer|code)$/.test(path) && JSON.stringify(body).length < 30000, signal: stop.signal, headers: Object.assign({ Authorization: 'Bearer ' + token }, body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined });
        if (r.status === 401) throw new Error('signed-out');
        if (r.status >= 500) throw new Error('server');
        if (r.ok && !/json/.test(r.headers.get('Content-Type') || '')) return await r.blob();
        if (r.status === 404 && (method === 'DELETE' && /^jobs/.test(path) || /^jobs\/.+\/stop$/.test(path))) return { ok: true, gone: true };      // it is gone already
        return await r.json();
      } finally { clearTimeout(t); }
    }
    function tz() { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined; } catch (e) { return undefined; } }      // whose day it is: the limit counts by theirs
    async function sure(answer) { var a = await answer; if (!a || a.ok !== true) throw new Error('server'); return a; }       // "Deleted" is only said when it is
    function one(id, part) { return 'jobs/' + encodeURIComponent(id) + (part ? '/' + part : ''); }
    function yours(id, part) { return 'autopilot/yours/' + encodeURIComponent(id) + (part ? '/' + part : ''); }      // one job the person finishes
    return {
      origin: new URL(o.base, root.location.href).origin,
      status: function () { return call('GET', 'status'); },
      look: function (url) { return call('GET', 'look?url=' + encodeURIComponent(url)); },      // before anything is made: { letter: 'file' | 'text' | '' (their form has no place for one), closed }. An older server answers 404: then nobody knows yet
      jobs: function () { return call('GET', 'jobs'); },
      hand: function (application, facts, tomorrow, picked) { return call('POST', 'jobs', { facts: facts || {}, applications: [application], tz: tz(), tomorrow: tomorrow || undefined, picked: picked === true || undefined }, 60000); },
      send: function (id, said) { return call('POST', one(id, 'send'), Object.assign({ tz: tz() }, said)); },
      answer: function (id, said) { return call('POST', one(id, 'answer'), said); },
      code: function (id, said) { return call('POST', one(id, 'code'), said); },
      stopOne: function (id) { return call('POST', one(id, 'stop'), {}); },
      unconsent: function (id) { return call('DELETE', id ? one(id, 'consent') : 'consent'); },
      consentAll: function (said) { return call('PUT', 'consent', said); },
      again: function (id) { return call('POST', one(id, 'again'), {}); },
      told: function (id, sent) { return call('POST', one(id, 'told'), { sent: sent === true }); },      // one that nobody could tell: it went through, or send it again
      later: function (id) { return call('POST', one(id, 'later')); },
      remove: async function (id) { var a = await call('DELETE', one(id)); if (!a || a.ok !== true) throw new Error(a && a.reason === 'closing' ? 'closing' : 'server'); return a; },
      resume: async function (id) { var file = await call('GET', one(id, 'resume')), text = '', b; if (!(file instanceof Blob)) throw new Error('no file'); if (!/pdf/.test(file.type)) return { file: file }; b = new Uint8Array(await file.arrayBuffer()); for (var i = 0; i < b.length; i += 8192) text += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return { pdf: root.btoa(text) }; },      // the resume and the letter as our server will send them
      letter: async function (id) { var file = await call('GET', one(id, 'letter')), text = '', b; if (!(file instanceof Blob)) throw new Error('no file'); if (!/pdf/.test(file.type)) return { file: file }; b = new Uint8Array(await file.arrayBuffer()); for (var i = 0; i < b.length; i += 8192) text += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return { pdf: root.btoa(text) }; },
      picture: async function (id) { var b = await call('GET', one(id, 'picture')); if (!(b instanceof Blob)) throw new Error('no file'); return b; },
      copy: function (id) { return call('GET', one(id, 'copy')); },
      live: function (id) { return call('POST', one(id, 'live')); },
      effort: function (id, spent) { return call('POST', one(id, 'effort'), spent); },
      me: function () { return call('GET', 'me'); },
      saveMe: function (me) { return call('PUT', 'me', { me: me }); },
      still: function (ids) { return call('POST', 'me/still', { ids: ids }); },      // "Still right?": yes, as it was
      choices: function (x) { return call('PUT', 'choices', x); },      // { first: show me each one before it goes, mails: the two emails about their applications, on or off }, for every device of theirs
      dropMe: function () { return sure(call('DELETE', 'me')); },
      stop: function () { return call('POST', 'stop'); },
      answers: function () { return call('GET', 'answers'); },
      keep: function (list) { return call('PUT', 'answers', { answers: list }); },
      auto: {      // Autopilot, apply-runner/AUTOPILOT-CALLS.md
        get: function () { return call('GET', 'autopilot'); }, save: function (x) { return call('PUT', 'autopilot', x, 60000); }, fits: function (rules) { return call('POST', 'autopilot/fits', { rules: rules }, 30000); },
        first: function (out) { return call('POST', 'autopilot/first', { out: out }, 60000); }, start: function (x) { return call('POST', 'autopilot/start', x); }, pause: function () { return call('POST', 'autopilot/pause'); },
        yes: function (ids) { return call('POST', 'autopilot/yes', { ids: ids }); }, no: function (ids) { return call('POST', 'autopilot/no', { ids: ids }); },
        one: function (id) { return call('GET', yours(id)); }, open: function (id) { return call('POST', yours(id, 'open')); }, done: function (id, said) { return call('POST', yours(id, 'done'), said, 60000); }, mine: function (id) { return call('POST', yours(id, 'sent')); }, drop: function (id) { return call('DELETE', yours(id)); },
        resume: function () { return call('POST', 'autopilot/resume'); }, resumeGone: function (id) { return call('POST', 'autopilot/resume-gone', { id: id }); }, withdraw: function () { return call('POST', 'autopilot/withdraw'); }, log: function (before) { return call('GET', 'autopilot/log' + (before ? '?before=' + encodeURIComponent(before) : '')); }
      },
      replies: function () { return call('GET', 'replies'); },
      // the person's address for applications (apply-runner/MAIL-CALLS.md). Only assets/reply-mail.js uses these, and only when status() says mail: true
      mail: { card: function () { return call('GET', 'mail'); }, address: function () { return call('GET', 'mail/address'); }, letter: function (id) { return call('GET', 'mail/letter/' + encodeURIComponent(id)); }, open: function (x) { return call('POST', 'mail/open', x); }, confirm: function (x) { return call('POST', 'mail/confirm', x); }, gmail: function (x) { return call('POST', 'mail/gmail', x); }, agree: function (x) { return call('POST', 'mail/agree', x); },
        check: function () { return call('POST', 'mail/check', {}); }, choose: function (x) { return call('POST', 'mail/choose', x); }, end: function () { return call('POST', 'mail/end', {}); }, back: function () { return call('POST', 'mail/back', {}); }, again: function (x) { return call('POST', 'mail/again', x); }, answer: function (x) { return call('POST', 'mail/answer', x); } },
      forget: function (ask) { return sure(call('DELETE', 'answers', ask ? { ask: ask } : { all: true })); }
    };
  }
  root.ATSApplyCalls = { make: make };
})(window);
