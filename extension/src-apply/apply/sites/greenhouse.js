// Greenhouse: one page, react-select lists, files go up as soon as they are attached. ADAPTERS.md explains every part.
(globalThis.applySites ||= {}).greenhouse = {
  id: 'greenhouse', name: 'Greenhouse',
  origins: ['https://job-boards.greenhouse.io/*', 'https://boards.greenhouse.io/*', 'https://job-boards.eu.greenhouse.io/*'],
  receipt: 'reported',   // /confirmation and "Thank you for applying": seen on a real one on 12-30
  host: /^(job-boards|boards)(\.eu)?\.greenhouse\.io$/,
  open: (url) => /^\/[\w-]+\/jobs\/\d+/.test(url.pathname) ? url.origin + url.pathname.match(/^\/[\w-]+\/jobs\/\d+/)[0] : '',
  key: (url) => url.pathname.match(/\/jobs\/(\d+)/)?.[1] || '',
  form: () => document.querySelector('form#application-form') || document.querySelector('form#application_form'),
  submit: (form) => form.querySelector('.application--submit button[type="submit"], button[type="submit"], #submit_app'),
  closed: () => /\?error=true/.test(location.search) || /no longer (open|accepting|available)|job (you are looking for|board).{0,40}(no longer|not found)/i.test(document.querySelector('.flash-pending, .alert, main')?.innerText.slice(0, 600) || ''),
  stop: () => document.querySelector('fieldset#email-verification, #security-input-0') ? 'code' : null,   // sent by email when its hidden check is not sure
  refused: () => [...document.querySelectorAll('.helper-text--error, [id$="-error"], .field-error-msg')].filter((el) => el.checkVisibility() && el.textContent.trim()).map((el) => el.textContent.trim())[0] || '',
  aside: '.confirmation__content__widget-wrapper, .application_tracking_widget',   // "Track your application. Sign in to keep tabs on ..." beside the thank-you (read on a real one, 12-30)
  // the thank-you page has its own address and heading, and the form is gone
  received: (text) => /\/confirmation\/?$/.test(location.pathname) && !document.querySelector('form#application-form') && text.match(/thank you for applying|your application has been (received|submitted)|application (received|submitted)/i)?.[0] || ''
};
