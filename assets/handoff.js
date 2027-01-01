(function () {
  const form = document.querySelector('#resumeForm');
  if (!form) return;
  const draftKey = 'atshack:tailor:checkout-draft';
  const session = window.ATSTailorSession;
  const select = (selector) => form.querySelector(selector);
  const resume = select('#resumeText');
  const job = select('#jobText');
  const email = select('#userEmail');
  const cover = select('#coverLetter');
  const promo = select('#promoCode');
  const promoWrap = select('#promoInputWrap');
  const promoToggle = select('#promoToggle');
  const banner = document.querySelector('[data-got]');
  const bar = select('[data-carried]');
  const card = bar.closest('.form-card');
  const edit = select('[data-carried-edit]');
  const preview = select('[data-carried-preview]');
  const details = select('#carried-preview');
  const cleanup = select('[name="resumeMode"][value="cleanup"]');
  const cleanupInstead = select('[data-cleanup-instead]');
  const advice = window.ATSPageAdvice || {   // the file did not load: the form works without the advice
    choice: { get: (own) => own || null, set() {}, done() {} }, attach: () => ({ now() {}, soon() {}, show() {} })
  };
  const lengths = [...form.querySelectorAll('[name="page_pref"]')];
  const pagesNow = () => (lengths.find((radio) => radio.checked) || lengths[0]).value;
  const setPages = (value) => { lengths.forEach((radio) => { radio.checked = radio.value === (value === '2' ? '2' : '1'); }); };
  const lengthNote = advice.attach(select('[data-page-advice]'), {
    text: () => window.resumeMode === 'upload' ? window.uploadedResumeText : resume.value,
    pages: pagesNow,
    choose: (value) => {
      setPages(value);
      advice.choice.set(value);
      saveDraft();
    },
    focus: () => lengths[1].focus({ preventScroll: true })
  });
  let carried;
  let fileURL;

  function chooseMode(mode) {
    select(mode === 'cleanup' ? '[name="resumeMode"][value="cleanup"]' : '[name="resumeMode"][value="tailor"]').checked = true;
    window.applyModeUI();
  }

  function showPromo(value, open) {
    promo.value = value;
    promoWrap.hidden = !open;
    promoToggle.setAttribute('aria-expanded', String(open));
    promo.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function inferredSource(data) {
    if (data.workspace) return 'workspace';
    if (location.hash === '#from-home') return 'home';
    if (!document.referrer) return '';
    const from = new URL(document.referrer);
    if (from.origin !== location.origin) return '';
    if (from.pathname === '/') return 'home';
    if (from.pathname === '/resume-grader.html') return 'grader';
    if (from.pathname === '/account.html') return 'account';
    return 'tools';
  }

  // HANDOFF_TRUTH: Describe the fields the sender actually provided.
  function describeHandoff(data) {
    const fields = [];
    if (data.resumeText?.trim() || data.file) fields.push('your resume');
    if (data.job?.trim()) fields.push('the job posting');
    if (data.email?.trim()) fields.push('your email');
    if (data.promo?.trim()) fields.push('your code');
    if (!fields.length) return null;
    const joined = fields.length > 2 ? fields.slice(0, -1).join(', ') + ', and ' + fields.at(-1) : fields.join(' and ');
    const from = { home: 'the home page', grader: 'the grader', builder: 'the builder', tools: 'the tools page',
      account: 'your account', workspace: 'the workspace' };
    return {
      source: data.source,
      text: joined[0].toUpperCase() + joined.slice(1) + ' came over from ' + (from[data.source] || 'the previous page') + '.',
      resume: fields.includes('your resume'),
      job: fields.includes('the job posting')
    };
  }

  function clearURL() {
    if (fileURL) URL.revokeObjectURL(fileURL);
    fileURL = '';
  }

  function refreshPreview() {
    const upload = window.resumeMode === 'upload';
    const name = upload ? window.uploadedResumeName : '';
    const file = upload ? window.uploadedFile : null;
    const text = upload ? window.uploadedResumeText : resume.value;
    select('[data-carried-cv]').textContent = name || (text.trim() ? 'Your pasted resume' : 'No resume added');
    const posting = job.value.replace(/\s+/g, ' ').trim();
    select('[data-carried-job]').textContent = posting
      ? 'Posting: ' + (posting.length > 70 ? posting.slice(0, 70) + '…' : posting) : 'No job posting added';
    if (details.hidden) return;
    select('[data-preview-job]').textContent = job.value;
    const body = select('[data-preview-resume]');
    body.replaceChildren();
    clearURL();
    if (text || !file) {
      const paragraph = document.createElement('p');
      paragraph.className = 'carried__text';
      paragraph.textContent = text || 'No resume added';
      body.append(paragraph);
    }
    if (file) {
      fileURL = URL.createObjectURL(file);
      const pdf = /\.pdf$/i.test(file.name);
      if (pdf && navigator.pdfViewerEnabled && !text) {
        const frame = document.createElement('iframe');
        frame.className = 'carried__pdf';
        frame.title = 'Your uploaded resume: ' + file.name;
        frame.src = fileURL;
        body.append(frame);
      }
      const link = document.createElement('a');
      link.className = 'carried__file-link';
      link.href = fileURL;
      link.download = file.name;
      link.textContent = 'Download your original ' + (pdf ? 'PDF' : 'Word file');
      body.append(link);
    }
  }

  function setFolded(folded) {
    card.classList.toggle('is-carried', folded);
    edit.setAttribute('aria-expanded', String(!folded));
    edit.textContent = folded ? 'Edit' : 'Done';
  }

  function syncHandoff() {
    if (!carried) return;
    const needsPosting = window.needsTailorPosting();
    if (needsPosting) setFolded(false);
    banner.textContent = carried.text + (needsPosting && !carried.job ? ' Paste the job posting.' : '');
    cleanupInstead.hidden = !carried.resume || !needsPosting;
    edit.hidden = needsPosting;
    refreshPreview();
  }

  function saveDraft() {
    session.setDraft(draftKey, {
      resumeText: resume.value,
      uploadText: window.uploadedResumeText,
      fileName: window.uploadedResumeText ? window.uploadedResumeName : '',
      inputTab: window.resumeMode,
      job: job.value,
      email: email.value,
      mode: window.getResumeMode(),
      cover: cover.checked,
      pages: pagesNow(),
      promo: window.isOwnPack?.(promo.value) ? '' : promo.value,
      promoOpen: !promoWrap.hidden && !window.isOwnPack?.(promo.value),
      handoff: form.dataset.handoff === 'true',
      workspace: form.dataset.workspace === 'true',
      carried,
      folded: card.classList.contains('is-carried')
    }, ['resumeText', 'uploadText', 'job', 'email', 'mode', 'cover', 'promo']);
  }

  function fillDraft(draft, fresh) {
    chooseMode(draft.mode);
    resume.value = draft.resumeText || '';
    if (draft.uploadText && draft.fileName) window.setTailorUpload(null, draft.uploadText, draft.fileName);
    window.switchResumeTab(draft.inputTab || 'upload');
    job.value = draft.job || '';
    job.dispatchEvent(new Event('input'));
    if (draft.email !== undefined) email.value = draft.email;
    cover.checked = !!draft.cover;
    // PAGE_CHOICE: an order that comes from /tailor/ keeps the length shown there, whatever was picked in another tab. Otherwise this
    // tab's own pick, then its draft, then the last pick in this browser.
    if (draft.workspace && (draft.pages === '1' || draft.pages === '2')) {
      setPages(draft.pages);
      if (fresh) advice.choice.set(draft.pages);
    } else setPages(advice.choice.get(draft.pages) || '1');
    showPromo(draft.promo || '', draft.promoOpen || !!draft.promo);
    carried = draft.carried;
    setFolded(!!draft.folded);
  }

  async function init() {
    const incoming = await window.ATSHandoff.take();
    const saved = session.get(draftKey);
    const query = new URLSearchParams(location.search);
    form.dataset.handoff = String(!!(incoming || saved?.handoff || saved?.carried));
    if (incoming) {
      incoming.source ||= inferredSource(incoming);
      carried = describeHandoff(incoming);
      const name = incoming.fileName || incoming.file?.name;
      const uploaded = incoming.file || (name && incoming.resumeText);
      fillDraft({
        ...incoming, carried, resumeText: uploaded ? '' : incoming.resumeText,
        inputTab: uploaded || !incoming.resumeText ? 'upload' : 'paste',
        folded: carried?.resume && (carried.job || incoming.mode === 'cleanup')
      }, true);
      if (uploaded) window.setTailorUpload(incoming.file || null, incoming.resumeText, name);
      if (incoming.file && !incoming.resumeText) window.readTailorUpload().catch(() => {});
    } else if (saved) {
      fillDraft(saved);
    } else {
      setPages(advice.choice.get() || '1');
      if (query.get('mode') === 'cleanup') chooseMode('cleanup');
      const code = query.get('promo');
      if (code) {
        showPromo(code === '1' ? '' : code, true);
        promo.focus();
      }
    }

    banner.hidden = !carried;
    bar.hidden = !carried || (!carried.resume && !carried.job);
    if (['grader', 'builder'].includes(carried?.source)) window._checkoutSource = carried.source;
    syncHandoff();
    if (incoming && carried) {
      if (window.getResumeMode() === 'tailor' && !carried.job) job.focus();
      else if (!carried.resume) select('#uploadZone').focus();
      else email.focus();
    }

    const workspace = incoming ? incoming.workspace : saved?.workspace;
    form.dataset.workspace = String(!!workspace);
    const update = () => {
      syncHandoff();
      saveDraft();
      lengthNote.soon();
    };
    lengths.forEach((radio) => radio.addEventListener('click', () => {
      advice.choice.set(radio.value);
      lengthNote.show();
    }));
    lengthNote.now();
    form.addEventListener('input', update);
    form.addEventListener('change', update);
    document.addEventListener('tailor:resume-change', update);
    promoToggle.addEventListener('click', saveDraft);
    document.addEventListener('resumego:auth-ready', saveDraft);
    addEventListener('pagehide', clearURL);
    addEventListener('pageshow', (event) => {
      if (event.persisted) {
        setPages(advice.choice.get(pagesNow()));
        lengthNote.show();
        window.resetBtn(select('#submitBtn'));
        if (!bar.hidden) refreshPreview();
      }
    });
    cleanupInstead.addEventListener('click', () => {
      cleanup.checked = true;
      cleanup.dispatchEvent(new Event('change', { bubbles: true }));
      select('#submitBtn').focus();
    });
    preview.addEventListener('click', () => {
      details.hidden = !details.hidden;
      preview.setAttribute('aria-expanded', String(!details.hidden));
      select('.carried__cue').textContent = details.hidden ? 'Preview resume and posting ⌄' : 'Hide preview ⌃';
      if (details.hidden) clearURL();
      else refreshPreview();
    });
    edit.addEventListener('click', () => {
      const folded = !card.classList.contains('is-carried');
      setFolded(folded);
      if (!folded) {
        if (!details.hidden) preview.click();
        (window.resumeMode === 'paste' ? resume : select('#uploadZone')).focus();
      }
      update();
    });
    if (incoming || saved) saveDraft();

    if (incoming) {
      session.remove('atshack:tailor:result:' + location.pathname);
      session.remove('atshack:tailor:inline-result');
    }
    if (workspace) {
      window.ATSHandoffMode = incoming?.mode || saved?.mode;
      const { startWorkspaceCheckout } = await import('./tailor-flow.js?v=1231read');
      startWorkspaceCheckout(form, !!incoming && !!incoming.email);
    }
    if (!incoming) {
      const { restoreWorkspaceResult } = await import('./tailor-progress.js?v=1231read');
      restoreWorkspaceResult();
      const inline = session.get('atshack:tailor:inline-result');
      if (inline && !document.querySelector('.tailor-progress')) window.showResult(inline);
    }
  }

  init();
})();
