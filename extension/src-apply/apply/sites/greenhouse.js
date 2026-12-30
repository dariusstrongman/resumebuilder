// Greenhouse: one page, react-select lists, files go up as soon as they are attached. ADAPTERS.md explains every part.
(globalThis.applySites ||= {}).greenhouse = {
  id: 'greenhouse', name: 'Greenhouse',
  origins: ['https://job-boards.greenhouse.io/*', 'https://boards.greenhouse.io/*', 'https://job-boards.eu.greenhouse.io/*'],
  host: /^(job-boards|boards)(\.eu)?\.greenhouse\.io$/,
  open: (url) => /^\/[\w-]+\/jobs\/\d+/.test(url.pathname) ? url.origin + url.pathname.match(/^\/[\w-]+\/jobs\/\d+/)[0] : '',
  key: (url) => url.pathname.match(/\/jobs\/(\d+)/)?.[1] || '',
  form: () => document.querySelector('form#application-form') || document.querySelector('form#application_form'),
  submit: (form) => form.querySelector('.application--submit button[type="submit"], button[type="submit"], #submit_app'),
  // the thank-you page has its own address and heading, and the form is gone
  received: () => {
    const text = document.querySelector('.confirmation, #application_confirmation, main, body')?.innerText || '';
    return !document.querySelector('form#application-form') && /\/confirmation\b/.test(location.pathname) && /thank you for applying|application has been (received|submitted)/i.test(text) ? text : '';
  }
};
