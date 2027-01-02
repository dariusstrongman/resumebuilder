/* assets/settings-page.js (12-31): Settings in five parts, each with its own address: My answers (#answers), Job search (#search), Account (#settings), API (#api), Privacy and data (#privacy). Plus picture, name, job you want, password, deleting the account.
 * It draws its own page into #settingsView as soon as this file is read (frame), in the shape of the approved master. The parts are filled by: answers-page.js and reply-address.js (My answers), account-api.js (API), the rest is here.
 *
 * ATSSettingsPage.mount(o)    o = { sb, user, profile: the row of profiles, changed in place, quietly(promise) -> its answer or { error } after 6 seconds, named(): the name changed, tell the bar and the menu, role(): the job they want changed }
 * It hears   atshack:search  (detail: the saved search, sent by readSearch of account.html, which also fills #setFeedSay and #setFeedGo)
 *            atshack:answers (detail: { missing, all }, sent by answers-page.js): the number beside My answers
 * The look: assets/glide-account.css. */
(function(root) {
  'use strict';
  var PARTS = { answers: 'My answers', search: 'Job search', settings: 'Account', api: 'API', privacy: 'Privacy and data' };
  // The page itself. The remembered first frame of the last visit may already hold it (assets/so-attrib.js): then it stays as it is.
  function frame() {
    var view = document.getElementById('settingsView'), old, body; if (!view || view.querySelector('.st')) return; old = document.getElementById('apiBody'); body = old ? old.innerHTML : '';
    view.innerHTML = '<header class="page-h g-head"><h1>Settings</h1><p>Changes save by themselves.</p></header><div class="st"><nav class="st-nav g-card" id="setMenu" aria-label="Parts of Settings">'
      + Object.keys(PARTS).map(function(k) { return '<a href="#' + k + '" data-to="' + k + '"' + (k === 'answers' ? ' id="toAnswers" hidden' : '') + '>' + PARTS[k] + '</a>'; }).join('') + '</nav><div>'
      + '<section class="st-part" data-part="answers" id="setAnswers" aria-label="My answers" hidden><div id="replyHost" hidden></div><div id="answersHost"><div class="an-wait g-card">Loading your answers.</div></div><div id="mailsHost"></div></section>'
      + '<section class="st-part" data-part="search" aria-label="Job search" hidden><div class="st-card st-search g-card" id="setJobs" hidden><h2 class="g-h2">Your job search</h2><p id="setFeedWhat">Your Jobs tab uses this.</p><div id="setFeed"><div class="st-rows" id="setRows" hidden></div><p id="setFeedSay" role="status">Loading your search.</p></div><button type="button" class="g-btn g-btn--main" id="setFeedGo">Change search</button></div>'
      + '<div class="st-card g-card" id="setRole"><h2 class="g-h2">Job you want</h2><div class="st-ln st-ln--in"><label for="settingsRoleInput" class="visually-hidden">Job you want</label><input type="text" id="settingsRoleInput" class="g-field" maxlength="80" autocomplete="off" placeholder="Senior Backend Engineer" aria-describedby="settingsRoleHint"></div><div class="st-say"><span class="saved g-say" id="settingsRoleSaved" role="status"></span><p id="settingsRoleHint">We start your job searches with it.</p></div></div></section>'
      + '<section class="st-part" data-part="settings" aria-label="Account" hidden><div class="st-card g-card"><h2 class="g-h2">You</h2><div class="st-ln"><div class="st-who"><span class="profile-avatar" id="settingsAvatar" aria-hidden="true">?</span><div><b>Picture</b><p>Only you see it</p></div></div><button type="button" class="g-btn" id="settingsAvatarBtn">Change</button></div>'
      + '<div class="st-ln st-ln--in"><label for="settingsNameInput">Name</label><input type="text" id="settingsNameInput" class="g-field" maxlength="40" autocomplete="given-name" placeholder="Your name"></div><div class="st-say"><span class="saved g-say" id="settingsNameSaved" role="status"></span></div></div>'
      + '<div class="st-card g-card" id="setSecCard"><h2 class="g-h2">Sign-in</h2><div class="st-ln"><div><b>Email</b><p id="userEmail"></p></div></div><div class="st-ln"><div><b>Password</b><p id="pwLine">At least 8 characters</p><p id="pwDone" role="status" hidden></p></div><button type="button" id="changePasswordBtn" class="g-btn" aria-expanded="false" aria-controls="pwForm"><span class="submit-btn__label">Change password</span></button></div>'
      + '<form class="st-fold" id="pwForm" hidden><input type="text" autocomplete="username" id="pwUser" hidden><label for="pwNew">New password</label><div class="st-fold__row"><input type="password" id="pwNew" class="g-field" autocomplete="new-password" aria-describedby="pwMsg"><button type="button" class="g-btn" id="pwShow" aria-pressed="false">Show</button><button type="submit" class="g-btn g-btn--main" id="pwSave">Save password</button></div><p class="st-fold__msg" id="pwMsg" role="status">Use at least 8 characters.</p></form>'
      + '<div class="st-ln"><div><b>Sign out</b><p>Your resumes and jobs stay saved</p></div><button type="button" id="settingsSignOut" class="g-btn">Sign out</button></div></div></section>'
      + '<section class="st-part st-api" data-part="api" aria-label="API" hidden><details class="api-part" id="apiPart"><summary>API</summary><p class="api-note" id="apiNote" role="status"></p><div class="api-body" id="apiBody" data-never-kept></div></details></section>'
      + '<section class="st-part" data-part="privacy" aria-label="Privacy and data" hidden><div class="st-card g-card"><h2 class="g-h2">Privacy and data</h2><p>Your resumes and postings are never used to train an AI model. <a class="st-inline" href="/privacy.html">Privacy policy</a></p>'
      + '<div class="st-ln st-ln--stack"><div><b>Your resumes</b><p>Download or delete them one by one</p></div><a class="g-btn" href="#resumes">Open my resumes</a></div><div class="st-ln st-ln--stack" id="setApply" hidden><div><b>Your apply answers</b><p>Locked on our server. Used only for your applications.</p></div><a class="g-btn" href="#answers">See my answers</a></div>'
      + '<div class="st-ln st-ln--stack"><div><b>Delete my account</b><p>We show what goes and what stays first</p></div><button type="button" class="g-btn st-bad" id="goneOpen" aria-expanded="false" aria-controls="gonePart">Delete my account</button></div>'
      + '<div class="gone" id="gonePart" hidden><p id="goneQ" tabindex="-1">Do you want your account deleted for good?</p><ul><li>Your sign-in, resumes, cover letters and jobs are deleted. Nobody can bring them back.</li><li id="goneFeed" hidden></li><li id="goneCredits" hidden></li><li id="gonePro" hidden></li><li>What stays: the record of your payments, with your email, for about 12 months. We need it for accounting and refunds.</li><li>Nothing is deleted until you send the email. A person then does it within 30 days.</li></ul><div class="gone__do"><a class="btn--bad" id="goneSend">Write the email</a><button type="button" class="g-btn" id="goneNo">Keep my account</button></div><small>No email opens? Write to contact@atshack.com from <span id="goneFrom"></span> with the subject \u201cdelete account\u201d.</small></div></div></section>'
      + '</div></div>';
    document.getElementById('apiBody').innerHTML = body;
  }
  frame();
  // the first paint already has the place of My answers for whoever had it when they signed in: nothing in the menu moves when the account is read
  try { var t = JSON.parse(localStorage.getItem('sb-jjiizicwjldusuteffnb-auth-token')); if ((t.currentSession || t).user.app_metadata.apply === true) document.getElementById('toAnswers').hidden = false; } catch (e) {}
  // and the place of the card where companies reply for whoever had it at the last visit (assets/reply-mail.js keeps its size): the answers under it stay where they are
  try { var u = JSON.parse(localStorage.getItem('sb-jjiizicwjldusuteffnb-auth-token')), r = (localStorage.getItem('atsReplyCard') || '').split('|'), box = document.getElementById('replyHost'); if (r[0] === (u.currentSession || u).user.id && +r[1] === root_width() && +r[2] > 0 && !box.firstChild) { box.innerHTML = '<div class="g-card" style="height:' + +r[2] + 'px"></div>'; box.hidden = false; } } catch (e) {}
  function root_width() { return document.documentElement.clientWidth; }
  // Which part is open: the address says it. A part this person does not have opens Account.
  var has = { answers: false };
  function part() { var h = location.hash.slice(1); return PARTS[h] && (h !== 'answers' || has.answers !== false) ? h : 'settings'; }
  function openPart() {
    var on = part();
    document.querySelectorAll('.st-part').forEach(function(p) { p.hidden = p.dataset.part !== on; });
    document.querySelectorAll('.st-nav a').forEach(function(a) { if (a.dataset.to === on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    var api = document.getElementById('apiPart'); if (api.open !== (on === 'api')) api.open = on === 'api';      // account.html loads its data when it opens
  }
  has.answers = null; openPart(); has.answers = false;      // at the first paint the address is believed; the account decides a moment later
  root.addEventListener('hashchange', function() { if (PARTS[location.hash.slice(1)]) openPart(); });
  function missing(n) { var a = document.getElementById('toAnswers'), em = a.querySelector('em'); if (!n) { if (em) em.remove(); a.removeAttribute('aria-label'); return; } if (!em) a.append(em = document.createElement('em')); em.textContent = n; a.setAttribute('aria-label', 'My answers, ' + n + ' missing'); }
  document.addEventListener('atshack:answers', function(e) { missing(e.detail.missing); });
  document.addEventListener('atshack:can', function() { if (root.ATSDash) missing(ATSDash.missing()); });      // counted somewhere else (the menu under the picture, Autopilot): the same number here
  if (root.ATSDashTabs && ATSDashTabs.kept) missing(ATSDashTabs.kept('missing'));      // the number of the last visit stands there from the start, so the menu does not move when it is counted again
  // The saved search, one line for each thing it asks for. Only what our job server knows stands here.
  document.addEventListener('atshack:search', function(e) {
    var p = e.detail || {}, box = document.getElementById('setRows'), say = document.getElementById('setFeedSay'), some = !!p.title, NAMES = { full: 'Full-time', part: 'Part-time', entry: 'Entry', lead: 'Lead', manager: 'Manager', director: 'Director' }, list = function(v) { return [].concat(v || []).map(function(x) { return NAMES[x] || x; }).join(', '); };
    document.getElementById('setRole').hidden = some; box.hidden = !some; say.classList.toggle('visually-hidden', some); if (!some) return;
    var rows = [['Jobs', (p.titles && p.titles.length ? p.titles : [p.title]).map(function(t) { return t.charAt(0).toUpperCase() + t.slice(1); }).join(', ')], ['Where', p.remote === 'only' ? 'Remote only' : p.place ? p.miles + (+p.miles === 1 ? ' mile' : ' miles') + ' from ' + String(p.place).split(',')[0] + (p.remote === 'also' ? ', remote too' : '') : 'Remote'], ['Pay', (p.pay ? '$' + (+p.pay).toLocaleString('en-US') + (p.pay_unit === 'hour' ? ' an hour' : ' a year') + ' or more' : 'Any pay') + (p.pay && p.keep_no_pay === false ? ', only jobs that list it' : '')]];
    var all = (p.knows || []).indexOf('filters') >= 0; if (all || 'hours' in p) rows.push(['Hours', list(p.hours) || 'Any']); if (all || 'level' in p) rows.push(['Level', list(p.level) || 'Any']); if (all || 'days' in p) rows.push(['Posted', p.days ? 'Last ' + p.days + ' days' : 'Any time']); if (all || 'never' in p) rows.push(['Never show', list(p.never) || 'Nothing hidden']);
    box.replaceChildren.apply(box, rows.map(function(r) { var d = document.createElement('div'), k = document.createElement('span'), v = document.createElement('b'); k.textContent = r[0]; v.textContent = r[1]; d.append(k, v); return d; }));
  });

  // the same way out as in the menu under the picture (assets/account-menu.js): it asks about words that are not saved
  document.addEventListener('click', function(e) { var b = e.target.closest && e.target.closest('#settingsSignOut'); if (b && root.ATSAccountMenu) ATSAccountMenu.signOut({ currentTarget: b, preventDefault: function() {} }); });
  function glides(node, change) { return root.ATSGlide ? ATSGlide.height(node, change) : change(); }
  function mount(o) {
    var sb = o.sb, user = o.user, profile = o.profile, quietly = o.quietly;
    // Avatar: presets, uploaded image, or generated initial.
    // profile.avatar value: null | "preset:<key>" | image URL string.
    // 12-11 frozen review section 8: restrained colors with the person's initial (stored keys unchanged).
    var AVATAR_PRESETS = [
        { key: 'spark',     bg: '#0B1F3A' },
        { key: 'rocket',    bg: '#334155' },
        { key: 'target',    bg: '#1E3A8A' },
        { key: 'peak',      bg: '#14532D' },
        { key: 'fire',      bg: '#7C2D12' },
        { key: 'wave',      bg: '#155E75' },
        { key: 'briefcase', bg: '#4C1D95' },
        { key: 'sparkles',  bg: '#831843' }
    ];
    function avatarInitial() {
        var src = (profile.display_name || user.email || '').trim();
        return src ? src.charAt(0).toUpperCase() : '?';
    }
    function clearAvatarStyles(el) {
        el.style.background = '';
        el.style.backgroundImage = '';
        el.style.backgroundSize = '';
        el.style.backgroundPosition = '';
        el.classList.remove('profile-avatar--image', 'profile-avatar--preset');
    }
    function paintAvatar(el, av) {
        clearAvatarStyles(el);
        if (av && typeof av === 'string' && av.indexOf('preset:') === 0) {
            var key = av.slice(7), p = null;
            for (var i = 0; i < AVATAR_PRESETS.length; i++) if (AVATAR_PRESETS[i].key === key) { p = AVATAR_PRESETS[i]; break; }
            if (p) { el.style.background = p.bg; el.textContent = avatarInitial(); el.classList.add('profile-avatar--preset'); return; }
        }
        if (av && typeof av === 'string' && /^https?:\/\//i.test(av)) {
            el.textContent = '';
            el.style.backgroundImage = 'url("' + av + '")';
            el.style.backgroundSize = 'cover';
            el.style.backgroundPosition = 'center';
            el.classList.add('profile-avatar--image');
            return;
        }
        el.textContent = avatarInitial();
        var seed = 0;
        for (var j = 0; j < user.id.length; j++) seed = (seed * 31 + user.id.charCodeAt(j)) >>> 0;
        el.style.background = AVATAR_PRESETS[seed % AVATAR_PRESETS.length].bg;
    }
    function renderAvatar(av) {
        ['profileAvatar', 'settingsAvatar', 'avatarPreview'].forEach(function(id) {
            var el = document.getElementById(id);
            if (el) paintAvatar(el, av);
        });
        var g = document.getElementById('avatarPresetGrid');
        if (g) g.querySelectorAll('.avatar-preset').forEach(function(b) {
            b.textContent = b.classList.contains('avatar-preset--photo') ? '' : avatarInitial();
            b.setAttribute('aria-pressed', (b.dataset.av || '') === (av || '') ? 'true' : 'false');
        });
    }
    renderAvatar(profile.avatar);

    // Avatar picker modal: presets + upload via Supabase Storage. Opened from Settings.
    (function() {
        var avBtn = document.getElementById('settingsAvatarBtn');
        var modal = document.getElementById('avatarModal');
        var grid = document.getElementById('avatarPresetGrid');
        var fileInput = document.getElementById('avatarFileInput');
        var uploadBtn = document.getElementById('avatarUploadBtn');
        var uploadLabel = uploadBtn.querySelector('.submit-btn__label');
        var currentWrap = document.getElementById('avatarCurrent');
        var removeBtn = document.getElementById('avatarRemoveBtn');
        var msg = document.getElementById('avatarMsg');
        if (!avBtn || !modal) return;

        var initialsBtn = document.getElementById('avatarInitialsBtn');
        // 12-11 recheck: the grid always holds the CURRENT avatar (photo or initials) plus colors, 8 circles in 4x2,
        // and the current one carries the ring + check.
        function buildGrid() {
            var cur = profile.avatar || '';
            var isPhoto = /^https?:/i.test(cur);
            var items = [];
            if (isPhoto) items.push({ av: cur, label: 'Your photo' });
            items.push({ av: '', label: 'Your initials' });
            var room = 8 - items.length;
            var presets = AVATAR_PRESETS.slice();
            var ci = presets.findIndex(function(p) { return 'preset:' + p.key === cur; });
            if (ci >= room) { var keep = presets[ci]; presets.splice(ci, 1); presets.splice(room - 1, 0, keep); }
            presets.slice(0, room).forEach(function(p) { items.push({ av: 'preset:' + p.key, label: 'Use this color', bg: p.bg }); });
            grid.innerHTML = '';
            items.forEach(function(it) {
                var b = document.createElement('button');
                b.type = 'button';
                b.className = 'avatar-preset' + (it.av === '' ? ' avatar-preset--initials' : '') + (isPhoto && it.av === cur ? ' avatar-preset--photo' : '');
                b.dataset.av = it.av;
                b.setAttribute('aria-label', it.label);
                if (it.bg) b.style.background = it.bg;
                if (isPhoto && it.av === cur) { b.style.backgroundImage = 'url("' + cur + '")'; b.style.backgroundSize = 'cover'; b.style.backgroundPosition = 'center'; }
                grid.appendChild(b);
            });
            renderAvatar(profile.avatar);
        }

        function setMsg(t, isErr) { msg.textContent = t; msg.className = 'avatar-msg' + (isErr ? ' avatar-msg--err' : ''); }
        function open() {
            buildGrid();
            removeBtn.hidden = !/^https?:/i.test(profile.avatar || '');
            setMsg('', false);
            modal.hidden = false;
            document.body.style.overflow = 'hidden';
        }
        function close() {
            modal.hidden = true;
            document.body.style.overflow = '';
        }

        avBtn.addEventListener('click', open);
        modal.addEventListener('click', function(e) {
            if (e.target.dataset.avatarClose) close();
        });
        document.addEventListener('keydown', function(e) {
            if (!modal.hidden && e.key === 'Escape') close();
        });

        async function saveAvatar(value) {
            var res = await sb.from('profiles').upsert({ id: user.id, email: user.email, avatar: value }).select().single();
            if (res.error) { setMsg(ATSFriendlyError(res.error, 'save'), true); return false; }
            profile.avatar = value;
            renderAvatar(value);
            return true;
        }

        grid.addEventListener('click', async function(e) {
            var b = e.target.closest('.avatar-preset');
            if (!b) return;
            var v = b.dataset.av || null;
            if ((v || '') === (profile.avatar || '')) { close(); return; }
            setMsg('Saving...', false);
            if (await saveAvatar(v)) close();
        });

        uploadBtn.addEventListener('click', function() { fileInput.click(); });
        fileInput.addEventListener('change', async function() {
            var file = fileInput.files && fileInput.files[0];
            if (!file) return;
            if (file.size > 2 * 1024 * 1024) { setMsg('That image is over 2 MB. Pick a smaller one.', true); fileInput.value = ''; return; }
            var ext = (file.name.split('.').pop() || 'png').toLowerCase();
            if (['jpg','jpeg','png','webp','gif'].indexOf(ext) === -1) ext = 'png';
            var path = user.id + '/profile-' + Date.now() + '.' + ext;

            uploadBtn.disabled = true; uploadLabel.textContent = 'Uploading...'; setMsg('', false);
            var up = await sb.storage.from('avatars').upload(path, file, { upsert: true, contentType: file.type });
            if (up.error) {
                setMsg(ATSFriendlyError(up.error, 'upload'), true);
                uploadBtn.disabled = false; uploadLabel.textContent = 'Upload a photo';
                fileInput.value = '';
                return;
            }
            var pub = sb.storage.from('avatars').getPublicUrl(path);
            var publicUrl = pub.data && pub.data.publicUrl;
            uploadBtn.disabled = false; uploadLabel.textContent = 'Upload a photo';
            fileInput.value = '';
            if (!publicUrl) { setMsg('Could not resolve image URL.', true); return; }
            // bust cache so the avatar updates instantly
            var bustUrl = publicUrl + (publicUrl.indexOf('?') === -1 ? '?' : '&') + 't=' + Date.now();
            if (await saveAvatar(bustUrl)) close();
        });

        async function toInitials() {
            if (!profile.avatar) { close(); return; }
            setMsg('Saving...', false);
            if (await saveAvatar(null)) close();
        }
        removeBtn.addEventListener('click', toInitials);
        initialsBtn.addEventListener('click', toInitials);
    })();

    // Settings > Profile (12-11 frozen review 4.2/4.3): name, target role and picture in one place.
    (function() {
        // Why it was not saved, as far as we know it: no answer, signed out, or neither.
        function notSaved(e) { var words = ATSFriendlyError(e, 'save'); return /signed-out|jwt/i.test(e.message || e) ? 'Not saved. Sign in again.' : /connection/.test(words) ? 'Not saved. Check your connection.' : 'Not saved.'; }
        // A field saves itself: a moment after the last key, on Enter, and when it is left. Its own line says how that went; a save that failed keeps the words and can be tried again.
        function auto(field, key, max, taken) {
            var input = document.getElementById('settings' + field + 'Input'), mark = document.getElementById('settings' + field + 'Saved'), timer = 0, busy = false, kept = String(profile[key] || '').trim();
            function say(cls, words, again) { mark.className = 'saved g-say' + (cls ? ' ' + cls : ''); mark.textContent = words; if (again) { var b = document.createElement('button'); b.type = 'button'; b.className = 'linky g-link'; b.textContent = 'Try again'; b.addEventListener('click', go); mark.append(' ', b); } }
            async function go() {
                clearTimeout(timer); if (busy) return; var v = input.value.trim().slice(0, max);
                if (key === 'display_name' && !v) return say('is-err', 'Type a name to save it.');
                if (v === kept) { if (!mark.classList.contains('is-ok')) say('', ''); return; }
                busy = true; say('', 'Saving'); var res;
                try { res = await quietly(sb.from('profiles').upsert(Object.assign({ id: user.id, email: user.email }, key === 'display_name' ? { display_name: v } : { target_role: v || null })).select().single()); } catch (e) { res = { error: e }; } busy = false;
                if (res.error) return say('is-err', notSaved(res.error), true);
                kept = v; profile[key] = v; taken(v); if (input.value.trim().slice(0, max) !== v) return go(); say('is-ok', 'Saved');
            }
            input.value = kept;
            input.addEventListener('input', function() { clearTimeout(timer); say('', ''); timer = setTimeout(go, 900); });
            input.addEventListener('change', go); input.addEventListener('keydown', function(e) { if (e.key === 'Enter') { e.preventDefault(); go(); } });
            window.addEventListener('pagehide', function() { if (input.value.trim() !== kept) go(); });
            document.addEventListener('atshack:tab', function(e) {
                if (e.detail === 'settings') { if (mark.classList.contains('is-ok')) say('', ''); return; }
                if (key === 'display_name' && !input.value.trim()) { input.value = kept; say('', ''); } else if (input.value.trim() !== kept) go();
            });
        }
        auto('Name', 'display_name', 40, function(v) { o.named();
            document.getElementById('userName').textContent = v.split(' ')[0]; document.getElementById('welcomeWord').textContent = document.getElementById('welcomeWord').textContent.replace(/(, )?$/, ', ');
            renderAvatar(profile.avatar);
        });
        auto('Role', 'target_role', 80, o.role);
        // Chosen accounts only, by the marks our server alone can write (app_metadata)
        var marks = user.app_metadata || {}, feedOn = !!window.ATS_JOB_FEED && marks.job_feed === true, applyOn = !!window.ATS_APPLY && marks.apply === true;
        document.getElementById('setJobs').hidden = !feedOn; document.getElementById('setApply').hidden = document.getElementById('toAnswers').hidden = !applyOn; has.answers = applyOn; if (root.ATSDashTabs && ATSDashTabs.name() === 'settings') openPart();
        if (document.documentElement.hasAttribute('data-auto')) document.getElementById('setFeedWhat').textContent = 'Your Jobs tab uses this. Autopilot has its own rules.';
        if (applyOn) { waitForAnswers(); emailSwitch(sb, user); }
        var extra = [feedOn && 'job search', applyOn && 'answers for applications'].filter(Boolean).join(' and ');
        // Delete my account: what goes, then the email. People do it by hand, so nothing here deletes anything.
        var open = document.getElementById('goneOpen'), part = document.getElementById('gonePart');
        document.getElementById('goneFrom').textContent = user.email || 'your email';
        document.getElementById('goneSend').href = 'mailto:contact@atshack.com?subject=' + encodeURIComponent('delete account') + '&body=' + encodeURIComponent('Please delete my ATSHack account and everything saved in it' + (extra ? ', including my ' + extra : '') + '.\n\nMy account email: ' + (user.email || ''));
        document.getElementById('goneFeed').hidden = !extra; document.getElementById('goneFeed').textContent = 'Your ' + extra + ' ' + (feedOn && !applyOn ? 'is' : 'are') + ' deleted too.';
        function gone(on) { glides(part.closest('.g-card'), function() { part.hidden = !on; }); open.setAttribute('aria-expanded', String(on)); if (on) { part.scrollIntoView({ block: 'nearest' }); document.getElementById('goneQ').focus({ preventScroll: true }); } else open.focus(); }
        open.addEventListener('click', function() { gone(part.hidden); }); document.getElementById('goneNo').addEventListener('click', function() { gone(false); });
    })();

    (function() {
        var open = document.getElementById('changePasswordBtn'), form = document.getElementById('pwForm'), field = document.getElementById('pwNew'), eye = document.getElementById('pwShow'), msg = document.getElementById('pwMsg'), go = document.getElementById('pwSave'), label = open.querySelector('.submit-btn__label');
        document.getElementById('pwUser').value = user.email || '';
        function say(words, bad) { msg.textContent = words; msg.classList.toggle('is-err', !!bad); }
        function set(on) { glides(form.closest('.g-card'), function() { form.hidden = !on; }); open.setAttribute('aria-expanded', String(on)); label.textContent = on ? 'Cancel' : 'Change password'; field.value = ''; field.type = 'password'; eye.textContent = 'Show'; eye.setAttribute('aria-pressed', 'false'); say('Use at least 8 characters.'); (on ? field : open).focus(); }
        open.addEventListener('click', function() { set(form.hidden); });
        eye.addEventListener('click', function() { var on = field.type === 'password'; field.type = on ? 'text' : 'password'; eye.textContent = on ? 'Hide' : 'Show'; eye.setAttribute('aria-pressed', String(on)); });
        form.addEventListener('submit', async function(e) {
            e.preventDefault(); if (field.value.length < 8) { say('That is too short. Use at least 8 characters.', true); return field.focus(); }
            go.disabled = true; go.textContent = 'Saving'; var res; try { res = await sb.auth.updateUser({ password: field.value }); } catch (x) { res = { error: x }; }
            if (res.error) { go.disabled = false; go.textContent = 'Save password'; return say(ATSFriendlyError(res.error, 'password'), true); }
            var out = await ATSOtherDevices.signOut(sb); go.disabled = false; go.textContent = 'Save password';
            set(false); others(out);
        });
        // The password is changed. What about the other devices? When they could not be signed out, the button tries that part again.
        function others(out) {
            var done = document.getElementById('pwDone'); done.hidden = false; document.getElementById('pwLine').hidden = true; done.textContent = out ? ATSOtherDevices.DONE : ATSOtherDevices.NOT + ' ';
            if (out) return;
            var again = document.createElement('button'); again.type = 'button'; again.id = 'pwOthers'; again.className = 'linky'; again.textContent = 'Try again';
            again.addEventListener('click', async function() { again.disabled = true; again.textContent = 'Signing them out...'; var ok = await ATSOtherDevices.signOut(sb); others(ok); (ok ? open : document.getElementById('pwOthers')).focus({ preventScroll: true }); });
            done.append(again);
        }
    })();
  }
  // the switch for our two application emails (assets/email-switch.js), under My answers, whatever their plan is
  function emailSwitch(sb, user) {
    function file(name) { return new Promise(function(yes, no) { var x = document.createElement('script'); x.src = ATSFile(name); x.onload = yes; x.onerror = function() { x.remove(); no(new Error(name)); }; document.head.append(x); }); }
    function look() {
      var host = document.getElementById('mailsHost'); if (part() !== 'answers' || ATSDashTabs.name() !== 'settings' || host.dataset.on) return;
      Promise.all([root.ATSApplyCalls || file('apply-calls.js'), root.ATSEmailSwitch || file('email-switch.js')]).then(function() {
        ATSEmailSwitch.open({ host: host, calls: ATSApplyCalls.make({ base: root.ATS_APPLY, who: user.id, token: async function() { var s = await sb.auth.getSession(); return s.data && s.data.session && s.data.session.access_token || ''; } }) });
      }).catch(function() {});      // the next visit to this part tries again
    }
    root.addEventListener('hashchange', look); document.addEventListener('atshack:up', look);
  }
  // My answers come with the apply files (account.html). Someone without Pro has none there, and a server that does not answer is said, never waited for in silence.
  function waitForAnswers() {
    var host = document.getElementById('answersHost');
    function card(words, button) { var c = document.createElement('div'); c.className = 'an-wait g-card'; c.append(words); if (button) c.append(button); host.replaceChildren(c); }
    function late() {
      if (host.dataset.on || part() !== 'answers' || ATSDashTabs.name() !== 'settings') return;
      if (root.ATSPlanPage && !ATSPlanPage.pro) { var a = document.createElement('a'); a.className = 'g-btn g-btn--main'; a.href = '#plan'; a.textContent = 'See Pro'; return card('We use these answers when we apply for you. That is part of Pro.', a); }
      var b = document.createElement('button'); b.type = 'button'; b.className = 'g-btn'; b.textContent = 'Try again'; b.addEventListener('click', function() { location.reload(); }); card('Your answers did not load.', b);
    }
    function look() { if (part() === 'answers' && ATSDashTabs.name() === 'settings' && !host.dataset.on) setTimeout(late, root.ATSPlanPage && ATSPlanPage.pro === false ? 0 : 12000); }
    root.addEventListener('hashchange', look); document.addEventListener('atshack:up', look);
  }
  root.ATSSettingsPage = { mount: mount };
})(window);
