// An invented system for the tests only: a form of several pages. world.cjs puts it into the copy of the build, it is never in the real one.
(globalThis.applySites ||= {}).steps = {
  id: 'steps', name: 'Steps',
  origins: ['https://steps.example/*'],
  receipt: 'seen',
  host: /^steps\.example$/,
  open: (url) => /^\/job\/\d+/.test(url.pathname) ? url.origin + url.pathname.match(/^\/job\/\d+/)[0] : '',
  key: (url) => url.pathname.match(/^\/job\/(\d+)/)?.[1] || '',
  form: () => document.querySelector('form'),
  step: () => document.querySelector('form')?.dataset.step || '',
  next: () => document.querySelector('#next'),
  submit: () => document.querySelector('#final'),
  done: () => !document.querySelector('.error'),
  refused: () => document.querySelector('.error')?.textContent || '',
  received: (text) => /\/received$/.test(location.pathname) && text.match(/we received your application/i)?.[0] || '',
  held: (text) => /\/code$/.test(location.pathname) && text.match(/enter the code we sent to finish/i)?.[0] || '',
  stop: () => document.querySelector('input[type="password"]') ? 'signin' : null
};
