/* assets/settings-page.js (12-31): the Settings page: picture, name, target role, deleting the account, password. Moved out of account.html as it was. Its HTML is #settingsView in account.html.
 *
 * ATSSettingsPage.mount(o)    o = { sb, user, profile: the row of profiles, changed in place, quietly(promise) -> its answer or { error } after 6 seconds, named(): the name changed, tell the bar and the menu, role(): the target role changed }
 * The person's job search in Settings (#setFeed) is filled by account.html (readSearch), because the first steps and Autopilot read it too. The API part is assets/account-api.js, My answers is assets/answers-page.js.
 * The look: assets/glide-account.css. */
(function(root) {
  'use strict';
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
        document.getElementById('setJobs').hidden = !feedOn && !applyOn; document.getElementById('setFeed').hidden = !feedOn; document.getElementById('setApply').hidden = !applyOn;
        var extra = [feedOn && 'job search', applyOn && 'answers for applications'].filter(Boolean).join(' and ');
        // Delete my account: what goes, then the email. People do it by hand, so nothing here deletes anything.
        var open = document.getElementById('goneOpen'), part = document.getElementById('gonePart');
        document.getElementById('goneFrom').textContent = user.email || 'your email';
        document.getElementById('goneSend').href = 'mailto:contact@atshack.com?subject=' + encodeURIComponent('delete account') + '&body=' + encodeURIComponent('Please delete my ATSHack account and everything saved in it' + (extra ? ', including my ' + extra : '') + '.\n\nMy account email: ' + (user.email || ''));
        document.getElementById('goneFeed').hidden = !extra; document.getElementById('goneFeed').textContent = 'Your ' + extra + ' ' + (feedOn && !applyOn ? 'is' : 'are') + ' deleted too.';
        function gone(on) { part.hidden = !on; open.setAttribute('aria-expanded', String(on)); if (on) { part.scrollIntoView({ block: 'nearest' }); document.getElementById('goneQ').focus({ preventScroll: true }); } else open.focus(); }
        open.addEventListener('click', function() { gone(part.hidden); }); document.getElementById('goneNo').addEventListener('click', function() { gone(false); });
    })();

    (function() {
        var open = document.getElementById('changePasswordBtn'), form = document.getElementById('pwForm'), field = document.getElementById('pwNew'), eye = document.getElementById('pwShow'), msg = document.getElementById('pwMsg'), go = document.getElementById('pwSave'), label = open.querySelector('.submit-btn__label');
        document.getElementById('pwUser').value = user.email || '';
        function say(words, bad) { msg.textContent = words; msg.classList.toggle('is-err', !!bad); }
        function set(on) { form.hidden = !on; open.setAttribute('aria-expanded', String(on)); label.textContent = on ? 'Cancel' : 'Change password'; field.value = ''; field.type = 'password'; eye.textContent = 'Show'; eye.setAttribute('aria-pressed', 'false'); say('Use at least 8 characters.'); (on ? field : open).focus(); }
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
            var done = document.getElementById('pwDone'); done.hidden = false; done.textContent = out ? ATSOtherDevices.DONE : ATSOtherDevices.NOT + ' ';
            if (out) return;
            var again = document.createElement('button'); again.type = 'button'; again.id = 'pwOthers'; again.className = 'linky'; again.textContent = 'Try again';
            again.addEventListener('click', async function() { again.disabled = true; again.textContent = 'Signing them out...'; var ok = await ATSOtherDevices.signOut(sb); others(ok); (ok ? open : document.getElementById('pwOthers')).focus({ preventScroll: true }); });
            done.append(again);
        }
    })();
  }
  root.ATSSettingsPage = { mount: mount };
})(window);
