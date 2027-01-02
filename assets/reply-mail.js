/* assets/reply-mail.js (12-31): the person's address for applications, between our server (apply-runner/MAIL-CALLS.md) and the page. Loaded only when GET status says mail: true for this person.
 *
 * ATSReplyMailStart(o) -> Promise of ATSReplyMail, or of null when our server has nothing of it for this person    o = { calls: ATSApplyCalls.make(...), user: their id, email: the account's own email, name: the account's name, store: the jobs (assets/jobs.js), say(text, actions, bad), host: #replyHost, autopilot(): do they have Autopilot, draw(): something on the cards changed }
 *   It draws the card where companies reply (assets/reply-address.js), asks our server how it stands, and gives the others what they need:
 *   next()        which address goes on the next application, as GET mail/address says it      forget(): ask again
 *   use(), address(), mine(email), home(): is one in use, which, is this one of ours, and the inbox behind it
 *   code(x)       the code a company sent for this application, or null      tried(code)
 *   list(), sent()        every email a company wrote, the newest first, and how many applications it can be about
 *   tracks(id)    is this application live tracked: it really went out with the tracked address, and the last check of the person's Gmail rule passed. The server decides (card.live)
 *   news(id), said(id)    what a company's email said about an application      show(): opens the card
 * document 'atshack:reply': something changed. All words of a mail are somebody else's: drawn as text only. */
(function (root) {
  'use strict';
  var SOON = 5000, LATER = 30000, SEEN = 'atshack:replied';
  var WORDS = { wrong: 'That is not the code. Check it and type it again.', late: 'That code does not work any more. Press Send a new code.', gone: 'That is not open any more. Start again.', limit: 'That was often enough for today. Try again tomorrow.', send: 'Our email did not go out. Try again in a minute.', inbox: 'Type a full email address, like yourname@example.com.',
    name: 'We need your first and last name for this address. Add them under Name below, then try again.', 'not-theirs': 'Google has not told us about this address yet. Add it in Gmail first.', 'not-proven': 'The last check did not come back. Check it again.', 'not-gmail': 'This option only works with Gmail.', mail: 'Your ATSHack inbox does not answer right now. Try again in a minute.' };
  function low(v) { return String(v || '').trim().toLowerCase(); }
  function plain(address) { return String(address || '').replace(/\+[^@]*@/, '@'); }
  function halves(name) { var m = String(name || '').trim().split(/\s+/); return m.length === 2 ? m : ['', '']; }

  function start(o) {
    var mail = o.calls.mail, card = null, down = false, rows = [], timer = 0, asking = null, view = null, was = '', used = {}, busyCode = false, names = null, none = false;

    // ---------------------------------------------------------------- how it stands, in the words of the card
    function shape(c) {
      var loose_ = (c.codes || []).filter(function (x) { return x.loose; }), g = c.gmail || {}, only = c.only === 'gmail', ended = c.state === 'ending' || c.until > 0 && c.state !== 'on', on = c.state === 'on', gmail = (only || c.use === 'gmail') && g.state && g.state !== 'off', use = ended ? '' : gmail ? g.state === 'working' && (!only || g.yes && !g.broke) ? 'gmail' : '' : on ? 'own' : '';
      if (only) return { only: true, use: use, address: use ? g.address : '', to: g.address ? plain(g.address) : o.email, tag: g.address || '', forward: g.forwardTo || '', search: g.search || '', link: g.google && g.google.link || '', code: g.google && g.google.code || '', other: !!g.other, wide: !!g.wide, from: g.from || '', lastAt: g.lastAt || 0, full: !!g.full, keeps: g.keeps || 0, loose: loose_, broke: !ended && g.yes && g.broke ? g.broke.step : '',
        ended: ended ? { address: g.address, until: c.until, gmail: true } : null, setup: ended || !gmail || use || g.yes && g.broke ? '' : g.state === 'working' ? 't4' : g.state === 'confirm' ? 't2' : 't1', notes: c.notes || [], asks: c.asks || [], jobs: rows.map(function (r) { return { id: r.id, title: r.title, company: r.company }; }) };
      return { own: c.address || c.offer || '', use: use, address: use === 'gmail' ? g.address : use ? c.address : '', to: use === 'gmail' ? plain(g.address) : c.inbox || o.email, confirm: c.confirm || '', ownOn: on, gmailOn: g.state === 'working', tag: g.address || '', forward: g.forwardTo || '', search: g.search || '',
        code: g.google && g.google.code || '', link: g.google && g.google.link || '', wide: !!g.wide, other: !!g.other, spam: !!c.spam, days: 180, ended: ended ? { address: gmail ? g.address : c.address, until: c.until, gmail: !!gmail } : null,
        setup: ended ? '' : c.confirm ? 'code' : gmail && g.state !== 'working' ? g.state === 'confirm' ? 'g2' : 'g1' : '', notes: c.notes || [], asks: c.asks || [], loose: loose_, jobs: rows.map(function (r) { return { id: r.id, title: r.title, company: r.company }; }) };
    }
    async function read() {      // the newest card. A mailbox that does not answer is not a no
      var c = await mail.card(); if (c && c.reason === 'path') throw Object.assign(new Error('none'), { none: true }); if (!c || c.ok !== true) { down = !!c && c.reason === 'mail'; throw Object.assign(new Error('server'), { down: down }); } down = false; card = c;
      if (!/^(off|new)$/.test(c.state) || c.gmail && c.gmail.state !== 'off') try { var a = await o.calls.replies(); if (a && Array.isArray(a.jobs)) rows = a.jobs; } catch (e) {}
      return c;
    }
    function look() { return asking = asking || read().then(function () { move(); changed(); if (view) view.update(shape(card)); }, function (e) { none = !!e.none; changed(); if (view && e.down) view.update(null); }).finally(function () { asking = null; plan(); }); }
    function plan() {
      clearTimeout(timer); if (document.hidden || !card && !down) return; var s = card && shape(card), open = o.host.isConnected && !!o.host.getClientRects().length;
      if (busyCode || s && s.setup && open) timer = setTimeout(look, SOON); else if (down || s && (s.use || s.ended || s.broke || s.setup || s.ownOn)) timer = setTimeout(look, LATER);
    }
    document.addEventListener('visibilitychange', function () { if (!document.hidden && (card || down)) look(); });
    // how tall the card is, for its place at the next visit (assets/settings-page.js)
    function size() { setTimeout(function () { var h = o.host.firstElementChild && o.host.firstElementChild.offsetHeight; if (h && view) try { localStorage.setItem('atsReplyCard', [o.user, document.documentElement.clientWidth, h].join('|')); } catch (e) {} }, 500); }
    function changed() { size(); var k = JSON.stringify([card, down, rows]); if (k === was) return; was = k; o.draw(); document.dispatchEvent(new CustomEvent('atshack:reply')); }

    // ---------------------------------------------------------------- what a company's email said moves the job, once. What the person says themselves stays. That it was moved stands on the job itself (heard), so no other browser does it again
    var TO = { interview: { from: ['applied'], stage: { stage: 'interview' }, say: ' wants to talk to you.' }, offer: { from: ['applied', 'interview'], stage: { stage: 'offer' }, say: ' made you an offer.' }, no: { from: ['applied', 'interview'], stage: { stage: 'closed', reason: 'rejected' }, say: ' said no this time.' } }, moving = {};
    async function moveOne(r, at, said) {
      var t = TO[r.status], j = o.store.get(r.id), was; if (!t || !j || t.from.indexOf(j.stage) < 0 || +j.heard >= at || moving[r.id]) return; if (said && r.status === 'no' && j.stage !== 'applied') return;
      moving[r.id] = 1; was = { stage: j.stage, reason: j.reason, follow_up: j.follow_up, applied: j.applied };
      try { await o.store.save(r.id, Object.assign({ heard: String(at) }, t.stage)); } catch (e) { return; } finally { delete moving[r.id]; }      // the next look sees how it stands
      o.draw(); o.say((r.company || 'The company') + t.say, [['Open', function () { root.location.hash = '#jobs/' + r.id; }], ['Undo', function () { Promise.resolve(o.store.save(r.id, was)).then(function () { o.draw(); o.say('Back where it was.'); }, function () { o.say('That did not work. Try again.', null, true); }); }]]);
    }
    function seen() { var k; try { k = JSON.parse(localStorage.getItem(SEEN)); } catch (e) {} return k && k.user === o.user && k.asks ? k : { user: o.user, asks: {} }; }
    function keep(k) { try { localStorage.setItem(SEEN, JSON.stringify(k)); } catch (e) {} }
    function move() {
      var k = seen(); rows.forEach(function (r) { if (r.statusBy === 'mail') moveOne(r, r.statusAt, true); });
      var open = (card.asks || []).filter(function (a) { return !k.asks[a.id]; }); if (!open.length) return;
      k.asks = {}; card.asks.forEach(function (a) { k.asks[a.id] = 1; }); keep(k); if (view && o.host.getClientRects().length) return; o.say('An email came for one of your applications. Which one is it about?', [['Look', show]]);
    }

    // ---------------------------------------------------------------- the card's own calls: the server's answers in the card's words
    async function order(call) { var a = await call; if (a && a.ok) { card = Object.assign({}, card, a); return a; } if (a && a.reason === 'mail') down = true; return { ok: false, words: WORDS[a && a.reason] || '' }; }
    async function person() {
      if (names && names[0] && names[1]) return names; try { var a = await o.calls.me(), p = a && a.me && a.me.profile || {}; names = [p.firstName || '', p.lastName || '']; } catch (e) { names = null; } if (!names || !names[0] || !names[1]) return halves(o.name());
      return names;
    }
    async function again() { return card && (card.state === 'ending' || card.until > 0) ? order(mail.back()) : { ok: true }; }      // turned off before: on again first, or the new choice would not count
    var calls = {
      state: async function () { return shape(await read()); },
      own: async function (x) {
        var b = await again(), n, a; if (!b.ok) return b; if (card.state === 'on' && !x.to) return order(mail.choose({ use: 'own' }));
        n = await person(); a = await order(mail.open({ mail: x.to || o.email, first: n[0], last: n[1], agree: x.yes === true })); if (a.ok && card.use === 'gmail') a = await order(mail.choose({ use: 'own' })); return a;
      },
      resend: async function () { var n = await person(); return order(mail.open({ mail: card.confirm || o.email, first: n[0], last: n[1], agree: true })); },      // they said yes before the first one
      confirm: function (code) { return order(mail.confirm({ code: String(code).replace(/\D/g, '') })); },
      gmail: async function (x) { var b = await again(), n; if (!b.ok) return b; if (card.only) return order(mail.gmail({ mail: x.email })); if (!x.email) return order(mail.choose({ use: 'gmail' })); n = await person(); return order(mail.gmail({ mail: x.email, first: n[0], last: n[1], agree: x.yes === true })); },
      agree: function () { return order(mail.agree({ yes: true })); },      // only their own Gmail: the one yes, after the check passed
      test: async function () {      // two minutes, then it says where to look
        var a = await order(mail.check()); if (!a.ok) return a;
        for (var end = Date.now() + (root.ATS_REPLY_WAIT || 120000); Date.now() < end;) { await new Promise(function (y) { setTimeout(y, Math.min(SOON, (root.ATS_REPLY_WAIT || 1e9) / 4)); }); try { await read(); } catch (e) { continue; } if (card.gmail && card.gmail.state === 'working') return { ok: true, working: true }; } return { ok: true, working: false };
      },
      off: function () { return order(mail.end()); }, on: function () { return order(mail.back()); },
      letter: async function (id) { var a = await mail.letter(id); if (!a || a.ok === false) throw new Error('server'); return a; }, again: function (id) { return order(mail.again({ id: id })); }, answer: async function (x) { var a = await order(mail.answer(x)), r = a.ok && x.job && rows.filter(function (z) { return z.id === x.job; })[0]; if (r) await moveOne(Object.assign({}, r, { status: x.status }), Date.now()); return a; }
    };
    function show() { root.location.hash = '#answers'; var i = 0; (function on() { if (view && o.host.getClientRects().length) return view.show(); if (i++ < 40) setTimeout(on, 100); })(); }
    document.addEventListener('atshack:tab', function () { setTimeout(function () { if (o.host.getClientRects().length) look(); }); });

    var api = {
      look: look, show: show, down: function () { return down; },
      use: function () { return card ? shape(card).use : ''; }, address: function () { return card ? shape(card).address : ''; },
      mine: function (v) { var c = card, g = c && c.gmail || {}; return !!c && !!v && [c.address, g.address].some(function (a) { return a && low(a) === low(v); }); },
      home: function (v) { return api.mine(v) ? low(card.gmail && card.gmail.address) === low(v) ? plain(v) : card.inbox || o.email : v; },
      // a form that did not take the "+": that application goes with the normal address. Said on the job itself
      noPlus: function (id, yes) { var k = {}; try { k = JSON.parse(localStorage.getItem('atshack:noplus')) || {}; } catch (e) {} if (yes) { k[id] = 1; Object.keys(k).slice(0, -60).forEach(function (i) { delete k[i]; }); try { localStorage.setItem('atshack:noplus', JSON.stringify(k)); } catch (e) {} } return !!k[id] && !!card && shape(card).use === 'gmail'; },
      checked: function () { return card && card.gmail && card.gmail.lastAt || 0; },      // when the rule in their Gmail was last proven
      tracks: function (id) { return !!card && !down && (card.live || []).indexOf(id) >= 0; },
      next: async function () {
        if (card && !down && /^(off|closed)$/.test(card.state)) return { ok: true, address: '' }; var a = await mail.address();
        if (a && a.why === 'stale') {      // a long break: the rule in their Gmail is checked before the first application. Not back in half a minute: this one goes with the normal address
          try { await mail.check(); for (var end = Date.now() + (root.ATS_REPLY_WAIT || 30000); Date.now() < end && a.why === 'stale';) { await new Promise(function (y) { setTimeout(y, root.ATS_REPLY_WAIT ? 200 : 2000); }); a = await mail.address() || a; } } catch (e) {} look();
        }
        if (a && a.reason === 'mail') down = true; else if (a) down = false; return a || { ok: false, reason: 'mail' }; },
      forget: function () { card = null; return look(); },
      normal: function () { return calls.off().then(function (a) { look(); return a; }); },      // the person stops the setup: applications carry their normal email
      // for "Replies" on Applications. Who wrote, what kind it is and its subject: the words of the mail itself are only in their inbox
      list: function () { return [].concat.apply([], rows.map(function (r) { return (r.mails || []).map(function (m) { return { id: r.id, title: r.title, company: r.company, kind: m.kind, name: m.name || '', domain: m.domain || '', subject: m.subject || '', at: m.at }; }); })).sort(function (a, b) { return b.at - a.at; }); },
      sent: function () { return rows.length; },
      code: function (x) { var all = card && card.codes || []; return all.filter(function (c) { return !used[c.id] && !c.loose && c.till > Date.now() && (c.job === x.id || !c.job && (!(c.options || []).length || c.options.indexOf(x.id) >= 0)); }).sort(function (a, b) { return !!b.job - !!a.job || b.at - a.at; })[0] || null; },
      tried: function (c) { used[c.id] = 1; }, wants: function (yes) { if (yes === busyCode) return; busyCode = yes; if (yes) look(); },
      news: function (id) { var r = rows.filter(function (z) { return z.id === id; })[0]; return r && r.statusBy === 'mail' && /^(interview|offer)$/.test(r.status) ? { kind: r.status, at: r.statusAt } : undefined; },
      said: function (id) {
        var r = rows.filter(function (z) { return z.id === id; })[0], m = r && r.mails && r.mails[r.mails.length - 1]; if (!m) return null;
        return { head: { received: 'They got your application', question: 'They have a question', interview: 'They want to talk to you', offer: 'They made you an offer', no: 'They said no' }[m.kind] || 'They wrote back', who: [m.name, m.domain && m.domain !== m.name && '(' + m.domain + ')'].filter(Boolean).join(' '), subject: m.subject || '', at: m.at, kind: m.kind, inbox: use_() };
      }
    };
    function use_() { return card ? shape(card).to : o.email; }
    root.ATSReplyMail = api;      // before the first answer: an application pressed at once asks for the address itself
    return look().then(function () { if (none) return root.ATSReplyMail = null; view = root.ATSReplyAddress.mount({ host: o.host, live: true, email: o.email, mails: o.mails, calls: calls, say: o.say, autopilot: o.autopilot, first: card ? shape(card) : null, down: down, changed: function () { changed(); plan(); } }); was = ''; changed(); return api; });
  }
  root.ATSReplyMail = null; root.ATSReplyMailStart = start;
})(window);
