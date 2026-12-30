// iCIMS career portals: the form is in a frame of the same site, behind an email step with an hCaptcha and an account per employer.
// The person does the email step, the check and the account. We begin on the profile page after it. Built from iCIMS's public candidate guide and field names seen by others.
(() => {
  const words = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim();
  const shows = (el) => !!el?.isConnected && el.getClientRects().length > 0;
  const PATH = /^\/jobs\/(\d+)(?:\/([\w%.~-]+))?(?:\/[\w-]+)?\/?$/;
  // the page inside the frame, or the page itself when it is shown without one
  const doc = () => { let inside = null; try { inside = document.getElementById('icims_content_iframe')?.contentDocument; } catch (_) { return null; } return document.getElementById('icims_content_iframe') ? inside : document; };
  const path = () => doc()?.location?.pathname || '';
  const FACE = '_fakeSelected_icimsDropdown', NOTHING = /^[\s\u2014-]*(make a selection|please select.*|select)?[\s\u2014-]*$/i;
  const base = (el) => el.id.endsWith(FACE) ? el.id.slice(0, -FACE.length) : el.name || el.id;
  const checks = () => [document, doc()].filter(Boolean).flatMap((each) => [...each.querySelectorAll('iframe[src*="hcaptcha.com"],iframe[src*="recaptcha"],iframe[src*="challenges.cloudflare.com"]')]).some((el) => { const box = el.getBoundingClientRect(); return shows(el) && box.height > 100 && box.width > 100; });
  const gate = () => { const page = doc(); return !!page && (/\/login\/?$/.test(path()) || !!page.querySelector('#enterEmailForm,[name="css_loginName"]') || [...page.querySelectorAll('input[type="password"]')].some(shows)); };
  const body = () => { const page = doc(); return page ? [...page.querySelectorAll('form')].find((form) => form.querySelector('[name^="PersonProfileFields"],[name^="PortalProfileFields"],[name^="rcf"],[id$="' + FACE + '"]')) || null : null; };
  const PARTS = { Employer: 'company', CurrentEmployer: 'company', Company: 'company', JobTitle: 'title', ICurrentlyWorkHere: 'current', StartDate: 'start', EndDate: 'end', School: 'school', Degree: 'degree', Major: 'field' };
  const kept = () => { const page = doc(), at = (id) => page?.getElementById('PortalProfileFields.' + id)?.value || ''; return at('Resume_FileName') || (at('Resume') === 'true' ? 'a resume from before' : ''); };
  const label = (el) => { const page = el.ownerDocument, id = base(el); return words(page.querySelector(`label[for="${CSS.escape(el.id)}"],label[for="${CSS.escape(id)}"]`)) || words(page.getElementById(el.getAttribute('aria-labelledby') || '-')) || words(el.closest('.iCIMS_TableRow,.iCIMS_FieldRow')?.querySelector('label')); };

  (globalThis.applySites ||= {}).icims = {
    id: 'icims', name: 'iCIMS',
  origins: ['https://*.icims.com/*'],
    host: /^(?!(www|login|community|developer|api|support)\.)[a-z0-9-]+\.icims\.com$/,
    open: (url) => { const hit = url.pathname.match(PATH); return hit ? `${url.origin}/jobs/${hit[1]}/${hit[2] && !/^(job|login|candidate)$/.test(hit[2]) ? hit[2] + '/' : ''}job` : ''; },
    key: (url) => url.pathname.match(PATH)?.[1] || '',
    page: doc,   // where the words and the person's typing are
    form: () => gate() || checks() ? null : body(),   // nothing at all before the person is through the email step and its check
    step: () => { const page = doc(); return !page || gate() ? '' : `${path()} ${body()?.querySelector('[name^="P"],[name^="rcf"]')?.name || ''}${page.location.search.includes('resumeSubmitted=1') ? ' read' : ''}`; },
    next: (form) => [...form.querySelectorAll('button,input[type="submit"]')].find((el) => shows(el) && /^(next|continue|save and continue)$/i.test((el.value || words(el)).trim())) || null,
    submit: () => null,   // the last page's button looks like the others, and what follows it was never seen. The person sends it
    done: () => !doc()?.querySelector('.iCIMS_ErrorMsg,.iCIMS_Error'),
    refused: () => words([...(doc()?.querySelectorAll('.iCIMS_ErrorMsg,.iCIMS_Error') || [])].find((el) => shows(el) && words(el))),
    closed: () => !body() && /no longer (accepting|available|open)|job (you are looking for )?(is|has been) (closed|filled)/i.test(doc()?.body?.innerText.slice(0, 3000) || ''),
    stop: () => checks() ? 'captcha' : doc()?.querySelector('input[autocomplete="one-time-code"]') ? 'code' : gate() ? 'signin' : null,
    received: (text) => !body() && !gate() && !!doc() && text.match(/(your )?application (was|has been) (successfully )?submitted( successfully)?|thank you for (applying|submitting your application)|you have successfully applied/i)?.[0] || '',

    question: (el) => {
      if (el.name === 'PortalProfileFields.Resume_File') return kept() ? 'The resume on your profile there' : 'Resume';   // sending it twice would start the page's reader again
      if (el.name === 'PortalProfileFields.CoverLetter_File') return 'Cover Letter';
      if (/^(radio|checkbox)$/.test(el.type) && el.closest('fieldset')) return words(el.closest('fieldset').querySelector('legend'));
      return label(el);
    },
    heading: '.iCIMS_SectionTitle,h2.iCIMS_SubHeader',
    controls: `[id$="${FACE}"]`,
    choice: (el) => words(el.ownerDocument.querySelector(`label[for="${CSS.escape(el.id)}"]`)),
    skip: (el) => /^PortalProfileFields\.Resume(_FileName)?$/.test(el.id) || el.closest('.dropdown-container') && !el.id.endsWith(FACE) || !!el.id && !!el.ownerDocument.getElementById(el.id + FACE),   // the hidden list behind a home-made one
    fields: (item) => { const name = base(item.el); return name === 'PersonProfileFields.PhoneNumber' && /^(phone )?number$|^phone$/i.test(label(item.el).replace(/\*/g, '').trim()) ? 'phone' : /^PersonProfileFields\.(Source|Address(Street|Zip)|PhoneType|PhoneCountry)|(Jobs|Education)\d+\./.test(name) ? 'none' : undefined; },
    row: (item) => { const hit = base(item.el).match(/(Jobs|Education)(\d+)\.(\w+)$/); return hit ? { list: hit[1] === 'Jobs' ? 'job' : 'school', at: +hit[2], part: PARTS[hit[3]] || '' } : null; },
    find: (item) => doc()?.getElementById(item.el.id),
    required: (item) => /^\*|\*$/.test(label(item.el)) || item.el.getAttribute('aria-required') === 'true' || !!item.el.closest('.iCIMS_TableRow,.iCIMS_FieldRow')?.querySelector('.iCIMS_RequiredField'),
    options: '.dropdown-result,input[type="checkbox"][id$="ICurrentlyWorkHere"]',
    openers: 'a.dropdown-select[role="combobox"]',
    value: ({ el, kind }) => el.id.endsWith(FACE) ? (NOTHING.test(words(el)) || !/^(?!-?\d*-999$|-1$).+/.test(doc()?.getElementById(base(el))?.value || '') ? '' : words(el)) : kind === 'select' && NOTHING.test(words(el.selectedOptions[0])) ? '' : kind === 'choice' && /ICurrentlyWorkHere$/.test(el.id) ? (el.checked ? 'Yes' : '') : undefined,
    fill: async (item, want, key, { press, put, until, wait, oneLine, open = () => false }) => {
      const { el } = item, page = el.ownerDocument;
      if (item.kind === 'choice') { if (!/ICurrentlyWorkHere$/.test(el.id)) return undefined; if (!el.checked) press(el); await wait(60); return el.checked; }
      if (!el.id.endsWith(FACE)) return undefined;
      const box = el.closest('.dropdown-container'), opener = box?.querySelector('a.dropdown-select[role="combobox"]');
      if (!opener || !open(opener)) return false;
      const search = await until(() => { const input = box.querySelector('input.dropdown-search'); return shows(input) && input; }, 1500);
      if (search && want.text) put(search, want.name || want.text);
      const right = await until(() => { const hits = [...box.querySelectorAll('.dropdown-result')].filter((each) => shows(each) && want.test(words(each))); return hits.length === 1 ? hits[0] : null; }, 5000);
      if (!right) { open(opener); return false; }
      press(right);
      await until(() => want.test(words(page.getElementById(el.id))), 1500);
      const now = page.getElementById(el.id), held = page.getElementById(base(el));   // what shows and what the form will send have to agree
      return want.test(words(now)) && !!held?.value && (!held.selectedOptions || want.test(oneLine(held.selectedOptions[0]?.textContent)));
    },
    reloads: true,   // so never after the person began to type: it would take their words away
    // choosing a file sends that small form at once and loads the frame again, with what the page read from the resume
    afterAttach: async (area, { until, wait }) => {
      const before = area.ownerDocument;
      if (!area.querySelector('[name="PortalProfileFields.Resume_File"]')) return;
      await until(() => doc() !== before && doc()?.readyState === 'complete' && body() && !shows(doc().getElementById('PortalProfileFields.Resume_Loading')), 25000);
      await wait(500);
    }
  };
})();
