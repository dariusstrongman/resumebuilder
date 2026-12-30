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
  // our engine only hears what is typed in the page itself, not in its frame. So we listen there
  const typed = new WeakSet(), heard = new WeakSet();
  const listen = (page) => { if (!page || heard.has(page)) return; heard.add(page); for (const type of ['input', 'change']) page.addEventListener(type, (event) => { if (event.isTrusted && event.target?.nodeType === 1) { typed.add(event.target); typed.add(page); } }, true); };
  const label = (el) => { const page = el.ownerDocument, id = base(el); return words(page.querySelector(`label[for="${CSS.escape(el.id)}"],label[for="${CSS.escape(id)}"]`)) || words(page.getElementById(el.getAttribute('aria-labelledby') || '-')) || words(el.closest('.iCIMS_TableRow,.iCIMS_FieldRow')?.querySelector('label')); };

  const face = (el) => { const now = words(el), held = doc()?.getElementById(base(el))?.value || ''; return NOTHING.test(now) || !held || /^-\d+$/.test(held) ? '' : now; };
  const picks = (el) => /^(radio|checkbox)$/.test(el.type) ? words(el.ownerDocument.querySelector(`label[for="${CSS.escape(el.id)}"]`)) : '';
  const starred = (el) => /^\*|\*$/.test(label(el)) || el.getAttribute('aria-required') === 'true' || !!el.closest('.iCIMS_TableRow,.iCIMS_FieldRow')?.querySelector('.iCIMS_RequiredField');
  const rows = () => [...(body()?.querySelectorAll('input,select,textarea') || [])].map((el) => [el, base(el).match(/(Jobs|Education)(\d+)\.(\w+)$/)]).filter(([el, hit]) => hit && el.type !== 'hidden').map(([el, hit]) => ({ el, list: hit[1] === 'Jobs' ? 'job' : 'school', at: +hit[2], part: PARTS[hit[3]] || '', now: el.type === 'checkbox' ? '' : el.tagName === 'SELECT' ? (NOTHING.test(words(el.selectedOptions[0])) ? '' : words(el.selectedOptions[0])) : el.value.trim() }));
  // Entry n of the page is job n of the resume, or nothing. If any entry already holds something else, no empty one is filled: it could be the same job twice
  const KEYS = { company: 'jobCompany', title: 'jobTitle', school: 'school', degree: 'degree', field: 'major', start: 'jobStart', end: 'jobEnd', startMonth: 'jobStartMonth', startYear: 'jobStartYear', endMonth: 'jobEndMonth', endYear: 'jobEndYear' };
  const clean = (rows, kind, me, same) => rows.every(({ list, at, part, now }) => { const one = (list === 'job' ? me.jobs : me.schools)[at]; return list !== kind || !/^(company|title|school)$/.test(part) || !now || !!one && same(now, one[part]); });

  (globalThis.applySites ||= {}).icims = {
    id: 'icims', name: 'iCIMS',
  origins: ['https://*.icims.com/*'],
    host: /^(?!(www|login|community|developer|api|support)\.)[a-z0-9-]+\.icims\.com$/,
    open: (url) => { const hit = url.pathname.match(PATH); return hit ? `${url.origin}/jobs/${hit[1]}/${hit[2] && !/^(job|login|candidate)$/.test(hit[2]) ? hit[2] + '/' : ''}job` : ''; },
    key: (url) => url.pathname.match(PATH)?.[1] || '',
    page: doc,   // where the words and the person's typing are
    form: () => { listen(doc()); return gate() || checks() ? null : body(); },   // nothing at all before the person is through the email step and its check
    step: () => { const page = doc(); return !page || gate() ? '' : `${path()} ${body()?.querySelector('[name^="P"],[name^="rcf"]')?.name || ''}${page.location.search.includes('resumeSubmitted=1') ? ' read ' + kept() : ''}`; },   // another resume chosen by the person loads the page again, empty: fill it in again
    next: (form) => [...form.querySelectorAll('button,input[type="submit"]')].find((el) => shows(el) && /^(next|continue|save and continue)$/i.test((el.value || words(el)).trim())) || null,
    submit: () => null,   // the last page's button looks like the others, and what follows it was never seen. The person sends it
    done: () => !doc()?.querySelector('.iCIMS_ErrorMsg,.iCIMS_Error'),
    refused: () => words([...(doc()?.querySelectorAll('.iCIMS_ErrorMsg,.iCIMS_Error') || [])].find((el) => shows(el) && words(el))),
    closed: () => !body() && /no longer (accepting|available|open)|job (you are looking for )?(is|has been) (closed|filled)/i.test(doc()?.body?.innerText.slice(0, 3000) || ''),
    where: () => !body() && !gate() && doc()?.querySelector('.iCIMS_ApplyOnlineButton') ? 'posting' : '',   // the job itself, before Apply
    stop: () => checks() ? 'captcha' : doc()?.querySelector('input[autocomplete="one-time-code"]') ? 'code' : gate() ? 'signin' : null,
    isSend: () => false,   // a press inside the frame is not heard out here. The page after it is seen
    received: () => !body() && !gate() && !!doc() && words(doc().body).match(/(your )?application (was|has been) (successfully )?submitted( successfully)?|thank you for (applying|submitting your application)|you have successfully applied/i)?.[0] || '',

    question: (el) => {
      if (el.name === 'PortalProfileFields.Resume_File') return kept() ? 'The resume on your profile there' : typed.has(el.ownerDocument) ? 'Your resume (attach it yourself: the page loads again and takes your typing away)' : 'Resume';   // sending it twice would start the page's reader again
      if (el.name === 'PortalProfileFields.CoverLetter_File') return 'Cover Letter';
      if (/^(radio|checkbox)$/.test(el.type) && el.closest('fieldset')) return words(el.closest('fieldset').querySelector('legend'));
      return label(el);
    },
    controls: `[id$="${FACE}"]`,
    skip: (el) => /ICurrentlyWorkHere$/.test(el.id) || /^PortalProfileFields\.Resume(_FileName)?$/.test(el.id) || el.closest('.dropdown-container') && !el.id.endsWith(FACE) || !!el.id && !!el.ownerDocument.getElementById(el.id + FACE),   // the hidden list behind a home-made one
    fields: (item) => {
      const name = base(item.el), row = rows().find((each) => each.el === item.el);
      if (row) return /start|end/.test(row.part) && !/^mm ?\/ ?yyyy$/i.test(item.el.placeholder) ? 'none' : KEYS[row.part] || 'none';   // a box that wants a day stays empty
      return name === 'PersonProfileFields.PhoneNumber' && /^(phone )?number$|^phone$/i.test(label(item.el).replace(/\*/g, '').trim()) ? 'phone' : /^PersonProfileFields\.(Source|Address(Street|Zip)|PhoneType|PhoneCountry)/.test(name) ? 'none' : undefined;
    },
    extra: () => rows().filter(({ el }) => el.type !== 'checkbox').map(({ el, list, at }) => ({ el, ask: label(el), name: `${list}-${at}`, section: list === 'job' ? 'Employment' : 'Education', kind: el.tagName === 'SELECT' ? 'select' : el.tagName === 'TEXTAREA' ? 'long' : 'text', required: starred(el), covers: [el] })),
    required: (item) => starred(item.el) || undefined,
    options: '.dropdown-result,input[type="radio"],input[type="checkbox"][id$="ICurrentlyWorkHere"]',
    taps: 'a.dropdown-select[role="combobox"]',
    value: ({ el, kind, all }) => el.id.endsWith(FACE) ? face(el) : kind === 'choice' ? all.filter((each) => each.checked).map(picks).join(', ') : kind === 'select' ? (NOTHING.test(words(el.selectedOptions[0])) ? '' : words(el.selectedOptions[0])) :
      kind === 'file' ? (el.name === 'PortalProfileFields.Resume_File' && kept() || (el.ownerDocument === doc() ? el.files[0]?.name : '') || '') : undefined,
    fill: async (item, want, key, { press, tap, put, until, wait, me, same, degree }) => {
      const { el } = item, page = el.ownerDocument, row = rows().find((each) => each.el === el);
      if (page !== doc() || (item.all || [el]).some((each) => typed.has(each)) || el.id.endsWith(FACE) && typed.has(page.getElementById(base(el)))) return false;
      if (row && !clean(rows(), row.list, me, same)) return false;
      if (row?.part === 'degree' && me.schools[row.at]?.kind === 'mba') want.also = (option) => degree('master', option);
      if (item.kind === 'choice') { const hits = item.all.filter((each) => each.type === 'radio' && want.test(picks(each))); if (hits.length !== 1) return false; if (!hits[0].checked) press(hits[0]); await wait(60); return hits[0].checked; }
      if (!el.id.endsWith(FACE)) return undefined;
      const box = el.closest('.dropdown-container'), opener = box?.querySelector('a.dropdown-select[role="combobox"]');
      if (!opener || !tap(opener)) return false;
      const search = await until(() => { const input = box.querySelector('input.dropdown-search'); return shows(input) && input; }, 1500);
      if (search && want.text) put(search, key === 'state' && me.stateName || want.text);
      const right = await until(() => { const hits = [...box.querySelectorAll('.dropdown-result')].filter((each) => shows(each) && want.test(words(each))); return hits.length === 1 ? hits[0] : null; }, 5000);
      if (!right) { tap(opener); return false; }
      press(right);
      await until(() => want.test(words(page.getElementById(el.id))), 1500);
      const now = page.getElementById(el.id), held = page.getElementById(base(el));   // what shows and what the form will send have to agree
      return want.test(words(now)) && !!held?.value && (!held.selectedOptions || want.test(words(held.selectedOptions[0])));
    },
    // "I currently work here": only on an entry that holds a job of the resume that has not ended
    history: async ({ me, tools: { press, wait, same } }) => {
      const out = { filled: [], left: [] }, all = rows();
      for (const { el, at } of all.filter(({ el, part }) => part === 'current' && el.type === 'checkbox')) {
        const job = me.jobs[at], ours = job && !typed.has(el) && ['company', 'title'].every((part) => all.some((row) => row.list === 'job' && row.at === at && row.part === part && same(row.now, job[part])));
        if (ours && job.current && !el.checked) { press(el); await wait(80); }
        if (ours && job.current && el.checked) out.filled.push({ key: 'jobCurrent', label: label(el), value: 'Yes', el, check: () => el.checked }); else out.left.push({ label: label(el), required: false, el, byPage: el.checked });
      }
      return out;
    },
    // choosing a file sends that small form at once and loads the frame again, with what the page read from the resume
    afterAttach: async (area, { until, wait }) => {
      const before = area.ownerDocument;
      if (!area.querySelector('[name="PortalProfileFields.Resume_File"]')) return true;
      const took = await until(() => doc() !== before && doc()?.readyState === 'complete' && body() && !shows(doc().getElementById('PortalProfileFields.Resume_Loading')), 25000);
      await wait(500);
      return !!took;
    }
  };
})();
