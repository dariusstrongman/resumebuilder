/* first-day.js (12-31): the first page of a new account (#dayOne in account.html). The job and the resume go to /tailor/ together, over the handover every other page uses (assets/handoff-store.js).
   Nothing is read or ordered here: the Tailor page reads the file, takes the email and the payment. account.html decides who sees this and ends it.
     ATSFirstDay.mount({ uid, name() full name or '', rests() true while the writer rests, read(text) what was pasted (assets/jobs.js readPaste), job(x) its name, fail(error) }) -> { end() }
   Checked by scripts/test-first-day.mjs */
(function (root) {
  'use strict';
  var DRAFT = 'atshack:first-day', MAX_FILE = 5 * 1024 * 1024, MAX_TEXT = 50000, $ = function (id) { return document.getElementById(id); };      // the draft stays in this tab; sign-out removes every atshack: key (assets/account-menu.js)
  function mount(o) {
    var job = $('dayJob'), jobSay = $('dayJobSay'), cv = $('dayCv'), cvSay = $('dayCvSay'), drop = $('dayDrop'), input = $('dayFile'), nameLine = $('dayName'), pick = $('dayPick'), swap = $('dayPaste'), go = $('dayGo'), form = $('dayForm');
    var file = null, pasting = false, going = false, JOB = 'Copy the whole job posting and paste it here.', CV = 'A PDF or Word file, up to 5 MB.', over = false;
    function hello() { var first = o.name().trim().split(/\s+/)[0]; $('dayHi').textContent = first ? 'Welcome, ' + first + '.' : 'Welcome to ATSHack.'; }
    function tell(node, words, state) { if (node.textContent !== words) node.textContent = words; if (state) node.setAttribute('data-state', state); else node.removeAttribute('data-state'); }
    function keep() { try { if (job.value.trim() || cv.value.trim()) sessionStorage.setItem(DRAFT, JSON.stringify({ user: o.uid, job: job.value, cv: cv.value, pasting: pasting })); else sessionStorage.removeItem(DRAFT); } catch (e) {} }

    // ---- the job. Links are opened only once our server can read them (the one switch in assets/read-link.js); until then the page says right away what to do instead
    var R = root.ATSReadLink, readSays = false, reader = R ? R.mount(job, { asks: 'Paste the job posting, or its link', say: function (words, state, again) { readSays = !!words; if (words) R.write(jobSay, words, state, again); else sayJob(); } }) : null;
    if (reader) JOB = 'Paste the whole posting, or just its link.';
    function jobLength() { return job.value.replace(/https?:\/\/\S+/g, '').trim().length; }
    function jobThere() { return jobLength() >= 50; }
    function onlyLink() { return !!R && !!R.lone(job.value); }
    function sayJob() {
      if (readSays) return; if (!job.value.trim()) return tell(jobSay, JOB);
      if (onlyLink()) return tell(jobSay, reader ? JOB : 'We can\u2019t open links. Open the posting, copy its text and paste it here.', reader ? '' : 'bad');
      if (!jobThere()) return tell(jobSay, JOB);
      var x = o.read(job.value); tell(jobSay, x && x.title ? 'We read this as ' + o.job(x) + '.' : 'Got it.');
    }

    // ---- the resume: a file, or its text
    function cvThere() { return pasting ? cv.value.trim().length >= 50 : !!file; }
    function wrong(f) { return /\.doc$/i.test(f.name) ? 'This is an old Word file. Save it as .docx or PDF, then choose it again.' : !/\.(pdf|docx)$/i.test(f.name) ? 'Choose a PDF or Word file.' : f.size > MAX_FILE ? 'That file is over 5 MB. Choose a smaller one.' : !f.size ? 'That file is empty. Choose another one.' : ''; }
    function drawCv() {
      drop.hidden = pasting; cv.hidden = !pasting; nameLine.hidden = !file; nameLine.textContent = file ? file.name : ''; pick.textContent = file ? 'Choose another file' : 'Choose a file'; pick.classList.toggle('g-btn--main', !file);
    }
    function take(f) { if (!f) return; var no = wrong(f); file = no ? null : f; input.value = ''; drawCv(); tell(cvSay, no || 'Got it.', no ? 'bad' : ''); ATSNeed.check(go); }
    function paste(on) {
      pasting = on; cvSay.replaceChildren(); drawCv(); ATSNeed.check(go);
      if (!on) return tell(cvSay, file ? 'Got it.' : CV);
      cvSay.removeAttribute('data-state'); var b = document.createElement('button'); b.type = 'button'; b.className = 'day__link day__back'; b.textContent = 'Choose a file instead'; b.addEventListener('click', function () { paste(false); input.focus({ preventScroll: true }); keep(); }); cvSay.append(b);
    }
    function dropped(e) { if (!e.dataTransfer || [].indexOf.call(e.dataTransfer.types || [], 'Files') < 0) return; e.preventDefault(); drop.classList.toggle('is-over', e.type === 'dragover'); if (e.type === 'drop') take(e.dataTransfer.files[0]); }

    // ---- the one button
    function missing() {
      var list = []; if (!jobThere()) list.push({ name: job.value.trim() ? 'the full job posting' : 'the job posting', box: job, focus: job }); if (!cvThere()) list.push({ name: pasting && cv.value.trim() ? 'all of your resume' : 'your resume', box: pasting ? cv : drop, focus: pasting ? cv : input }); return list;
    }
    async function send() {
      if (going || over || o.rests()) return; var list = missing();
      if (list.length) {
        var linkSays = onlyLink() && list[0].focus === job ? reader ? reader.words() : jobSay.textContent : '';
        return ATSNeed.say(go, linkSays || 'Add ' + list.map(function (x) { return x.name; }).join(' and ') + ' to continue', { fields: list, filled: function () { return !missing().length; } });
      }
      var text = pasting ? cv.value.trim() : ''; if (text.length > MAX_TEXT) return ATSNeed.say(go, 'That resume is over 50,000 characters. Paste a shorter version.', { fields: [cv], filled: function () { return cv.value.trim().length <= MAX_TEXT; } });
      ATSNeed.clear(go); going = true; go.setAttribute('aria-busy', 'true'); keep();
      try { await ATSHandoff.putTailor({ source: 'account', mode: 'tailor', whole: true, job: job.value.trim(), resumeText: text, file: pasting ? null : file, fileName: pasting ? '' : file.name, at: Date.now() }); location.href = '/tailor/'; }
      catch (e) { free(); o.fail(e); }
    }
    function free() { going = false; go.removeAttribute('aria-busy'); }

    // what was typed in this tab before (Back from the Tailor page), or while this file was on its way, stays
    try { var d = JSON.parse(sessionStorage.getItem(DRAFT) || 'null'); if (d && d.user === o.uid) { if (!job.value) job.value = d.job || ''; if (!cv.value) cv.value = d.cv || ''; pasting = !!d.pasting; } } catch (e) {}
    hello(); paste(pasting); if (input.files && input.files[0]) take(input.files[0]); sayJob();
    job.addEventListener('input', function () { sayJob(); keep(); }); cv.addEventListener('input', keep);
    input.addEventListener('change', function () { take(input.files[0]); });
    swap.addEventListener('click', function () { paste(true); cv.focus({ preventScroll: true }); keep(); });
    ['dragover', 'dragleave', 'drop'].forEach(function (n) { drop.addEventListener(n, dropped); });
    form.addEventListener('submit', function (e) { e.preventDefault(); send(); });
    document.addEventListener('atshack:me', hello); addEventListener('pageshow', function (e) { if (e.persisted) free(); });
    root.ATSFirstDayOn = true; if (root.ATSDayPressed) { root.ATSDayPressed = false; send(); }
    return { end: function () { over = true; ATSNeed.clear(go); try { sessionStorage.removeItem(DRAFT); } catch (e) {} } };
  }
  root.ATSFirstDay = { mount: mount };
})(window);
