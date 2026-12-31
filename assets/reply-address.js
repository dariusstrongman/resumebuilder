/* assets/reply-address.js (12-31): where companies reply. The card on top of My answers (#replyHost), and its short row for Autopilot. For Pro only, and optional: who skips it gets the replies in their normal email.
 *
 * NOT SHOWN YET. Nothing loads this file, and mount() draws nothing unless live: true comes along, which the page may only pass once the mailbox answers.
 *
 * ATSReplyAddress.mount(o)    o = { host, live, email: the person's normal email, calls, say(text, actions), changed(address): the address on new applications is another one now } -> { address(), show() }
 * ATSReplyAddress.short(node, o)    the row "Where should companies reply?" with Choose; o = { go() }. Empty once an address is in use or while it is not live
 * calls: apply-runner/MAIL-CALLS.md on app-mail-1230 is not on GitHub, so this names only what the card needs; the lane that connects it maps the server's own names in one place (apply-calls.js):
 *   state()            -> { own: the inbox we offer, use: '' | 'own' | 'gmail', address: the one in use, to: where the replies go, forward: the address to add in Gmail, code: Google's number once it came, days: how long replies still reach them after turning it off }
 *   own({ yes })       we email a 6-digit code          confirm(code) -> { ok, words }          resend()
 *   gmail({ yes, email }) -> { forward }               test() -> { working } once our own email came back
 *   off()
 * A Gmail address is never built from another provider's address, and nothing the server did not send is shown as a fact. The line under the Gmail field keeps its room, so nothing moves while typing.
 * The look: assets/reply-address.css. */
(function (root) {
  'use strict';
  var CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>', STEPS = ['Forwarding', 'Confirm', 'Filter', 'Check'];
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
    var s = null, at = 'load', pick = 'own', gm = '', yes = false, err = '', off = false, busy = '';
    function address() { return s && s.use ? s.address : o.email; }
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
      lost: function () { return '<h2 class="g-h2">Where should companies reply?</h2><p class="rp-soft">This did not load. Companies reply to ' + esc(o.email) + '.</p><div class="rp-do">' + btn('Try again', 'load') + '</div>'; },
      pick: function () {
        return '<h2 class="g-h2">Where should companies reply?</h2><p class="rp-soft">Then we can match every answer to the right job and tell you.</p><div class="rp-ways" role="radiogroup" aria-label="Where should companies reply">'
          + '<button type="button" role="radio" aria-checked="' + (pick === 'own') + '" tabindex="' + (pick === 'own' ? 0 : -1) + '" data-ml="own"><i></i><span><b>ATSHack inbox <em>Easiest</em></b><span>Companies see <u>' + breaks(s.own) + '</u>. We sort the replies and forward them to your own email. Gmail, Yahoo, AOL, any email works.</span></span></button>'
          + '<button type="button" role="radio" aria-checked="' + (pick === 'gmail') + '" tabindex="' + (pick === 'gmail' ? 0 : -1) + '" data-ml="gmail"><i></i><span><b>My own Gmail</b><span>Companies see <u id="rpSees">' + breaks(plus(gm)) + '</u>. It is still your Gmail. Set it up once, on a computer.</span></span></button></div>'
          + (pick === 'gmail' ? '<label class="rp-gm">Your Gmail address<input type="text" id="rpGmail" value="' + esc(gm) + '" placeholder="yourname@gmail.com" autocomplete="off" autocapitalize="none" spellcheck="false" aria-describedby="rpHint"></label><p class="rp-hint" id="rpHint" role="status">' + hint() + '</p>' : '')
          + '<label class="rp-yes"><input type="checkbox" id="rpYes"' + (yes ? ' checked' : '') + '><span>Yes, ATSHack may receive replies to my applications' + (pick === 'own' ? ' and forward them to me' : '') + '.</span></label><p class="rp-bad" id="rpBad" role="alert"' + (err && err !== 'g' ? '' : ' hidden') + '>' + (err === 'g' ? '' : esc(err)) + '</p>'
          + btn(pick === 'own' ? 'Use this address' : 'Start the setup', 'go', true) + '<p class="rp-soft rp-skip">You can skip this. Companies will reply to your normal email, and you update the job yourself.</p>';
      },
      code: function () { return '<h2 class="g-h2">Check your email</h2><p class="rp-soft">We sent a 6-digit code to <b>' + esc(s.to || o.email) + '</b>. Replies will go there.</p><div class="rp-code"><input type="text" id="rpCode" inputmode="numeric" autocomplete="one-time-code" maxlength="12" placeholder="6 digits" aria-label="6-digit code" aria-describedby="rpBad">' + btn('Confirm', 'confirm', true, ' disabled') + '</div><p class="rp-bad" id="rpBad" role="alert"' + (err ? '' : ' hidden') + '>' + esc(err) + '</p><p class="rp-soft rp-links">It works for 30 minutes. ' + link('Send a new code', 'resend') + link('Back', 'pick') + '</p>'; },
      g1: function () { return '<h2 class="g-h2">Let Gmail send us the job replies</h2>' + steps(1) + '<p>In Gmail on a computer, open <b>Settings</b>, <b>See all settings</b>, <b>Forwarding and POP/IMAP</b>. Press <b>Add a forwarding address</b> and paste this:</p><div class="rp-copy"><b>' + breaks(s.forward) + '</b>' + copy(s.forward) + '</div><p class="rp-soft">We only get replies sent to ' + breaks(plus(gm)) + '. We never see the rest of your Gmail.</p>' + nav('I added it', 'g2', 'pick'); },
      g2: function () { return '<h2 class="g-h2">Google wants to know if this is you</h2>' + steps(2) + (s.code ? '<p>Google sent us this code for you. Type it in Gmail, next to the address you added.</p><div class="rp-copy"><b>' + esc(s.code) + '</b>' + copy(String(s.code).replace(/\s/g, '')) + '</div>' : '<p class="rp-wait" role="status"><i></i>Waiting for Google\u2019s code. It comes a moment after you add the address.</p>') + nav('Gmail took the code', 'g3', 'g1'); },
      g3: function () { var q = 'to:(' + plus(gm) + ')'; return '<h2 class="g-h2">Send us only the job replies</h2>' + steps(3) + '<ol class="rp-list"><li>Paste this in Gmail\u2019s search box and press Enter:<div class="rp-copy"><b>' + breaks(q) + '</b>' + copy(q) + '</div></li><li>Open the search options in that box and press <b>Create filter</b>.</li><li>Tick <b>Forward it to</b>, choose the address from step 1 and press <b>Create filter</b>.</li></ol>' + nav('I made the filter', 'g4', 'g2'); },
      g4: function () { return '<h2 class="g-h2">Let\u2019s check it</h2>' + steps(4) + '<p>We send one email to ' + breaks(plus(gm)) + '. When it comes back to us, it works.</p><p class="rp-bad" id="rpBad" role="alert"' + (err ? '' : ' hidden') + '>' + esc(err) + '</p>' + nav('Check it', 'test', 'g3'); },
      wait: function () { return '<h2 class="g-h2">Let\u2019s check it</h2>' + steps(4) + '<p class="rp-wait" role="status"><i></i>Waiting for our email to come back. Most take under a minute.</p>'; },
      on: function () {
        var g = s.use === 'gmail', line = function (k, v, more) { return '<div><span>' + k + '</span><b>' + v + '</b>' + (more || '') + '</div>'; };
        return '<div class="rp-on"><div><p><i></i>' + (g ? 'Your Gmail is set up' : 'Your ATSHack inbox is on') + '</p><h2 class="g-h2">' + breaks(s.address) + '</h2></div>' + copy(s.address, 'Copy address') + '</div><div class="rp-lines">' + line('Replies go to', esc(s.to || o.email), g ? '' : link('Change', 'change')) + line('Your resume', 'The copy we send shows this address') + line('We track', 'Received, questions, interview, no') + '</div>'
          + (g ? '<p class="rp-soft">Gmail does not send us what it puts into Spam, so we do not see those.</p>' : '')
          + (off ? '<div class="rp-off"><b>Turn it off?</b><span>New applications use ' + esc(o.email) + '.' + (s.days ? ' Replies to the ones you sent still reach you for ' + s.days + ' days.' : '') + '</span><div>' + btn('Keep it on', 'keep') + btn('Turn it off', 'off') + '</div></div>' : '<p class="rp-links">' + link(g ? 'Use an ATSHack inbox instead' : 'Use my own Gmail instead', 'swap') + link('Turn it off', 'askoff') + '</p>');
      }
    };
    function put(focus) { function draw() { host.innerHTML = '<section class="rp g-card" aria-label="Where companies reply">' + V[at]() + '</section>'; } host.hidden = false; if (root.ATSGlide) ATSGlide.height(host, draw); else draw(); var f = focus && host.querySelector(focus); if (f) f.focus({ preventScroll: true }); }
    function read() { at = 'load'; put(); return Promise.resolve(o.calls.state()).then(function (x) { s = x; at = s.use ? 'on' : 'pick'; put(); if (o.changed) o.changed(address()); }, function () { at = 'lost'; put(); }); }
    // one order at a time; the server's own words when it refuses
    async function order(what, then) { if (busy) return; busy = '1'; var a; try { a = await what(); if (a && a.ok === false) throw Object.assign(new Error('server'), { words: a.words }); } catch (e) { busy = ''; err = e.words || (/signed-out/.test(e.message) ? 'You were signed out. Sign in again.' : 'That did not go through. Check your connection and try again.'); if (at === 'wait') at = 'g4'; return put('#rpCode'); } busy = ''; err = ''; then(a || {}); }
    function done(words) { return Promise.resolve(o.calls.state()).then(function (x) { s = x; at = s.use ? 'on' : 'pick'; off = false; put(); if (o.changed) o.changed(address()); o.say(words); }, function () { at = 'lost'; put(); }); }
    host.onclick = function (e) {
      var b = e.target.closest('[data-ml]'); if (!b) return; var k = b.dataset.ml; if (k !== 'go' && k !== 'confirm') err = '';
      if (k === 'copy') { (navigator.clipboard ? navigator.clipboard.writeText(b.dataset.t) : Promise.reject()).then(function () { o.say('Copied'); }, function () { o.say('Not copied. Select it and copy it yourself.'); }); return; }
      if (k === 'load') return read(); if (k === 'own' || k === 'gmail') { pick = k; return put(k === 'gmail' && e.detail ? '#rpGmail' : '[data-ml=' + k + ']'); } if (k === 'fix') { gm = gm.trim().split('@')[0] + '@gmail.com'; return put('#rpGmail'); }
      if (k === 'go') {
        err = pick === 'gmail' && !good(gm) ? 'g' : !yes ? 'Tick the box first, so we may receive the replies.' : ''; if (err) return put(err === 'g' ? '#rpGmail' : '#rpYes'); if (pick === 'gmail' && gm.indexOf('@') < 0) gm = gm.trim() + '@gmail.com';
        return order(function () { return pick === 'own' ? o.calls.own({ yes: true }) : o.calls.gmail({ yes: true, email: gm.trim() }); }, function (a) { Object.assign(s, a.forward ? { forward: a.forward } : {}); at = pick === 'own' ? 'code' : 'g1'; put('#rpCode'); });
      }
      if (k === 'confirm') { var v = host.querySelector('#rpCode').value; return order(function () { return o.calls.confirm(v); }, function () { done('Your ATSHack inbox is on'); }); }
      if (k === 'resend') return order(o.calls.resend, function () { o.say('New code sent. The old one stops working'); }); if (k === 'change') return order(function () { return o.calls.own({ yes: true }); }, function () { at = 'code'; put('#rpCode'); });
      if (k === 'g2') { at = 'g2'; put(); return ask(); } if (k === 'test') { at = 'wait'; put(); return order(o.calls.test, function (a) { if (a.working) return done('It works. Your Gmail is set up'); at = 'g4'; err = 'Our email did not come back yet. Look at the filter from step 3, then check again.'; put(); }); }
      if (k === 'swap') { pick = s.use === 'own' ? 'gmail' : 'own'; at = 'pick'; return put(); } if (k === 'askoff') { off = true; return put(); } if (k === 'keep') { off = false; return put(); } if (k === 'off') return order(o.calls.off, function () { yes = false; done('Turned off'); });
      if (k === 'pick' && s.use && at !== 'pick') { at = 'on'; return put(); } at = k; put();
    };
    // Google's number comes in by email: looked for while that step is open
    function ask() { if (s.code || at !== 'g2') return; setTimeout(function () { if (at !== 'g2' || !host.isConnected) return; Promise.resolve(o.calls.state()).then(function (x) { if (x.code) { s.code = x.code; if (at === 'g2') put(); } else ask(); }, ask); }, 3000); }
    host.oninput = function (e) {
      var t = e.target; if (t.id === 'rpGmail') { gm = t.value; err = ''; host.querySelector('#rpSees').innerHTML = breaks(plus(gm)); host.querySelector('#rpHint').innerHTML = hint(); }
      if (t.id === 'rpCode') { t.value = t.value.replace(/\D/g, '').slice(0, 6); host.querySelector('[data-ml=confirm]').disabled = t.value.length < 6; } if (t.id === 'rpYes') { yes = t.checked; if (yes) { err = ''; host.querySelector('#rpBad').hidden = true; } }
    };
    host.onkeydown = function (e) {
      if (e.key === 'Enter' && e.target.id === 'rpCode') { e.preventDefault(); host.querySelector('[data-ml=confirm]').click(); } if (e.key === 'Enter' && e.target.id === 'rpGmail') { e.preventDefault(); host.querySelector('[data-ml=go]').click(); }
      if (/^Arrow/.test(e.key) && e.target.getAttribute('role') === 'radio') { e.preventDefault(); pick = pick === 'own' ? 'gmail' : 'own'; err = ''; put('[data-ml=' + pick + ']'); }
    };
    read(); live = { address: address, use: function () { return s ? s.use : ''; }, show: function () { host.scrollIntoView({ block: 'start', behavior: root.matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); } }; return live;
  }
  function short(node, o) {
    node.replaceChildren(); node.hidden = !live || live.use() !== ''; if (node.hidden) return;
    var w = document.createElement('div'), b = document.createElement('button'), t = document.createElement('b'), p = document.createElement('span'); node.className = 'rp-short'; t.textContent = 'Where should companies reply?'; p.textContent = 'Not chosen. They reply to your normal email'; b.type = 'button'; b.className = 'g-btn'; b.textContent = 'Choose'; b.addEventListener('click', function () { if (o && o.go) o.go(); }); w.append(t, p); node.append(w, b);
  }
  root.ATSReplyAddress = { mount: mount, short: short, plus: plus };
})(window);
