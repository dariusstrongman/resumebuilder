// Lever: one page of plain HTML. It reads the attached resume itself and writes in the form, so the engine waits for that first.
(globalThis.applySites ||= {}).lever = {
  id: 'lever', name: 'Lever',
  origins: ['https://jobs.lever.co/*', 'https://jobs.eu.lever.co/*'],
  receipt: 'reported',   // /thanks: read in open-source projects. We have not sent one ourselves
  host: /^jobs(\.eu)?\.lever\.co$/,
  open: (url) => /^\/[^/]+\/[0-9a-f-]{36}/.test(url.pathname) ? url.origin + url.pathname.match(/^\/[^/]+\/[0-9a-f-]{36}/)[0] + '/apply' : '',
  key: (url) => url.pathname.match(/[0-9a-f]{8}-[0-9a-f-]{27}/)?.[0] || '',
  form: () => document.querySelector('form#application-form') || document.querySelector('form[action*="/apply"]'),
  question: (el) => {
    const own = el.closest('.application-question')?.querySelector('.application-label');
    return own ? (own.querySelector('.text') || own).textContent : '';
  },
  afterAttach: async (area, { until, wait, seen }) => {
    const busy = area.querySelector('.resume-upload-working');
    if (busy) { await wait(300); await until(() => !seen(busy), 12000); await wait(300); }
  },
  // places are offered under the box; choosing one is what makes it count
  afterText: async (el, key, want, { until, wait, press, oneLine }) => {
    const menu = key === 'cityLine' && el.closest('.application-field')?.querySelector('.dropdown-results');
    if (!menu) return;
    const hits = await until(() => { const now = [...menu.children].filter((option) => want.test(oneLine(option.textContent))); return now.length ? now : null; }, 3000) || [];
    if (hits.length === 1) { press(hits[0]); await wait(60); }
  },
  options: '.dropdown-results > *',
  // the name in the code can say more than the question: "Other website", saved as Stack Overflow
  slot: (name) => name.match(/^urls\[(.+)\]$/)?.[1] || '',
  submit: (form) => form.querySelector('#btn-submit, .last-section-apply button[type="submit"], button[type="submit"]'),
  closed: () => /posting (you're looking for )?(might have closed|is closed|not found)|no longer (open|available|accepting)/i.test(document.body.innerText.slice(0, 800)),
  refused: () => [...document.querySelectorAll('.error-message, .application-form .error')].filter((el) => el.checkVisibility() && el.textContent.trim()).map((el) => el.textContent.trim())[0] || '',
  received: (text) => /\/thanks\/?$/.test(location.pathname) && !document.querySelector('form#application-form') && text.match(/application (submitted|received)|thank(s| you) for applying|successfully submitted/i)?.[0] || ''
};
