/* assets/reply-address.js (12-31): where companies reply. The card on top of My answers (#replyHost), and its short row for Autopilot. For Pro only, and optional: who skips it gets the replies in their normal email.
 *
 * Loaded only for a person whose apply server has the mailbox (assets/reply-mail.js, which also gives it its calls). mount() draws nothing unless live: true comes along.
 *
 * ATSReplyAddress.mount(o)    o = { host, live, email: the person's normal email, calls, say(text, actions), changed(address): the address on new applications is another one now, first: the state it starts with, down: the mailbox does not answer } -> { address(), show(), update(state): a newer state, null: the mailbox does not answer }
 * ATSReplyAddress.short(node, o)    the row "Where should companies reply?" with Choose; o = { go() }. Empty once an address is in use or while it is not live
 * calls (assets/reply-mail.js maps the server's names, apply-runner/MAIL-CALLS.md):
 *   state()            -> { own: the inbox we offer, use: '' | 'own' | 'gmail', address: the one in use, to: where the replies go, confirm: the inbox that waits for its code, ownOn, gmailOn: set up already, tag, forward, search, code, link: what the Gmail steps need, wide, other, spam: what went wrong there,
 *                          days: how long replies still reach them after turning it off, ended: { address, until, gmail } once it is off, setup: '' | 'code' | 'g1' | 'g2' the step that is open, notes, asks: as the server gives them, jobs: [{ id, title, company }] to pick from }
 *   own({ yes, to })   we email a 6-digit code (to: another inbox)          confirm(code) -> { ok, words }          resend()
 *   gmail({ yes, email }) without an email: the one that works already      test() -> { working } once our own email came back
 *   off()  on()        letter(id) -> { from, subject, text, files, at, checked }          again(id)          answer({ id, job, status })
 * A Gmail address is never built from another provider's address, and nothing the server did not send is shown as a fact. The line under the Gmail field keeps its room, so nothing moves while typing.
 * The look: assets/reply-address.css. */
(function (root) {
  'use strict';
  var CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>', STEPS = ['Forwarding', 'Confirm', 'Filter', 'Check'], KINDS = [['received', 'They got it'], ['question', 'A question'], ['interview', 'Interview'], ['offer', 'An offer'], ['no', 'They said no']];
  var KNOWN = { 'aol.com': 'an AOL', 'yahoo.com': 'a Yahoo', 'ymail.com': 'a Yahoo', 'outlook.com': 'an Outlook', 'hotmail.com': 'a Hotmail', 'live.com': 'an Outlook', 'icloud.com': 'an iCloud', 'me.com': 'an iCloud' };
  var live = null;
  function esc(s) { var d = document.createElement('div'); d.textContent = s == null ? '' : s; return d.innerHTML.replace(/"/g, '&quot;'); }
  // what the person typed as their Gmail: only for a Gmail address there is a "+jobs" one
  function domain(v) { return (v.trim().toLowerCase().split('@')[1] || ''); }
  function typo(v) { return /^(gmial|gmai|gmal|gmil|gnail|gmaill|gamil|gmail)\.(com|co|con|cm|om|net)$/.test(domain(v)) && domain(v) !== 'gmail.com'; }
  function other(v) { var d = domain(v); return /\.[a-z]{2,}$/.test(d) && !typo(v) && !/^(gmail|googlemail)\.com$/.test(d) && 'googlemail.com'.indexOf(d) !== 0 ? d : ''; }
  function plus(v) { var a = v.toLowerCase().replace(/\s/g, '').split('@'); return (other(v) || typo(v) ? 'yourname' : a[0].split('+')[0] || 'yourname') + '+jobs@' + (a[1] === 'googlemail.com' ? a[1] : 'gmail.com'); }
  function good(v) { return /^[a-z0-9.]{3,}(\+[a-z0-9]+)?(@(gmail|googlemail)\.com)?$/i.test(v.trim()); }

  function mount(o) {
    var host = o.host; if (!host) return null; if (o.live !== true || !o.calls) { host.hidden = true; host.replaceChildren(); return null; }
    var s = null, down = o.down === true, at = 'load', pick = 'own', gm = '', yes = false, err = '', off = false, busy = '', picks = {}, told = '', to = '', drawn = '';
    function address() { return s && s.use ? s.address : o.email; }
    function tag() { return s && s.tag && !gm ? s.tag : plus(gm); }
    function place(x) { return x.ended ? 'ended' : x.setup || (x.use ? 'on' : 'pick'); }
    function day(t) { return new Date(t).toLocaleDateString('en-US', Object.assign({ month: 'long', day: 'numeric' }, new Date(t).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' })); }
    // ---- mails that need the person: which application it is about, and what did not get through ----
    function who(m) { var a = m.name || m.sender || m.domain || 'Somebody'; return a + (m.domain && m.domain !== a ? ' (' + m.domain + ')' : ''); }
    function askOf(a) {
      var lost = { 'too-big': 'An email from ' + (a.domain || 'a company') + ' was too large to forward.', unread: 'An email from ' + (a.domain || 'a company') + ' reached us, but we could not open it.', 'too-many': 'So many emails came for you today that we could not take one from ' + (a.domain || 'a company') + '.' }[a.kind], id = ' data-id="' + esc(a.id) + '"';
      if (lost) return '<div class="rp-ask"><b>' + esc(lost) + '</b><span>Please write to them.</span><div>' + btn('Done', 'none', false, id) + '</div></div>';
      var first = (a.jobs || []).map(function (j) { return s.jobs.filter(function (x) { return x.id === j; })[0]; }).filter(Boolean), all = first.concat(s.jobs.filter(function (x) { return first.indexOf(x) < 0; })), said = picks[a.id] || (picks[a.id] = { job: first[0] ? first[0].id : '', status: a.kind || '' });
      function options(list, now, empty) { return (empty ? '<option value="">' + empty + '</option>' : '') + list.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (x[0] === now ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join(''); }
      return '<div class="rp-ask"><b>Which application is this?</b><span>' + esc(who(a)) + ', ' + day(a.at) + (a.subject ? ': \u201c' + esc(a.subject) + '\u201d' : '') + '</span><div class="rp-two"><label>Application<select data-pick="job"' + id + '>' + options(all.map(function (x) { return [x.id, [x.title, x.company].filter(Boolean).join(', ')]; }), said.job, 'Pick one') + '</select></label><label>What they say<select data-pick="status"' + id + '>' + options(KINDS, said.status, 'Pick one') + '</select></label></div><p class="rp-bad" role="alert"' + (said.bad ? '' : ' hidden') + '>Pick the application and what they say.</p><div>'
        + btn('Save', 'answer', true, id) + (a.mail ? btn('Read it', 'read', false, ' data-id="' + esc(a.mail) + '"') : '') + btn('Not about an application', 'none', false, id) + '</div></div>';
    }
    function noteOf(m) {
      var out = m.way === 'out', t = { quiet: 'We could not check who sent this, so we did not forward it.', trying: 'It did not get through yet. We keep trying.', failed: out ? 'Your answer did not get through to them.' : 'It did not get through to your inbox.', unsure: 'We passed it on, but never heard if it arrived.' }[m.state], id = ' data-id="' + esc(m.id) + '"';
      return t ? '<div class="rp-ask"><b>' + (out ? 'Your answer' : 'Email from ' + esc(who(m))) + ', ' + day(m.at) + '</b><span>' + t + '</span><div>' + btn('Read it', 'read', false, id) + (m.state === 'trying' ? '' : btn(m.state === 'quiet' ? 'Forward it anyway' : 'Try again', 'again', false, id)) + '</div></div>' : '';
    }
    function open_() { return (s.spam ? '<div class="rp-ask"><b>We stopped forwarding</b><span>You marked one of our emails as spam. New emails wait here.</span><div>' + btn('Start again', 'on', true) + '</div></div>' : '') + s.asks.map(askOf).join('') + s.notes.map(noteOf).join(''); }
    async function read_(b) {
      b.disabled = true; try { var m = await o.calls.letter(b.dataset.id), d = document.createElement('dialog'), h = document.createElement('h2'), p = document.createElement('p'), t = document.createElement('p'), x = document.createElement('button'), w = document.createElement('header'); d.className = 'ap__dlg rp-letter'; h.id = 'rpLetter'; d.setAttribute('aria-labelledby', h.id);
        h.textContent = m.subject || 'No subject'; x.type = 'button'; x.className = 'g-btn'; x.textContent = 'Close'; x.onclick = function () { d.close(); }; w.append(h, x); p.className = 'rp-soft'; p.textContent = 'From ' + m.from + ', ' + day(m.at) + (m.checked === false ? '. We could not check that it really came from them.' : ''); t.className = 'rp-text'; t.textContent = m.text || 'This email has no text.'; d.append(w, p, t);
        if ((m.files || []).length) { var f = document.createElement('p'); f.className = 'rp-soft'; f.textContent = 'With files we do not open: ' + m.files.map(function (z) { return z.name || z; }).join(', '); d.append(f); }
        d.addEventListener('close', function () { d.remove(); if (b.isConnected) b.focus({ preventScroll: true }); }); document.body.append(d); d.showModal(); } catch (e) { o.say('It did not open. Try again.'); } b.disabled = false;
    }
    function btn(words, act, main, more) { return '<button type="button" class="g-btn' + (main ? ' g-btn--main' : '') + '" data-ml="' + act + '"' + (more || '') + '>' + words + '</button>'; }
    function link(words, act) { return '<button type="button" class="st-link" data-ml="' + act + '">' + words + '</button>'; }
    function breaks(t) { return esc(t).replace('@', '<wbr>@'); }
    function copy(t, words) { return '<button type="button" class="g-btn" data-ml="copy" data-t="' + esc(t) + '">' + (words || 'Copy') + '</button>'; }
    function steps(n) { return '<ol class="rp-steps" aria-label="Step ' + n + ' of 4">' + STEPS.map(function (x, i) { return '<li class="' + (i + 1 < n ? 'is-ok' : i + 1 === n ? 'is-at' : '') + '"' + (i + 1 === n ? ' aria-current="step"' : '') + '><i>' + (i + 1 < n ? CHECK : i + 1) + '</i>' + x + '</li>'; }).join('') + '</ol>'; }
    function nav(words, to, back) { return '<div class="rp-do">' + btn(words, to, true) + btn('Back', back) + '</div>'; }
    function hint() {
      var d = other(gm), bad = err === 'g'; if (d) return '<span class="is-bad">' + (KNOWN[d] ? 'That is ' + KNOWN[d] + ' address' : 'That is not a Gmail address') + '. This option only works with Gmail.</span> ' + link('Use the ATSHack inbox', 'own');
      if (typo(gm) && (domain(gm) !== 'gmail.co' || bad)) return '<span class="is-bad">Did you mean @gmail.com?</span> ' + link('Yes, fix it', 'fix'); return bad ? '<span class="is-bad">Type your full Gmail address, like yourname@gmail.com.</span>' : 'This option only works with Gmail.';
    }
    var V = {
      load: function () { return '<h2 class="g-h2">Where should companies reply?</h2><p class="rp-soft">Loading.</p>'; },
      lost: function () { return '<h2 class="g-h2">Where should companies reply?</h2><p class="rp-soft">' + (down ? 'Your ATSHack inbox does not answer right now. New applications wait until it does, so none goes out with an address that does not work. Nothing is lost.' : 'This did not load. Check your connection.') + '</p><div class="rp-do">' + btn('Try again', 'load') + '</div>'; },
      pick: function () {
        told = s.own;      // what we offer is their name. If that one is not free, the address that is theirs is said with the code
        return '<h2 class="g-h2">Where should companies reply?</h2><p class="rp-soft">Then we can match every answer to the right job and tell you.</p><div class="rp-ways" role="radiogroup" aria-label="Where should companies reply">'
          + '<button type="button" role="radio" aria-checked="' + (pick === 'own') + '" tabindex="' + (pick === 'own' ? 0 : -1) + '" data-ml="own"><i></i><span><b>ATSHack inbox <em>Easiest</em></b><span>Companies see ' + (s.own ? '<u>' + esc(s.own) + '</u>' : 'an ATSHack address with your name') + '. We sort the replies and forward them to your own email. Gmail, Yahoo, AOL, any email works.</span></span></button>'
          + '<button type="button" role="radio" aria-checked="' + (pick === 'gmail') + '" tabindex="' + (pick === 'gmail' ? 0 : -1) + '" data-ml="gmail"><i></i><span><b>My own Gmail</b><span>Companies see <u id="rpSees">' + esc(plus(gm)) + '</u>. It is still your Gmail. Set it up once, on a computer.</span></span></button></div>'
          + (pick === 'gmail' && s.use === 'own' ? '<p class="rp-soft rp-still">Replies to applications you already sent still come to ' + breaks(s.address) + ', and we keep forwarding them to ' + breaks(s.to) + '.</p>' : '') + (pick === 'gmail' && !s.gmailOn ? '<label class="rp-gm">Your Gmail address<input type="text" id="rpGmail" value="' + esc(gm) + '" placeholder="yourname@gmail.com" autocomplete="off" autocapitalize="none" spellcheck="false" aria-describedby="rpHint"></label><p class="rp-hint" id="rpHint" role="status">' + hint() + '</p>' : '')
          + (ready() ? '' : '<label class="rp-yes"><input type="checkbox" id="rpYes"' + (yes ? ' checked' : '') + '><span>Yes, ATSHack may receive replies to my applications' + (pick === 'own' ? ' and forward them to me' : '') + '.</span></label>') + '<p class="rp-bad" id="rpBad" role="alert"' + (err && err !== 'g' ? '' : ' hidden') + '>' + (err === 'g' ? '' : esc(err)) + '</p>'
          + btn(pick === 'own' || s.gmailOn ? 'Use this address' : 'Start the setup', 'go', true) + '' + (s.use ? '<p class="rp-links">' + link('Back', 'pick') + '</p>' : '<p class="rp-soft rp-skip">You can skip this. Companies will reply to your normal email, and you update the job yourself.</p>') + '';
      },
      code: function () { return '<h2 class="g-h2">Check your email</h2><p class="rp-soft">We sent a 6-digit code to <b>' + esc(s.confirm || o.email) + '</b>. Replies will go there.' + (s.use ? ' Until you type it, they go to ' + esc(s.to) + '.' : told && s.own !== told ? ' Your address is <b>' + breaks(s.own) + '</b>.' : '') + '</p><div class="rp-code"><input type="text" id="rpCode" inputmode="numeric" autocomplete="one-time-code" maxlength="12" placeholder="6 digits" aria-label="6-digit code" aria-describedby="rpBad">' + btn('Confirm', 'confirm', true, ' disabled') + '</div><p class="rp-bad" id="rpBad" role="alert"' + (err ? '' : ' hidden') + '>' + esc(err) + '</p><p class="rp-soft rp-links">It works for 30 minutes. ' + link('Send a new code', 'resend') + (s.use ? link('Back', 'pick') : link('Use my normal email', 'off')) + '</p>'; },
      g1: function () { return '<h2 class="g-h2">Let Gmail send us the job replies</h2>' + steps(1) + '<p>In Gmail on a computer, open <b>Settings</b>, <b>See all settings</b>, <b>Forwarding and POP/IMAP</b>. Press <b>Add a forwarding address</b> and paste this:</p><div class="rp-copy"><b>' + breaks(s.forward) + '</b>' + copy(s.forward) + '</div><p class="rp-soft">We only get replies sent to ' + breaks(tag()) + '. We never see the rest of your Gmail.</p>' + wrong() + nav('I added it', 'g2', 'pick') + (s.ownOn ? '' : '<p class="rp-links">' + link('Stop, and use my normal email', 'off') + '</p>'); },
      g2: function () { return '<h2 class="g-h2">Google wants to know if this is you</h2>' + steps(2) + wrong() + (s.code ? '<p>Google sent us this code for you. Type it in Gmail, next to the address you added.</p><div class="rp-copy"><b>' + esc(s.code) + '</b>' + copy(String(s.code).replace(/\s/g, '')) + '</div>' + (/^https:\/\/mail(-settings)?\.google\.com\//.test(s.link) ? '<p class="rp-soft">Or say yes on <a href="' + esc(s.link) + '" target="_blank" rel="noopener noreferrer">Google\u2019s page</a>.</p>' : '') : '<p class="rp-wait" role="status"><i></i>Waiting for Google\u2019s code. It comes a moment after you add the address.</p>') + nav('Gmail took the code', 'g3', 'g1'); },
      g3: function () { var q = s.search || 'to:(' + tag() + ')'; return '<h2 class="g-h2">Send us only the job replies</h2>' + steps(3) + '<ol class="rp-list"><li>Paste this in Gmail\u2019s search box and press Enter:<div class="rp-copy"><b>' + breaks(q) + '</b>' + copy(q) + '</div></li><li>Open the search options in that box and press <b>Create filter</b>.</li><li>Tick <b>Forward it to</b>, choose the address from step 1 and press <b>Create filter</b>.</li></ol><p class="rp-soft">Do not turn on \u201cForward a copy of incoming mail\u201d. That would send us everything.</p>' + nav('I made the filter', 'g4', 'g2'); },
      g4: function () { return '<h2 class="g-h2">Let\u2019s check it</h2>' + steps(4) + '<p>We send one email to ' + breaks(tag()) + '. When it comes back to us, it works.</p><p class="rp-bad" id="rpBad" role="alert"' + (err ? '' : ' hidden') + '>' + esc(err) + '</p>' + nav('Check it', 'test', 'g3'); },
      wait: function () { return '<h2 class="g-h2">Let\u2019s check it</h2>' + steps(4) + '<p class="rp-wait" role="status"><i></i>Waiting for our email to come back. Most take under a minute.</p>'; },
      to: function () { return '<h2 class="g-h2">Where should replies go?</h2><p class="rp-soft">We send a 6-digit code there. Until you type it, replies go to ' + esc(s.to) + '.</p><label class="rp-gm">Your email<input type="email" id="rpTo" value="' + esc(to) + '" placeholder="yourname@example.com" autocomplete="email" autocapitalize="none" spellcheck="false" aria-describedby="rpBad"></label><p class="rp-bad" id="rpBad" role="alert"' + (err ? '' : ' hidden') + '>' + esc(err) + '</p>' + nav('Send the code', 'sendto', 'pick'); },
      ended: function () { return '<h2 class="g-h2">' + breaks(s.ended.address) + ' is off</h2><p class="rp-soft">New applications use ' + breaks(o.email) + '. ' + (s.ended.gmail ? 'Replies to the ones you sent still come to your Gmail.' : 'Replies to the ones you sent still reach you until ' + day(s.ended.until) + '.') + '</p>' + open_() + '<div class="rp-do">' + btn('Turn it on again', 'on', true) + btn('Choose another way', 'pick') + '</div>' + bad_(); },
      on: function () {
        var g = s.use === 'gmail', line = function (k, v, more) { return '<div><span>' + k + '</span><b>' + v + '</b>' + (more || '') + '</div>'; };
        return '<div class="rp-on"><div><p><i></i>' + (g ? 'Your Gmail is set up' : 'Your ATSHack inbox is on') + '</p><h2 class="g-h2">' + breaks(s.address) + '</h2></div>' + copy(s.address, 'Copy address') + '</div>' + open_() + (g && s.wide ? '<div class="rp-ask"><b>Your filter sends us more than it should</b><span>We throw the rest away unread. Make the filter again with this search: ' + breaks(s.search) + '</span></div>' : '') + '<div class="rp-lines">' + line('Replies go to', esc(s.to || o.email), g ? '' : link('Change', 'change')) + line('Your resume', 'The copy we send shows this address') + line('We track', 'Received, questions, interview, no') + (o.autopilot && o.autopilot() ? line('Autopilot', window.ATS_ONE_YES ? 'Uses this address too' : 'Still uses your normal email') : '') + '</div>'
          + (g ? '<p class="rp-soft">Gmail does not send us what it puts into Spam, so we do not see those.</p>' : '')
          + (off ? '<div class="rp-off"><b>Turn it off?</b><span>New applications use ' + esc(o.email) + '.' + (s.days ? ' Replies to the ones you sent still reach you for ' + s.days + ' days.' : '') + '</span><div>' + btn('Keep it on', 'keep') + btn('Turn it off', 'off') + '</div></div>' : '<p class="rp-links">' + link(g ? 'Use an ATSHack inbox instead' : 'Use my own Gmail instead', 'swap') + link('Turn it off', 'askoff') + '</p>') + bad_();
      }
    };
    function bad_() { return '<p class="rp-bad" id="rpBad" role="alert"' + (err ? '' : ' hidden') + '>' + esc(err) + '</p>'; }
    function wrong() { return s.other ? '<p class="rp-bad">Another Gmail account asked to forward to us, not ' + breaks(String(tag()).replace(/\+[^@]*@/, '@')) + '. Are you signed in to the right one?</p>' : ''; }
    function ready() { return pick === 'gmail' ? s.gmailOn : s.ownOn; }      // set up before: a switch, with nothing to agree to again
    // a newer state from our server. It never takes away what the person is typing or reading
    function update(x) {
      if (busy) return; if (!x) { if (at === 'on' || at === 'ended' || at === 'pick' && !yes || at === 'load') { down = true; at = 'lost'; put(); } return; } down = false; var was = s, step = place(x); s = x;
      if (/^(load|lost|on|ended)$/.test(at) || at === 'pick' && was && was.setup !== x.setup && x.setup && !yes) at = step; else if (at === 'code' && !x.confirm) at = step; else if (/^g[1-4]$/.test(at) && (x.use === 'gmail' || x.ended)) at = step; else if (!/^g[12]$/.test(at) && !(at === 'pick' && was && was.own !== x.own && !gm)) return;      // the name was just given: the address we offer follows it, a tick stays
      if (JSON.stringify([at, s]) !== drawn) { var f = host.contains(document.activeElement) && document.activeElement, k = f && f.dataset.ml && '[data-ml="' + f.dataset.ml + '"]' + (f.dataset.id ? '[data-id="' + f.dataset.id + '"]' : ''); if (f && f.tagName === 'SELECT') return; put(k); }
    }
    function put(focus) { drawn = JSON.stringify([at, s]); function draw() { host.innerHTML = '<section class="rp g-card" aria-label="Where companies reply">' + V[at]() + '</section>'; } host.hidden = false; if (root.ATSGlide) ATSGlide.height(host, draw); else draw(); var f = focus && host.querySelector(focus); if (f) f.focus({ preventScroll: true }); }
    function read() { at = 'load'; put(); return Promise.resolve(o.calls.state()).then(function (x) { s = x; down = false; at = place(s); put(); if (o.changed) o.changed(address()); }, function (e) { down = !!(e && e.down); at = 'lost'; put(); }); }
    // one order at a time; the server's own words when it refuses
    async function order(what, then) { if (busy) return; busy = '1'; var a; try { a = await what(); if (a && a.ok === false) throw Object.assign(new Error('server'), { words: a.words }); } catch (e) { busy = ''; err = e.words || (/signed-out/.test(e.message) ? 'You were signed out. Sign in again.' : 'That did not go through. Check your connection and try again.'); if (at === 'wait') at = 'g4'; return put('#rpCode'); } busy = ''; err = ''; then(a || {}); }
    function done(words) { return Promise.resolve(o.calls.state()).then(function (x) { s = x; at = place(s); off = false; put(); if (o.changed) o.changed(address()); if (words) o.say(words); }, function (e) { down = !!(e && e.down); at = 'lost'; put(); }); }
    host.onclick = function (e) {
      var b = e.target.closest('[data-ml]'); if (!b) return; var k = b.dataset.ml; if (k !== 'go' && k !== 'confirm') err = '';
      if (k === 'copy') { (navigator.clipboard ? navigator.clipboard.writeText(b.dataset.t) : Promise.reject()).then(function () { o.say('Copied'); }, function () { o.say('Not copied. Select it and copy it yourself.'); }); return; }
      if (k === 'load') return read(); if (k === 'own' || k === 'gmail') { pick = k; return put(k === 'gmail' && e.detail ? '#rpGmail' : '[data-ml=' + k + ']'); } if (k === 'fix') { gm = gm.trim().split('@')[0] + '@gmail.com'; return put('#rpGmail'); }
      if (k === 'go') {
        if (ready()) return order(function () { return pick === 'own' ? o.calls.own({ yes: true }) : o.calls.gmail({ yes: true }); }, function () { done(pick === 'own' ? 'Your ATSHack inbox is on' : 'Your Gmail is in use'); });
        err = pick === 'gmail' && !good(gm) ? 'g' : !yes ? 'Tick the box first, so we may receive the replies.' : ''; if (err) return put(err === 'g' ? '#rpGmail' : '#rpYes'); if (pick === 'gmail' && gm.indexOf('@') < 0) gm = gm.trim() + '@gmail.com';
        return order(function () { return pick === 'own' ? o.calls.own({ yes: true }) : o.calls.gmail({ yes: true, email: gm.trim() }); }, function () { fresh(pick === 'own' ? 'code' : 'g1'); });
      }
      if (k === 'confirm') { var v = host.querySelector('#rpCode').value; return order(function () { return o.calls.confirm(v); }, function () { done('Your ATSHack inbox is on'); }); }
      if (k === 'resend') return order(o.calls.resend, function () { o.say('New code sent. The old one stops working'); }); if (k === 'change') { to = ''; at = 'to'; return put('#rpTo'); }
      if (k === 'sendto') { to = host.querySelector('#rpTo').value.trim(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(to)) { err = 'Type a full email address, like yourname@example.com.'; return put('#rpTo'); } return order(function () { return o.calls.own({ yes: true, to: to }); }, function () { fresh('code'); }); }
      if (k === 'on') return order(o.calls.on, function () { done('It is on again'); }); if (k === 'read') return void read_(b); if (k === 'again') return order(function () { return o.calls.again(b.dataset.id); }, function () { done('We try it once more'); });
      if (k === 'none') return order(function () { return o.calls.answer({ id: b.dataset.id }); }, function () { done(''); }); if (k === 'answer') { var z = picks[b.dataset.id]; if (!z.job || !z.status) { z.bad = true; return put('[data-pick=' + (z.job ? 'status' : 'job') + '][data-id="' + b.dataset.id + '"]'); } return order(function () { return o.calls.answer({ id: b.dataset.id, job: z.job, status: z.status }); }, function () { done('Saved with that application'); }); }
      if (k === 'test') { at = 'wait'; put(); return order(o.calls.test, function (a) { if (a.working) return done('It works. Your Gmail is set up'); at = 'g4'; err = 'It has not come back. Look into Spam, and check the filter from step 3. Then check again.'; put(); }); }
      if (k === 'swap') { pick = s.use === 'own' ? 'gmail' : 'own'; at = 'pick'; return put(); } if (k === 'askoff') { off = true; return put(); } if (k === 'keep') { off = false; return put(); } if (k === 'off') return order(o.calls.off, function () { yes = false; done('Turned off'); });
      if (k === 'pick' && s.use) { at = 'on'; return put(); } at = k; put();
    };
    host.onchange = function (e) { var t = e.target; if (t.dataset.pick) picks[t.dataset.id][t.dataset.pick] = t.value; };
    // the step our server says is open now
    function fresh(step) { return Promise.resolve(o.calls.state()).then(function (x) { s = x; at = place(s) === 'on' && step !== 'code' ? 'on' : s.setup || place(s); put('#rpCode'); if (o.changed) o.changed(address()); }, function (e) { down = !!(e && e.down); at = 'lost'; put(); }); }
    host.oninput = function (e) {
      var t = e.target; if (t.id === 'rpGmail') { gm = t.value; err = ''; host.querySelector('#rpSees').textContent = plus(gm); host.querySelector('#rpHint').innerHTML = hint(); }
      if (t.id === 'rpCode') { t.value = t.value.replace(/\D/g, '').slice(0, 6); host.querySelector('[data-ml=confirm]').disabled = t.value.length < 6; } if (t.id === 'rpYes') { yes = t.checked; if (yes) { err = ''; host.querySelector('#rpBad').hidden = true; } }
    };
    host.onkeydown = function (e) {
      if (e.key === 'Enter' && e.target.id === 'rpCode') { e.preventDefault(); host.querySelector('[data-ml=confirm]').click(); } if (e.key === 'Enter' && e.target.id === 'rpTo') { e.preventDefault(); host.querySelector('[data-ml=sendto]').click(); } if (e.key === 'Enter' && e.target.id === 'rpGmail') { e.preventDefault(); host.querySelector('[data-ml=go]').click(); }
      if (/^Arrow/.test(e.key) && e.target.getAttribute('role') === 'radio') { e.preventDefault(); pick = pick === 'own' ? 'gmail' : 'own'; err = ''; put('[data-ml=' + pick + ']'); }
    };
    if (o.first) { s = o.first; at = place(s); put(); if (o.changed) o.changed(address()); } else { at = 'lost'; put(); } live = { update: update, address: address, use: function () { return s ? s.use : ''; }, free: function () { return !!s && at === 'pick' && !s.use; }, show: function () { host.scrollIntoView({ block: 'start', behavior: root.matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); } }; return live;
  }
  function short(node, o) {
    node.replaceChildren(); node.hidden = !live || !live.free(); if (node.hidden) return;
    var w = document.createElement('div'), b = document.createElement('button'), t = document.createElement('b'), p = document.createElement('span'); node.classList.add('rp-short'); t.textContent = 'Where should companies reply?'; p.textContent = 'Choose, and we track every answer to the jobs you send yourself. Autopilot uses your normal email.'; b.type = 'button'; b.className = 'g-btn'; b.textContent = 'Choose'; b.addEventListener('click', function () { if (o && o.go) o.go(); }); w.append(t, p); node.append(w, b);
  }
  root.ATSReplyAddress = { mount: mount, short: short, plus: plus };
})(window);
