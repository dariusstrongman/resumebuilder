// Oracle Taleo Enterprise career sections: an account per employer, then one saved page after another, then Review and Submit.
// Built from the notes of atsfill (MIT, see THIRD-PARTY.md) and the public applicant guides of a few employers. Opening the form leaves a draft at the employer.
(() => {
  const SEND = false;   // the final button is only handed out when the owner switches this on
  const words = (el) => { if (!el) return ''; const copy = el.cloneNode(true); copy.querySelectorAll('.hidden-audible,.index,script,style').forEach((each) => each.remove()); return copy.textContent.replace(/\s+/g, ' ').trim(); };
  const shows = (el) => !!el?.isConnected && el.getClientRects().length > 0;
  const PATH = /^\/careersection\/([\w-]+)\/(jobdetail|jobapply)\.ftl$/i, IAM = /^\/careersection\/iam\//i;
  const job = (url) => { const value = url.searchParams.get('job') || ''; return /^[\w-]+$/.test(value) ? value : ''; };
  const by = (end) => document.querySelector(`input[id$="${end}"],button[id$="${end}"],a[id$="${end}"]`);
  const NEXT = 'saveContinueCmdBottom', LAST = 'submitCmdBottom', NOTHING = /^(not specified|select one\.*|no selection|month|year|-+)?$/i;
  const title = () => [...document.querySelectorAll('h1')].map(words).filter((text) => text && !/^errors occurred/i.test(text)).at(-1) || '';
  const errors = () => [...document.querySelectorAll('h1')].some((el) => shows(el) && /^errors occurred on this page/i.test(words(el)));
  const agreement = () => [...document.querySelectorAll('input[type="button"],input[type="submit"],button')].some((el) => shows(el) && /^\s*(i )?(accept|agree)/i.test(el.value || words(el)));
  const placed = (el) => el.id.match(/Location-(\d)$/);
  const entry = (id) => id.match(/-(?:we|edu|ed)[a-z]*-(\d+)-frm/i);
  const PARTS = [[/^(employer|company)( name)?$/i, 'company'], [/^(job )?title$|^position$/i, 'title'], [/^current job$/i, 'current'], [/^(institution|school)( name)?$/i, 'school'], [/^(program|major|field of study)$/i, 'field'], [/^education level( \(achieved\))?$|^degree$/i, 'degree']];
  const mask = (text) => { const digits = text.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, ''); return digits.length === 10 ? `(${digits.slice(0, 3)})${digits.slice(3, 6)}-${digits.slice(6)}` : ''; };
  const field = (el) => {
    const legend = el.closest('fieldset')?.querySelector('legend');
    if (/^(radio|checkbox)$/.test(el.type) && legend) return words(legend);
    const when = el.id.match(/(Begin|End|Issue|Graduation)Date\.(month|year)$/);
    if (when) return `${words(legend) || when[1] + ' Date'} ${when[2]}`;
    return words(document.querySelector(`label[for="${CSS.escape(el.id)}"]`));
  };

  (globalThis.applySites ||= {}).taleo = {
    id: 'taleo', name: 'Taleo',
  origins: ['https://*.taleo.net/*'],
    host: /^[a-z0-9-]+\.taleo\.net$/,   // Taleo Business Edition (tbe.taleo.net) is another product and does not match
    open: (url) => PATH.test(url.pathname) && job(url) ? `${url.origin}/careersection/${url.pathname.match(PATH)[1]}/jobapply.ftl?job=${job(url)}${/^[a-z]{2}$/.test(url.searchParams.get('lang') || '') ? `&lang=${url.searchParams.get('lang')}` : ''}` : '',
    key: (url) => PATH.test(url.pathname) ? job(url).toLowerCase() : '',
    inside: (url) => /^\/careersection\/[\w-]+\/(flow\.jsf|jobapply\.ftl)$/i.test(url.pathname) || IAM.test(url.pathname),   // pages of the same application whose address no longer names the job
    form: () => !IAM.test(location.pathname) && (by(NEXT) || by(LAST)) ? document.querySelector('form#et-ef') : null,
    step: () => { const form = document.querySelector('form#et-ef'); return !form || IAM.test(location.pathname) ? '' : `${title()} ${form.querySelector('input:not([type="hidden"]):not([type="button"]),select,textarea')?.id || ''}`; },
    next: () => by(LAST) ? null : by(NEXT),
    submit: () => SEND ? by(LAST) : null,
    done: () => !errors(),
    refused: () => errors() ? words(document.querySelector('.errorMessage,[class*="error" i] li')) || 'Errors occurred on this page' : '',
    closed: () => /(job|position|requisition) (is |posting is )?no longer (available|open|posted)|not accepting (job )?applications/i.test(document.body.innerText.slice(0, 3000)) && !document.querySelector('form#et-ef input'),
    stop: () => {
      if (document.querySelector('input[autocomplete="one-time-code"]')) return 'code';
      if ([...document.querySelectorAll('iframe[src*="recaptcha"],iframe[src*="hcaptcha.com"]')].some((el) => el.getBoundingClientRect().height > 100)) return 'captcha';
      // the account, its security questions and the privacy statement before it are the person's
      return IAM.test(location.pathname) || [...document.querySelectorAll('input[type="password"]')].some(shows) || document.querySelector('[id$="flowHeader:Logged"]')?.value === 'false' || !by(NEXT) && !by(LAST) && agreement() ? 'signin' : null;
    },
    received: (text) => !by(LAST) && !by(NEXT) && !agreement() && /^(thank you|process completed?)\b/i.test(title()) && text.match(/you have successfully (completed|submitted) (your|the) (job )?(submission|application)|your (job )?(submission|application) (has been|was) (successfully )?(submitted|received|completed)|thank you for applying/i)?.[0] || '',

    question: (el) => {
      const now = title();
      if (/signature/i.test(now)) return 'Your signature: ' + field(el);
      if (el.type === 'file') return /attachment/i.test(now) ? words(document.querySelector(`label[for="${CSS.escape(el.id)}"]`)) || 'File' : 'Resume for reading';   // the reader at the start writes over later pages: the person's choice
      if (/statement|conditions|agreement/i.test(now)) return 'Your consent: ' + field(el);
      return field(el);
    },
    fields: (item) => entry(item.el.id) || /reference|certif|preference|emergency/i.test(title()) || /recruitmentSourceType|sendMeJobs/.test(item.el.id) ? 'none' : undefined,
    row: (item) => {
      const { id } = item.el, hit = entry(id);
      if (!hit || /certif/i.test(id)) return null;
      const when = id.match(/(Begin|End)Date\.(month|year)$/);
      return { list: /education/i.test(id) ? 'school' : 'job', at: +hit[1], part: when && /experience/i.test(id) ? { Begin: 'start', End: 'end' }[when[1]] + { month: 'Month', year: 'Year' }[when[2]] : PARTS.find(([pattern]) => pattern.test(field(item.el)))?.[1] || '' };
    },
    group: (el) => el.type === 'checkbox' && !el.closest('fieldset') ? el.id : '',   // "Current Job" of one entry is not the one of the next
    find: (item) => document.getElementById(item.el.id),   // a place is drawn again when the one above it changes
    required: (item) => !!(document.querySelector(`label[for="${CSS.escape(item.el.id)}"] .hidden-audible`) || item.el.closest('fieldset')?.querySelector('legend .requiredimg,legend .hidden-audible')),
    options: 'input[type="checkbox"][id$="CurrentEmployer"]',
    openers: 'input[type="button"][id*="attach" i],button[id*="attach" i]',
    value: ({ el, kind }) => kind === 'select' ? (NOTHING.test(words(el.selectedOptions[0])) ? '' : words(el.selectedOptions[0])) : kind === 'choice' && el.id.endsWith('CurrentEmployer') ? (el.checked ? 'Yes' : '') : undefined,
    fill: async (item, want, key, { press, put, until, wait }) => {
      const { el } = item, id = el.id, now = () => document.getElementById(id);
      if (item.kind === 'choice') { if (!id.endsWith('CurrentEmployer')) return undefined; if (!el.checked) press(el); await wait(80); return !!now()?.checked; }
      if (/Phone$/.test(id) && key === 'phone') { const text = mask(want.text); if (!text) return false; put(el, text); return true; }
      if (el.tagName !== 'SELECT') return undefined;
      const list = () => [...(now()?.options || [])].filter((option) => !NOTHING.test(words(option)));
      if (placed(el)) await until(() => list().length, 4000);   // its choices come after the level above is set
      let hits = list().filter((option) => want.test(words(option)));
      if (!hits.length && want.also) hits = list().filter((option) => want.also(words(option)));
      if (hits.length !== 1) return false;
      put(now(), hits[0].value);
      if (placed(el)) { await wait(400); if (now()?.value !== hits[0].value && [...(now()?.options || [])].some((option) => option.value === hits[0].value)) { put(now(), hits[0].value); await wait(400); } }
      return now()?.value === hits[0].value;
    },
    // a chosen file only goes up after "Attach", which adds it to the draft and sends nothing
    afterAttach: async (area, { until, open = () => false }) => {
      const input = area.querySelector('input[type="file"]'), name = input?.files[0]?.name, button = area.querySelector('input[type="button"],button');
      if (!name || !/^attach$/i.test((button?.value || words(button)).trim())) return;
      open(button);
      await until(() => document.querySelector('form#et-ef')?.textContent.includes(name), 20000);
    }
  };
})();
