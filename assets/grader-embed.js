/* Free resume grader: the ONE copy of the grader form's markup, used by /resume-grader.html, /ats-resume-checker-no-sign-up.html and the home page.
   The first two carry a static copy between grader:start and grader:end: after a change to TEMPLATE run py scripts/grader_embed.py --write.
   Styles: /assets/grader-embed.css. Grading, result, email box: app.js (loaded by both pages).
   A page adds <div class="grader-shell" data-grader-mount data-grader-page="NAME"></div> and this script right after it.
   What this file also does so the home page stays light:
   - the PDF and Word readers (pdf.js, mammoth) load only when a file of that type is picked (never on page load);
   - the small helper scripts the email box and the "Fix my resume" button need load on first touch of the form;
   - every grader tracking event carries page=NAME (home, resume-grader or no-sign-up), each sent once, by app.js as before. */
(function () {
  'use strict';
  var TEMPLATE = `
            <!-- Input -->
            <div class="grader-input" id="graderInput">
                <div class="grader-tabs">
                    <button type="button" class="ri-tab active" data-tab="upload" aria-pressed="true" onclick="switchGraderTab('upload')">Upload file</button>
                    <button type="button" class="ri-tab" data-tab="paste" aria-pressed="false" onclick="switchGraderTab('paste')">Paste text</button>
                </div>
                <div id="graderUploadTab">
                    <label class="grader-label" for="graderFileInput">Your resume file</label>
                    <div class="upload-zone" id="graderUploadZone">
                        <input type="file" class="grader-file" id="graderFileInput" accept=".pdf,.doc,.docx" aria-describedby="graderUploadHint graderFileName">
                        <div class="upload-default" id="graderUploadDefault">
                            <svg class="upload-icon" aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/></svg>
                            <p class="upload-text">Drop your resume or <span class="upload-link">browse</span></p>
                            <p class="upload-hint" id="graderUploadHint">PDF or Word &middot; Up to 5 MB</p>
                        </div>
                        <div class="upload-done" id="graderUploadDone" style="display:none;">
                            <span class="upload-check" aria-hidden="true">&check;</span>
                            <span id="graderFileName"></span>
                            <button type="button" class="upload-remove" id="graderRemoveFile">Remove</button>
                        </div>
                    </div>
                </div>
                <div id="graderPasteTab" style="display:none;">
                    <label class="grader-label" for="graderResumeText">Your resume text</label>
                    <textarea id="graderResumeText" placeholder="Paste your full resume text here&hellip;" rows="6"></textarea>
                </div>
                <button class="submit-btn" id="graderBtn" onclick="gradeResume()">
                    <span class="submit-btn__label">Grade my resume</span>
                    <span class="submit-btn__price">FREE</span>
                </button>
                <p class="grader-note">We don’t keep your resume after grading. If you ask for the emailed report, we keep one line of it, our rewrite of that line and up to 4 of the problems we found, for 10 days at most. A failed grade is deleted after about 3 days.</p>
            </div>

            <!-- Read out by screen readers: the wait, then that the grade is ready -->
            <p class="grader-sr" id="graderSay" role="status"></p>

            <!-- Loading -->
            <div class="grader-loading" id="graderLoading" style="display:none;">
                <div class="spinner-large"></div>
                <p class="grader-loading-title">Reading your resume&hellip;</p>
                <p class="grader-loading-hint">Checking wording, headings, dates and contact details</p>
            </div>

            <!-- Result (populated by JS) -->
            <div class="grader-result" id="graderResult" style="display:none;"></div>`;

  var CDN = {
    pdf: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
    pdfWorker: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',
    word: 'https://unpkg.com/mammoth@1.8.0/mammoth.browser.min.js'
  };
  var loading = {};
  function load(src) {
    if (!loading[src]) {
      loading[src] = new Promise(function (resolve, reject) {
        var s = document.createElement('script');
        s.src = src;
        s.onload = resolve;
        s.onerror = function () { delete loading[src]; reject(new Error('Could not load ' + src)); };
        document.head.appendChild(s);
      });
    }
    return loading[src];
  }

  // Readers: only the one the picked file needs, and only if the page does not already have it.
  function readersFor(file) {
    var name = (file && file.name) || '';
    if (/\.pdf$/i.test(name) && !window.pdfjsLib) {
      return load(CDN.pdf).then(function () {
        if (window.pdfjsLib) window.pdfjsLib.GlobalWorkerOptions.workerSrc = CDN.pdfWorker;
      });
    }
    if (/\.docx?$/i.test(name) && !window.mammoth) return load(CDN.word);
    return Promise.resolve();
  }

  // Helpers the email box and the upsell button call (they already exist on /resume-grader.html).
  var warmed = null;
  function warm() {
    if (!warmed) {
      var jobs = [];
      if (!window.ATSEmail) jobs.push(load('/assets/email-check.js'));
      if (!window.ATSHandoff) jobs.push(load('/assets/handoff-store.js'));
      warmed = Promise.all(jobs).catch(function () { warmed = null; });
    }
    return warmed;
  }

  function mount(el) {
    if (el.getAttribute('data-grader-ready')) return;
    if (!el.querySelector('#graderInput')) el.innerHTML = TEMPLATE; // already in the HTML on pages with the static copy
    el.setAttribute('data-grader-ready', '1');
    var page = el.getAttribute('data-grader-page') || 'home';
    window.GRADER_PAGE = page;
    ['focusin', 'pointerdown', 'dragenter', 'touchstart'].forEach(function (t) {
      el.addEventListener(t, warm, { once: true, capture: true, passive: true });
    });
  }

  // Clicks made before app.js has loaded: show that we are waiting, then app.js replays them (see the end of its grader section).
  window.gradeResume = function () {
    var b = document.getElementById('graderBtn');
    if (b) { b.disabled = true; b.innerHTML = '<span class="spinner"></span>Loading&hellip;'; }
    window.__graderQueued = 1;
  };
  window.switchGraderTab = function (t) {
    window.__graderTab = t;
    [].forEach.call(document.querySelectorAll('#graderInput .ri-tab'), function (b) {
      var on = b.getAttribute('data-tab') === t;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    document.getElementById('graderUploadTab').style.display = t === 'upload' ? 'block' : 'none';
    document.getElementById('graderPasteTab').style.display = t === 'paste' ? 'block' : 'none';
  };

  [].forEach.call(document.querySelectorAll('[data-grader-mount]'), mount);

  // After app.js has run (it is a plain script above DOMContentLoaded): wrap its reader and its tracker.
  document.addEventListener('DOMContentLoaded', function () {
    var read = window.extractTextFromFile;
    if (typeof read === 'function' && !read.__graderLazy) {
      window.extractTextFromFile = function (file) {
        return readersFor(file).then(function () { return read(file); });
      };
      window.extractTextFromFile.__graderLazy = true;
    }
    var track = window.track;
    if (typeof track === 'function' && !track.__graderPage) {
      window.track = function (event, params) {
        if (/^grader_|^resume_graded$/.test(event)) params = Object.assign({ page: window.GRADER_PAGE || 'home' }, params || {});
        return track.call(this, event, params);
      };
      window.track.__graderPage = true;
    }
  });
})();
