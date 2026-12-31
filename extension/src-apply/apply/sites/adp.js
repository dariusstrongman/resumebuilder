// ADP Workforce Now, career center (not ADP MyJobs): a wizard behind a code sent by mail or phone. The person gives their details and the code, then we go on.
// Built from the notes of atsfill only (MIT, see THIRD-PARTY.md): the wizard cannot be seen signed out. Opening it leaves a draft at the employer, so the
// person presses Apply. What the page says after a send was never seen, so received() never says yes, and sending by itself stays off.
(() => {
  const words = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim();
  const button = () => document.querySelector('#ja_sv_cw_next_footer_btn,#submitApplication');
  const form = () => { let box = button(); while (box && box !== document.body && !box.querySelector('input:not([type="hidden"]),textarea,select,sdf-radio-group')) box = box.parentElement; return box && box !== document.body ? box : button() && [...document.querySelectorAll('h1,h2,h3')].some((head) => /^review\b/i.test(words(head)) && head.getClientRects().length) ? button().closest('main,form,[role="main"]') || button().parentElement : null; };   // the last look has nothing to fill in
  const LIST = 'wfn-dropdown-list', RADIO = 'sdf-radio-group', SELECT = 'sdf-select-simple';
  const listed = (el) => { const now = words((el.shadowRoot || el).querySelector('#selected-label')); return /^(choose|select)\b/i.test(now) ? '' : now; };
  const picked = (el) => words(el.closest('.MDFSelectBox__value-container')?.querySelector('[class*="single-value"]'));
  const bare = (option) => option.replace(/^[A-Z]{2} - /, '');
  // what the person typed at the sign-up is theirs and stays
  const GIVEN = /^personalInfomation(FirstName|LastName|Email|MobileNumberError)$/;
  const FIXED = { personalInfomationMiddleName: 'middle', PersonalAddress_country: 'country', PersonalAddress_address_line1: 'street', PersonalAddress_address_line2: 'street2', PersonalAddress_city: 'city', PersonalAddress_state: 'state', PersonalAddress_postalCode: 'zip' };
  const NEW = { personalInfomationFirstName: 'first', personalInfomationLastName: 'last', personalInfomationMobileNumberError: 'phone' };

  (globalThis.applySites ||= {}).adp = {
    id: 'adp', name: 'ADP Workforce Now',
  origins: ['https://workforcenow.adp.com/*'],
    host: /^workforcenow\.adp\.com$/,
    open: (url) => { const get = (name) => [...url.searchParams].find(([each]) => each.toLowerCase() === name.toLowerCase())?.[1] || ''; return /^\/mascsr\/(default|applicant)\/mdf\/recruitment\/(recruitment|postLogin)\.html$/i.test(url.pathname) && /^[\w-]+$/.test(get('cid')) && /^\d+(_\d+)?$/.test(get('jobId')) ? `${url.origin}/mascsr/default/mdf/recruitment/recruitment.html?cid=${get('cid')}${/^\w+$/.test(get('ccId')) ? `&ccId=${get('ccId')}` : ''}&jobId=${get('jobId')}&lang=en_US` : ''; },
    key: (url) => { const get = (name) => [...url.searchParams].find(([each]) => each.toLowerCase() === name)?.[1] || ''; return get('cid') && get('jobid') ? `${get('cid')}/${get('jobid')}`.toLowerCase() : ''; },
    form,
    step: () => !form() ? '' : document.getElementById('personalInfomationFirstName') ? 'personal' : document.getElementById('submitApplication') ? 'attest' : document.querySelector('[id^="vsid"]') ? 'selfid' : document.querySelector('[id^="question_"],#commentTextArea,#desiredSalaryId') ? 'questions' : form().querySelector('input[type="file"]') ? 'resume' : 'other',
    submit: () => document.getElementById('submitApplication'),
    next: () => document.getElementById('submitApplication') ? null : document.getElementById('ja_sv_cw_next_footer_btn'),
    done: (box) => !document.getElementById('error')?.textContent.trim() && ![...box.querySelectorAll('[aria-required="true"]')].some((el) => 'value' in el && !el.value && !picked(el)),
    autopilot: false, stops: true,
    refused: () => { const at = button() && document.getElementById('error'), said = at?.getClientRects().length ? words(at) : ''; return /\b(is|are) (required|invalid|not valid)\b|please (correct|enter|select|choose|provide|answer)/i.test(said) && !/went wrong|try again later|unexpected|unavailable|timed? ?out/i.test(said) ? said.slice(0, 200) : ''; },   // only a named answer. An unclear error stays "not sure"
    received: () => '',
    stop: () => document.querySelector('.otpDialogContent,#oneTimePassWord') ? 'code' : document.querySelector('#guestEmail,#guestFirstName,input[type="password"]') ? 'signin' : null,

    question: (el) => {
      if (el.type === 'file') return /\.(pdf|docx?)\b/i.test(words(el.parentElement)) ? 'Attached file' : 'Resume';
      if (el.id === 'electronicSignature' || el.name === 'self_att_agree_chk') return 'Your signature: ' + (el.getAttribute('aria-label') || words(document.querySelector(`label[for="${CSS.escape(el.id)}"]`)));
      if (el.matches(RADIO)) return el.getAttribute('label') || words(document.querySelector(`label[for="${CSS.escape(el.id || '-')}"]`));
      return '';
    },
    controls: `${LIST},${RADIO},${SELECT}`,
    skip: (el) => !!el.parentElement?.closest(`${LIST},${RADIO},${SELECT}`),
    group: (el) => el.id,
    required: (item) => { const label = item.el.id && document.querySelector(`label[for="${CSS.escape(item.el.id)}"]`); return item.kind === 'file' || item.el.getAttribute('aria-required') === 'true' || /\*\s*$/.test(words(label)); },
    fields: (item) => {
      const id = item.el.id;
      if (GIVEN.test(id)) return NEW[id] || 'none';   // typed at the sign-up. The same as we know: fine. Anything else stays and is shown to them, see fill
      if (/^personalInfomation/.test(id)) return FIXED[id] || 'none';
      return FIXED[id] || (/^PersonalAddress|^desiredSalary|^add_info/.test(id) || id === 'electronicSignature' ? 'none' : undefined);
    },
    options: `${LIST},sdf-radio-button,input[role="combobox"],[id^="react-select-"][id*="-option-"]`,
    optionText: (row) => bare(words(row)),
    // its searchable lists draw rows without a role: opened, read and left again. A long list (countries) is no choice to read
    choices: async ({ el, kind }, { press, until, wait }) => {
      if (el.matches(RADIO)) return [...el.querySelectorAll('sdf-radio-button')].map((each) => each.getAttribute('label') || words(each));
      if (kind !== 'pick' || picked(el)) return [];
      const rows = () => [...document.querySelectorAll('[id^="react-select-"][id*="-option-"]')].filter((row) => row.getClientRects().length);
      if (rows().length) return [];   // some other list is open
      press(el);
      const all = (await until(() => rows().length && rows(), 1200) || []).map(words);
      el.blur(); await wait(60);
      return all.length <= 40 ? all : [];
    },
    value: (item) => { const { el } = item; return el.matches(LIST) || el.matches(SELECT) ? listed(el) : el.matches(RADIO) ? el.querySelector('sdf-radio-button[aria-checked="true"]')?.getAttribute('label') || '' : item.kind === 'pick' ? picked(el) : item.kind === 'choice' ? el.checked ? 'Yes' : '' : el.type === 'tel' || /MobileNumber/.test(el.id) ? el.value.replace(/^\+1$/, '') : undefined; },
    fill: async (item, want, key, tools) => {
      const { el } = item, { press, put, until, wait } = tools;
      if (GIVEN.test(el.id) && el.value.replace(/^\+1$/, '').trim()) return false;
      if (item.kind === 'choice' || el.matches(SELECT)) return false;
      if (el.matches(RADIO)) { const hits = [...el.querySelectorAll('sdf-radio-button')].filter((each) => want.test(each.getAttribute('label') || words(each))); if (hits.length !== 1) return false; press(hits[0]); await wait(60); return hits[0].getAttribute('aria-checked') === 'true'; }
      if (el.matches(LIST)) {
        const list = () => [...document.querySelectorAll('[role="option"]')].filter((option) => option.getClientRects().length && !el.contains(option));
        if (list().length) return false;   // some other list is open
        press(el);
        const right = (await until(() => list().length && list(), 2000) || []).filter((option) => want.test(bare(words(option))));
        if (right.length !== 1) { press(el); return false; }
        press(right[0]); await wait(80);
        const test = want.test; want.test = (now) => test(bare(now));
        return want.test(listed(el));
      }
      if (item.kind === 'pick') {
        const list = () => [...document.querySelectorAll(`[id^="react-select-"][id*="-option-"]`)].filter((option) => option.getClientRects().length);
        press(el);
        let right = (await until(() => list().length && list(), 1200) || []).filter((option) => want.test(words(option)));
        if (!right.length && want.text) { put(el, want.text); await wait(300); right = list().filter((option) => want.test(words(option))); }
        if (right.length !== 1) { put(el, ''); el.blur(); return false; }
        press(right[0]); await wait(80);
        if (el.id === 'PersonalAddress_country') await until(() => document.getElementById('PersonalAddress_state')?.matches(LIST), 4000);   // the state becomes a list a moment later
        return want.test(picked(el));
      }
      if (el.id === 'PersonalAddress_state') return false;   // still a plain box: no country yet
      if (want.when) { if (!want.when.day || !/mm\/dd/i.test(el.placeholder)) return false; put(el, `${String(want.when.month).padStart(2, '0')}/${String(want.when.day).padStart(2, '0')}/${want.when.year}`); await wait(40); return want.test(el.value); }
      return undefined;
    },
    afterAttach: async (area, { until, wait }) => { await until(() => /\.(pdf|docx?)\b/i.test(words(area)) && !/\b\d?\d%/.test(words(area)), 20000); await wait(300); }   // Next can be pressed only after the upload is through
  };
})();
