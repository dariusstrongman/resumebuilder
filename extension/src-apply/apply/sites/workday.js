// Workday: an account, then a form of several steps. Only the step showing is in the page, every step is saved when it is left, and a redraw builds
// all fields anew, so a field is always looked up again by its own name and never kept.
// Marks (data-automation-id, data-fkit-id) and control behavior: see tests/apply/workday/REPORT.md. Knowledge taken from atsfill (MIT, (c) 2026 shbernal), no code copied.
// Terms on automatic sending: not read by us for any employer, so no claim here. autopilot stays false until the owner decides.
{
// ---- small helpers. No use of the page at load time: this file is also read in the extension's worker ----
const auto = (...ids) => ids.map((id) => `[data-automation-id="${id}"]`).join();
const tidy = (value) => String(value ?? '').replace(/[\u200b-\u200d\u2060\ufeff]/g, '').replace(/\s+/g, ' ').trim();
const canon = (value) => tidy(value).toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s*(\*|\(required\))$/, '').replace(/[?.:!\s]+$/, '');
const seen = (el) => !!el && el.isConnected && (!el.checkVisibility || el.checkVisibility({ visibilityProperty: true }));
const digits = (value) => String(value).replace(/\D/g, '');
const textOf = (el) => tidy(el?.innerText ?? el?.textContent);
const $ = (selector, root = document) => root.querySelector(selector), $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const NEXT = auto('pageFooterNextButton', 'bottom-navigation-next-button');
const ACTIVE = auto('progressBarActiveStep');
const LIST_BUTTON = 'button[aria-haspopup="listbox"]';
const SEARCH = 'input[data-uxi-widget-type="selectinput"],input[role="combobox"]';
const PART = 'input[role="spinbutton"],input[data-automation-id^="dateSection"]';
const PILL = auto('selectedItem') + ',[role="listbox"] [role="option"]';
const KNOWN = /^(create account ?\/ ?sign in|autofill with resume|quick apply|my information|my experience|application questions( \d of \d)?|voluntary disclosures|personal information|self[- ]identify|take assessment|review)$/i;
let SEND = false;   // sending is off. See send()

// ---- where the page is ----
const footer = () => $$(NEXT).find(seen) || $$('button').filter(seen).find((el) => /^(save and continue|next|continue|submit)$/i.test(textOf(el)) && progress()) || null;
const progress = () => $(auto('progressBar')) || $$('ol,ul').find((el) => /\bstep \d+ of \d+/i.test(el.textContent)) || null;
function stepName() {
  const active = $(ACTIVE) || progress()?.querySelector('[aria-current="step"]');
  if (active) return tidy($$('label,span,div', active).map((el) => el.children.length ? '' : tidy(el.textContent)).filter(Boolean).at(-1) || active.textContent).replace(/^(current )?step \d+ of \d+\s*/i, '');
  return footer() ? $$('h1,h2').map(textOf).find((text) => KNOWN.test(text)) || '' : '';
}
const kindOf = (step) => /^(autofill|quick apply)/i.test(step) ? 'read' : /^my information$/i.test(step) ? 'info' : /^my experience$/i.test(step) ? 'experience' : /^application questions/i.test(step) ? 'questions' :
  /^review$/i.test(step) ? 'review' : /^create account|sign in$/i.test(step) ? 'account' : step ? 'private' : '';   // disclosures, self identify, assessments and any step we don't know: only the person's own saved answers
const jobOf = (href) => {
  let url;
  try { url = new URL(href, globalThis.location?.href); } catch (_) { return null; }
  const back = /\/login\/?$/.test(url.pathname) && url.searchParams.get('redirect');   // the sign-in page holds the way back to the job
  if (back) { try { url = new URL(back, url.origin); } catch (_) { return null; } }
  const own = url.hostname.match(/^([a-z0-9-]+)\.wd\d+\.myworkdayjobs\.com$/), shared = /^wd\d+\.myworkdaysite\.com$/.test(url.hostname);
  const path = url.pathname.replace(/\/apply(\/.*)?$/, '').replace(/\/$/, '');
  const hit = own ? path.match(/^((?:\/[a-z]{2}-[A-Z]{2})?\/[^/]+)\/(?:job(?:\/[^/]+)?|details)\/([^/]+)$/) : shared ? path.match(/^((?:\/[a-z]{2}-[A-Z]{2})?\/recruiting\/([^/]+)\/[^/]+)\/(?:job(?:\/[^/]+)?|details)\/([^/]+)$/) : null;
  return hit ? { form: url.origin + path + '/apply/applyManually', key: `${own ? own[1] : hit[2]}/${hit.at(-1)}` } : null;
};

function stop() {
  const frame = $$('iframe').find((el) => /recaptcha|hcaptcha|turnstile|captcha/i.test(el.src + ' ' + el.title) && !/size=invisible/.test(el.src) && !el.closest('.grecaptcha-badge') && seen(el) && el.getBoundingClientRect().height > 30);
  if (frame) return 'captcha';
  if ($$('input[autocomplete="one-time-code"]').some(seen)) return 'code';
  if ($$('input[type="password"]').some(seen) || $$(auto('signInContent', 'SignInWithEmailButton', 'createAccountSubmitButton')).some(seen)) return 'signin';
  if (kindOf(stepName()) === 'account') return 'signin';
  const words = $$('[role="dialog"],[role="alert"],h1,h2').filter(seen).map(textOf).join(' | ');
  if (/enter (the|your) (verification |security )?code/i.test(words)) return 'code';
  if (/session (has |is about to )?(expired?|timed? ?out|ended)|signed out (due to|because of) inactivity|verify your account/i.test(words)) return 'signin';
  return null;
}
let review = '';   // the job whose Review step was seen in this page
function received() {   // two things in one notice, the form gone, and the Review step of this very job seen before it
  if (!review || review !== jobOf(location.href)?.key && review !== '*' || footer() || progress() || stop()) return '';
  for (const box of [...$$('[role="dialog"]'), ...$$('h1,h2').map((el) => el.parentElement)].filter(seen)) {
    const head = $$('h1,h2,h3', box).map(textOf).find((text) => /^(congratulations|thank you|application (submitted|received))\b/i.test(text));
    if (!head) continue;
    const rest = textOf(box).replace(head, ' ');
    if (/application (has been |was )?(successfully )?(submitted|received)|successfully submitted|thank(s| you) for applying/i.test(rest) && !/account (has been |was )?created|not (been )?(submitted|received)|could ?n.t|error/i.test(rest)) return textOf(box);
  }
  return '';
}
function where() {
  const block = stop();
  if (block) return block;
  if (received()) return 'sent';
  if (!footer()) {
    const text = document.body?.innerText || '';
    if ($$(auto('alreadyApplied')).some(seen) || /you('ve| have) already applied (for|to) this (job|position)/i.test(text)) return 'applied';
    if ($$(auto('autofillWithResume', 'applyManually', 'useMyLastApplication')).some(seen) || /start your application/i.test(text)) return 'choice';
    if (/page you are looking for doesn.t exist|no longer (available|accepting|posted)|job (posting )?(has been|is) (closed|filled|removed)/i.test(text)) return 'closed';
    if (/currently unavailable|service interruption|something went wrong/i.test(text)) return 'broken';
    if (start()) return 'posting';
    return 'loading';
  }
  if (stepName() && progress()) { if (kindOf(stepName()) === 'review') review = jobOf(location.href)?.key || '*'; return 'step'; }
  return 'loading';
}
// the link that opens the form: "Apply Manually" when the three ways are shown, otherwise the posting's own "Apply"
function start() {
  const links = $$('a,button').filter(seen), named = (id, words) => links.find((el) => el.matches(auto(id))) || links.find((el) => words.test(textOf(el)));
  return named('applyManually', /^apply manually$/i) || (/start your application/i.test(document.body.innerText) ? null : named('adventureButton', /^apply( now)?$/i)) || null;
}

// ---- reading the step ----
const LISTS = [['work', /^work ?experience|^workexperience|^(work|employment) history|^professional experience/i], ['school', /^education/i], ['lang', /^languages?/i], ['web', /^(web ?sites?|web ?address)/i], ['cert', /^certification/i]];
const listOf = (name) => LISTS.find(([, pattern]) => pattern.test(name || ''))?.[0] || '';
const cleanLabel = (value) => tidy(value).replace(/\s*(\*|\u2731|\(required\))$/i, '').trim();
function controlKind(box) {
  const has = (selector) => $(selector, box);
  if (has('input[type="password"]')) return '';
  if (has('input[type="file"]')) return 'file';
  if (has(PART)) { const parts = $$(PART, box).map((el) => partOf(el)); return parts.includes('Day') ? 'date' : parts.includes('Month') ? 'month' : 'year'; }
  if (has(LIST_BUTTON)) return 'list';
  if (has(SEARCH)) return 'prompt';
  if (has('input[type="radio"]')) return 'radio';
  const ticks = $$('input[type="checkbox"]', box).length;
  if (ticks) return ticks > 1 || has('fieldset') || box.matches('fieldset') ? 'boxes' : 'box';
  if (has('textarea')) return 'long';
  return has('input[type="text"],input[type="email"],input[type="tel"],input[type="url"],input[type="number"],input:not([type])') ? 'text' : '';
}
const partOf = (el) => (el.getAttribute('data-automation-id') || '').match(/^dateSection(Month|Day|Year)/)?.[1] || (el.getAttribute('aria-label') || '').match(/^(Month|Day|Year)/)?.[1] || '';
const CONTROL = `input:not([type="hidden"]):not([type="submit"]):not([type="button"]),textarea,${LIST_BUTTON}`;
function boxes(form) {
  const marked = $$('[data-automation-id^="formField-"]', form).filter((el) => !$('[data-automation-id^="formField-"]', el));
  const out = new Set(marked);
  for (const el of $$(CONTROL, form)) {
    if (el.closest('[data-automation-id^="formField-"]') || (el.type !== 'file' && !seen(el))) continue;
    let box = el.closest('fieldset') || el.parentElement;
    while (box && box !== form && !$('label,legend', box)) box = box.parentElement;   // no marks on this page: the smallest part that holds a control and its label
    if (box && box !== form) out.add(box);
  }
  return [...out].filter(seen).sort((a, b) => a.compareDocumentPosition(b) & 4 ? -1 : 1);
}
function labelOf(box) {
  const inOption = (el) => { const to = el.htmlFor && document.getElementById(el.htmlFor); return to && /^(radio|checkbox)$/.test(to.type) && $$(`input[type="${to.type}"]`, box).length > 1; };
  const own = $('legend', box) || $$('label', box).find((el) => !inOption(el));
  if (own) return own;
  const control = $(CONTROL, box), by = control?.getAttribute('aria-labelledby');
  return by ? document.getElementById(by.split(/\s+/)[0]) : null;
}
function groupsOf(box) {   // the headings of the parts around a field, nearest first
  const out = [];
  for (let el = box.parentElement?.closest('[role="group"][aria-labelledby]'); el; el = el.parentElement?.closest('[role="group"][aria-labelledby]')) out.push({ el, title: tidy(document.getElementById(el.getAttribute('aria-labelledby'))?.textContent || el.getAttribute('aria-labelledby').replace(/-section$|-panel$/, '').replace(/-/g, ' ')) });
  return out;
}
function collect(form = formOf()) {
  if (!form) return [];
  const out = [], order = {}, ids = new Map(), complaints = $$(auto('errorHeading', 'errorBanner')).filter(seen).map(textOf).join(' ');
  for (const box of boxes(form)) {
    const kind = controlKind(box);
    if (!kind) continue;
    const name = labelOf(box), raw = tidy(name?.textContent || $(CONTROL, box)?.getAttribute('aria-label')), groups = groupsOf(box);
    const code = box.dataset.fkitId || $$('[id*="--"]', box).map((el) => el.id).find((id) => /^[A-Za-z]+(-\d+)?--[A-Za-z]/.test(id))?.replace(/-dateSection.*$/, '') || '';
    const marked = (box.getAttribute('data-automation-id') || '').replace(/^formField-/, '');
    const numbered = code.match(/^([A-Za-z]+)-(\d+)--/), titled = groups.find((each) => /\s\d+$/.test(each.title) && listOf(each.title));
    const list = numbered ? listOf(numbered[1]) || 'other' : titled ? listOf(titled.title) : '';
    const entry = numbered ? numbered[2] : titled ? titled.title.match(/\d+$/)[0] : '';
    if (list) { order[list] ||= []; if (!order[list].includes(entry)) order[list].push(entry); }
    const section = groups[0]?.title || '', label = cleanLabel(raw);
    let id = code || [section, entry, marked, label].join('/');
    ids.set(id, (ids.get(id) || 0) + 1);
    if (ids.get(id) > 1) id += '#' + ids.get(id);
    const notice = kind === 'box' ? tidy($(auto('instructionalText'), groups[0]?.el || box)?.textContent) : '';
    out.push({ id, box, kind, code, marked, list, entry, index: list ? order[list].indexOf(entry) : 0, section, groups: groups.map((each) => each.title), label, notice, ask: tidy(notice + ' ' + label),
      required: /(\*|\u2731|\(required\))$/i.test(raw) || !!$('[title="required" i]', name || box) || !!$('[aria-required="true"],[required]', box) || box.getAttribute('aria-required') === 'true' ||
        (label && !!$(auto('inputAlert') + ',[aria-invalid="true"]', box) && /required|must have/i.test(complaints || textOf($(auto('inputAlert'), box)))) });   // no mark, but the page asked for it after a save
  }
  return out;
}
const find = (id) => collect().find((field) => field.id === id);
const optionLabel = (input) => tidy((document.querySelector(`label[for="${CSS.escape(input.id)}"]`) || input.closest('label') || input.parentElement)?.textContent);
const pills = (field) => $$(PILL, field.box).filter((el, i, all) => !all.some((other) => other !== el && other.contains(el))).map((el) => ({ el, name: tidy($(auto('promptOption'), el)?.textContent || el.getAttribute('title') || el.textContent.replace(/\u00d7$/, '')) }));
// what the field holds now, as the page itself shows it. Text, a list of texts, a tick, or the parts of a date
function read(field) {
  const { box, kind } = field;
  switch (kind) {
    case 'text': case 'long': return $('textarea,input:not([type="hidden"])', box).value.trim();
    case 'list': { const button = $(LIST_BUTTON, box), text = tidy(button.textContent); return /^select one$/i.test(text) ? '' : text; }
    case 'prompt': return pills(field).map((each) => each.name);
    case 'radio': { const on = $$('input[type="radio"]', box).find((el) => el.checked); return on ? optionLabel(on) : ''; }
    case 'boxes': return $$('input[type="checkbox"]', box).filter((el) => el.checked).map(optionLabel);
    case 'box': return $('input[type="checkbox"]', box).checked;
    case 'file': { const names = $$(auto('file-upload-item-name'), box).map((el) => tidy(el.textContent)); return names.length || !$('input[type="file"]', box) ? names : [...$('input[type="file"]', box).files].map((file) => file.name); }
    default: {   // a part counts when the box and what the page shows over it agree
      const out = {};
      for (const el of $$(PART, box)) {
        const part = partOf(el), over = $(auto(`dateSection${part}-display`), box), now = +el.value || 0, shown = over ? +tidy(over.textContent) || 0 : el.hasAttribute('aria-valuenow') ? +el.getAttribute('aria-valuenow') : now;
        out[part] = now && now === shown ? now : 0;
        if (now !== shown) out.unsure = true;
      }
      return out;
    }
  }
}
const isEmpty = (value) => value === '' || value === false || value === undefined || (Array.isArray(value) ? !value.length : typeof value === 'object' && !['Month', 'Day', 'Year'].some((part) => value[part]));
const complete = (field, value) => typeof value === 'object' && !Array.isArray(value) ? { month: ['Month', 'Year'], date: ['Month', 'Day', 'Year'], year: ['Year'] }[field.kind].every((part) => value[part]) : !isEmpty(value);
const say = (value) => Array.isArray(value) ? value.join(', ') : value === true ? 'Yes' : value === false ? '' : typeof value === 'object' ? [value.Month, value.Day, value.Year].filter(Boolean).join('/') : value;

// ---- what a field asks for ----
const IDS = { 'address--addressLine1': 'street', 'address--postalCode': 'zip', 'name--legalName--firstName': 'first', 'name--legalName--lastName': 'last', 'emailAddress--emailAddress': 'email', 'country--country': 'country', 'address--city': 'city', 'address--countryCity': 'city', 'address--countryRegion': 'state', 'phoneNumber--phoneNumber': 'phone', 'phoneNumber--countryPhoneCode': 'code',
  'skills--skills': 'skills', 'socialNetworkAccounts--linkedInAccount': 'linkedin', 'socialNetworkAccounts--linkedin': 'linkedin' };
const MARKS = { legalNameSection_firstName: 'first', legalNameSection_lastName: 'last', addressSection_city: 'city', addressSection_countryRegion: 'state', 'phone-number': 'phone', 'country-phone-code': 'code', skills: 'skills' };
const LABELS = [['first', /^(legal )?(first|given) name(\(s\))?$|^forename$/], ['last', /^(legal )?(last|family) name(\(s\))?$|^surname$/], ['email', /^e-?mail( address)?$/], ['country', /^country( ?\/ ?(region|territory))?$/], ['city', /^city$|^city or town$/], ['state', /^state( ?\/ ?(province|region|territory))?$|^state or province$/],
  ['phone', /^(mobile |cell )?phone number$/], ['code', /^country phone code$/], ['linkedin', /^linked ?in( profile)?( url| account)?$/], ['skills', /^(type to add )?skills$/]];
const PARTS = { work: { jobTitle: 'title', companyName: 'company', company: 'company', location: 'place', currentlyWorkHere: 'current', startDate: 'from', endDate: 'to', roleDescription: 'notes' },
  school: { school: 'school', schoolName: 'school', schoolItem: 'school', degree: 'degree', fieldOfStudy: 'field', 'field-of-study': 'field', firstYearAttended: 'from', lastYearAttended: 'to', startDate: 'from', endDate: 'to' }, lang: { language: 'name', native: 'fluent' }, web: { url: 'url' } };
const PART_LABELS = { work: [['title', /^(job|position) title$/], ['company', /^(company|employer)( name)?$/], ['place', /^location$/], ['current', /^i currently work here$/], ['from', /^(from|start date)$/], ['to', /^(to|end date)$/], ['notes', /^(role |job )?description$/]],
  school: [['school', /^school( or university| name)?$/], ['degree', /^degree$/], ['field', /^field of study$/], ['from', /^from$/], ['to', /^to( \(actual or expected\))?$/]], lang: [['name', /^language$/], ['fluent', /^i am fluent in this language$/]], web: [['url', /^url$/]] };
const OTHERS = /preferred|former|maiden|middle|local|previous|emergency|reference|referr|supervisor|manager|spouse|parent|guardian|relative|next of kin/i;
function meaning(field) {
  const label = canon(field.label), name = field.code.split('--').pop();
  if (field.list) {
    const byCode = PARTS[field.list]?.[name] || PARTS[field.list]?.[field.marked], byLabel = PART_LABELS[field.list]?.find(([, pattern]) => pattern.test(label))?.[0];
    if (byCode && byLabel && byCode !== byLabel) return '';   // the code and the words disagree: not sure, so not ours
    return byCode && OTHERS.test(label) ? '' : byCode || byLabel || '';
  }
  if (OTHERS.test(label) || OTHERS.test(field.section)) return '';
  const byCode = IDS[field.code] || MARKS[field.marked], byLabel = LABELS.find(([, pattern]) => pattern.test(label))?.[0];
  if (byCode && byLabel && byCode !== byLabel) return '';
  if (!byCode && /^(name|address|phoneNumber|previousWorker|emailAddress|personalInfo\w*|selfIdentified\w*)--/.test(field.code)) return '';   // Workday's own field of another kind, whatever its label says
  return byCode || byLabel || '';
}

const exact = (value) => value ? { text: String(value), ok: (now) => tidy(now) === tidy(value) } : null;
const oneOf = (...values) => { const all = values.filter(Boolean).map(canon); return all.length ? { text: String(values.find(Boolean)), ok: (now) => all.includes(canon(now)) } : null; };
const when = (point, parts) => point && parts.every((part) => point[part.toLowerCase()]) ? { parts: Object.fromEntries(parts.map((part) => [part, point[part.toLowerCase()]])), ok: (now) => parts.every((part) => now[part] === point[part.toLowerCase()]) && !now.unsure } : null;
const tick = (on) => ({ on, ok: (now) => now === on });
const link = (value) => value ? { text: value, ok: (now) => now.replace(/\/$/, '') === value.replace(/\/$/, '') } : null;
const DEGREE = { highschool: /^high school( diploma)?( or (ged|equivalent))?$/, associate: /^associate'?s?( degree)?$/, bachelor: /^bachelor'?s?( degree)?$/, master: /^master'?s?( degree)?$/, mba: /^(mba|m\.b\.a|master of business administration)( \(m\.?b\.?a\.?\))?$/, md: /^(md|m\.d|doctor of medicine)$/, jd: /^(jd|j\.d|juris doctor)$/, phd: /^(phd|ph\.d|doctorate( degree)?|doctor of philosophy)$/ };
const SHORT = [['BA', /^(b\.a\.|ba\b|bachelor of arts)/i], ['BS', /^(b\.s\.|bs\b|bachelor of science)/i], ['MA', /^(m\.a\.|ma\b|master of arts)/i], ['MS', /^(m\.s\.|ms\b|master of science)/i]];
function degree(school) {
  if (!school?.kind || school.open || school.unsure) return null;   // not finished: what to choose is the person's call
  const short = SHORT.find(([, pattern]) => pattern.test(school.raw || ''))?.[0];
  return { text: '', ok: (now) => DEGREE[school.kind].test(canon(now)) || (!!short && canon(now) === canon(short)) };
}
// the person's own saved answer, only to this very question: the same words, with the notice above a tick as part of the question
function savedFor(field, ctx) {
  if (field.list || !field.label || /reference|emergency/i.test(field.section)) return null;
  if (/^selfIdentified\w*--(name|employeeId|dateSignedOn)/.test(field.code) || (kindOf(ctx.step) === 'private' && /^(name|date|today's date|signature|employee id.*)$/.test(canon(field.label)))) return null;   // a signature
  if (field.kind === 'box' && !field.notice) return null;   // a lone tick with nothing that says what it means
  const all = ctx.tools.match.saved(field.ask, true);   // the one matcher. The notice above a box is part of its question here
  if (!all) return null;
  const answer = all.length > 1 ? all : all[0];
  if (Array.isArray(answer)) return field.kind === 'boxes' && answer.length ? { all: answer, ok: (now) => now.length === answer.length && answer.every((each) => now.some((other) => canon(other) === canon(each))) } : null;
  if (typeof answer !== 'string' || !tidy(answer)) return null;
  if (field.kind === 'box') return canon(answer) === 'yes' ? tick(true) : null;
  if (field.kind === 'date') { const [, year, month, day] = answer.match(/^(\d{4})-(\d\d)-(\d\d)$/) || []; return year ? when({ year: +year, month: +month, day: +day }, ['Month', 'Day', 'Year']) : null; }
  if (field.kind === 'boxes') return { all: [answer], ok: (now) => now.length === 1 && canon(now[0]) === canon(answer) };
  return /^(text|long)$/.test(field.kind) ? exact(answer) : /^(list|prompt|radio)$/.test(field.kind) ? { ...oneOf(answer), deep: true } : null;
}
// ---- only for the server runner (applyFill.told), where nobody sits in front of the page ----
const onServer = () => !!globalThis.applyFill?.told;
// The voluntary questions: gender, race, veteran, disability and the like. What the person chose in our settings goes in.
// Chose nothing: the page's own "I do not wish to answer". Chose "ask me", or something this page has no choice for: left for them, never declined over their head
const DECLINES = /\b(do(n't| not)|not) (wish|want|care|choose) to\b|\b(prefer|choose|wish) not to\b|^(i )?decline\b|\bnot (to )?(disclose|answer|specified|declared)\b/i;
const TOPICS = [['pronouns', /\bpronouns?\b/i], ['trans', /\btransgender\b/i], ['orientation', /\bsexual orientation\b/i], ['disability', /\bdisabilit(y|ies)\b/i], ['veteran', /\bveterans?\b|\bmilitary\b/i], ['hispanic', /^(?!.*\brac(e|ial)\b).*\b(hispanic|latin[oax])\b/i], ['race', /\brac(e|es|ial)\b|\bethnic(ity|ities)?\b/i], ['gender', /\bgender\b|\bsex\b/i]];
const PLAIN = { disability: 'Do you have a disability?' };   // the federal form asks "Please check one of the boxes below", and only its choices say what it is about
const topicOf = (field, options) => TOPICS.find(([, pattern]) => pattern.test(field.label))?.[0] || (options.filter((each) => /\bdisabilit/i.test(each)).length > 1 ? 'disability' : '');
function voluntary(field, ctx, options) {
  const topic = topicOf(field, options);
  if (!topic || !options.length || !/^(list|prompt|radio|boxes)$/.test(field.kind)) return null;
  const chose = ctx.facts[topic] || (topic === 'hispanic' && ctx.facts.race === 'decline' ? 'decline' : '');
  const pick = (hits) => hits.length !== 1 ? null : field.kind === 'boxes' ? { all: hits, ok: (now) => now.length === 1 && canon(now[0]) === canon(hits[0]) } : { ...oneOf(hits[0]), deep: true };   // two that fit are no answer
  if (!chose || chose === 'decline') return pick(options.filter((each) => DECLINES.test(tidy(each).replace(/\u2019/g, "'"))));
  if (chose === 'ask') return null;
  const ask = TOPICS.find(([name]) => name === topic)[1].test(field.label) ? field.label : PLAIN[topic];
  const said = globalThis.applyQuestions?.answer({ ask, options, many: field.kind === 'boxes', kind: 'select' }, ctx.facts, { company: ctx.tools.match.company });
  if (said?.do !== 'fill' || said.topic !== topic || !said.pick?.length) return null;
  const mine = said.pick.map((i) => options[i]);
  return mine.length === 1 ? pick(mine) : field.kind === 'boxes' ? { all: mine, ok: (now) => now.length === mine.length && mine.every((each) => now.some((one) => canon(one) === canon(each))) } : null;
}
// what a list offers, read once per question: a saved answer goes in only when exactly one of the page's own choices says it
const offered = new Map();   // step|question -> its choices. Kept: gone over a second time, a list that holds our own answer is not opened again, and it is still known as ours
async function readChoices(ctx) {
  const step = kindOf(ctx.step);
  if (!onServer() || !/^(info|questions|private)$/.test(step)) return;
  for (const { id } of collect()) {
    const field = find(id);
    if (!field || ctx.options.has(id) || isTheirs(field) || !/^(list|prompt|radio|boxes)$/.test(field.kind) || /^(list|prompt)$/.test(field.kind) && !isEmpty(read(field)) || step === 'info' && (meaning(field) || !field.required) || stop()) continue;
    const now = /^(radio|boxes)$/.test(field.kind) ? $$('input', field.box).map(optionLabel) : (await choices({ workday: id }, ctx.tools)) || [];
    ctx.options.set(id, now);
    if (now.length) offered.set(ctx.step + '|' + id, now);
  }
}
// one question by the engine's own list of questions, then by what they answered once in our settings
function byRules(field, ctx, options) {
  const { me } = ctx;
  const as = { text: 'text', long: 'long', list: 'select', prompt: 'pick', ...(onServer() ? { radio: 'select' } : {}) }[field.kind];
  if (!as) return null;
  const item = { el: field.box, kind: as, ask: field.label, section: '', name: '', ...(options.length ? { options } : {}) }, what = ctx.tools.decide(item);   // the engine's own short list of questions, and its list of what is never ours
  let want = what.key && !/File$/.test(what.key) ? ctx.tools.valueOf(what.key, 0, me, item) : null;
  if (!want && !field.notice) want = ctx.tools.match({ ...item, never: what.never });   // what they answered once in our settings
  if (!want || want.resolve) return null;   // a rule needs all choices, and this page shows them only when a list is open
  return as === 'text' || as === 'long' ? (what.key === 'phone' ? phone(me, '1') : /linkedin|github|website/.test(what.key) ? link(want.text) : exact(want.text)) : { text: want.text || '', best: (now) => want.test(tidy(now)), ok: (now) => want.test(tidy(now)) || !!want.also?.(tidy(now)) };
}
function wanted(field, ctx) {
  const { me } = ctx, step = kindOf(ctx.step), key = meaning(field);
  if (field.kind === 'file') return null;   // files(): last, and by their own rule
  if (field.list) {
    if (step !== 'experience') return null;
    const mine = ctx.map[field.list]?.get(field.entry);
    if (!mine) return null;
    if (field.list === 'work') switch (key) {
      case 'title': return exact(mine.title); case 'company': return exact(mine.company); case 'place': return exact(mine.place);
      case 'current': return mine.current ? tick(true) : mine.end ? tick(false) : null;
      case 'from': return when(mine.start, field.kind === 'year' ? ['Year'] : ['Month', 'Year']);
      case 'to': return mine.current ? null : when(mine.end, field.kind === 'year' ? ['Year'] : ['Month', 'Year']);
      case 'notes': return exact(mine.notes);
    }
    if (field.list === 'school') switch (key) {
      case 'school': return field.kind === 'text' ? exact(mine.school) : oneOf(mine.school);
      case 'degree': return field.kind === 'list' ? degree(mine) : null;
      case 'field': return field.kind === 'text' ? exact(mine.field) : oneOf(mine.field);
      case 'from': return field.kind === 'year' ? when(mine.start, ['Year']) : null;
      case 'to': return field.kind === 'year' && (!mine.open || /expected/i.test(field.label)) ? when(mine.end, ['Year']) : null;
    }
    if (field.list === 'lang') return key === 'name' ? oneOf(mine.name) : key === 'fluent' ? (typeof mine.fluent === 'boolean' ? tick(mine.fluent) : null) : field.kind === 'list' ? oneOf(mine.levels?.[field.label]) : null;
    return field.list === 'web' && key === 'url' ? link(mine.url) : null;
  }
  const saved = savedFor(field, ctx);
  const options = ctx.options.get(field.id) || offered.get(ctx.step + '|' + field.id) || [];
  if (step === 'private') return saved || (onServer() ? voluntary(field, ctx, options) : null);
  if (step === 'questions') {
    if (saved) return saved;
    return byRules(field, ctx, options);
  }
  if (step !== 'info' && step !== 'experience') return null;
  switch (key) {
    case 'first': return exact(me.first); case 'last': return exact(me.last); case 'email': return exact(me.email);
    case 'country': return me.country === 'US' ? { text: 'United States of America', ok: (now) => /^(united states( of america)?|usa?)$/.test(canon(now)) } : null;
    case 'city': return field.kind === 'text' ? exact(me.city) : oneOf(me.city);
    case 'street': return saved || (field.kind === 'text' ? exact(me.street) : null);
    case 'zip': return saved || (field.kind === 'text' && /^\d{5}(-\d{4})?$/.test(me.zip || '') ? exact(me.zip) : null);
    case 'state': return me.country === 'US' && me.state ? oneOf(me.stateName, me.state) : null;
    case 'code': return me.country === 'US' && isUs(me.phone) ? { text: 'United States of America', deep: true, ok: (now) => /^united states( of america)? \(\+1\)$/.test(canon(now)) } : null;
    case 'phone': { const code = collect().find((each) => meaning(each) === 'code'); return phone(me, code ? say(read(code)).match(/\(\+(\d+)\)/)?.[1] : ''); }
    case 'linkedin': return link(me.linkedin);
    case 'skills': return me.skills?.length ? { items: me.skills } : null;
  }
  return saved || (onServer() && step === 'info' && !key && !OTHERS.test(field.section) ? byRules(field, ctx, options) : null);
}
const isUs = (number) => /^1?\d{10}$/.test(digits(number)) && !/^\+(?!1)/.test(tidy(number));
// the number as the person writes it, without the country's code when the page has its own box for that
function phone(me, code) {
  if (!me.phone || !isUs(me.phone) || (code !== '' && code !== '1')) return null;
  const bare = digits(me.phone).slice(-10);
  return { text: code ? bare : me.phone, ok: (now) => digits(now).replace(/^1(?=\d{10}$)/, '') === bare };
}

// ---- filling one field. Each returns nothing: the value is read back by the caller ----
let ours = false;   // while we press a tick ourselves: the browser calls its own change event "trusted" then too
const pressTick = (el, tools) => { ours = true; try { tools.press(el); } finally { ours = false; } };
let theirs = new Set(), listening = false;   // what the person changed is never touched. Kept by name, as elements come and go
function listen() {
  if (listening) return;
  listening = true;
  const mark = (event) => {
    if (!event.isTrusted || ours) return;
    const field = collect().find((each) => each.box.contains(event.target));
    if (field && (event.type !== 'click' || !/^(text|long)$/.test(field.kind))) theirs.add(stepName() + '|' + field.id);
  };
  for (const type of ['input', 'change', 'click']) document.addEventListener(type, mark, true);
  document.addEventListener('click', (event) => { if (footer()?.contains(event.target)) last.pressed = Date.now(); }, true);
}
const isTheirs = (field) => theirs.has(stepName() + '|' + field.id);

function quiet(tools, still = 260, most = 6000) {   // the page stopped changing
  return new Promise((done) => {
    let timer, end;
    const over = () => { clearTimeout(timer); clearTimeout(end); watch.disconnect(); done(); };
    const watch = new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(over, still); });
    watch.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['value', 'aria-expanded', 'aria-busy', 'disabled'] });
    timer = setTimeout(over, still); end = setTimeout(over, most);
  });
}
async function settled(tools) {   // steps arrive part by part: the same fields three times in a row
  let last = '', same = 0;
  await tools.until(() => {
    const now = !formOf() || $$('[aria-busy="true"],' + auto('loading', 'wd-loading')).some(seen) ? '' : collect().map((field) => field.id).join('|') + $$('button', formOf()).length;
    same = now && now === last ? same + 1 : 0; last = now;
    return same >= 3;
  }, 20000, 300);
}
const popup = (field) => {
  const own = $(auto('multiSelectContainer'), field.box)?.id;
  const all = formOf() ? boxes(formOf()) : [];   // chosen items stand in a listbox too, inside their field: that is no open list
  const areas = $$((own ? `[data-associated-widget="${CSS.escape(own)}"],` : '') + auto('activeListContainer') + ',[role="listbox"]').filter((el) => seen(el) && (field.kind === 'list' && field.box.contains(el) || !field.box.contains(el) && !all.some((box) => box.contains(el))));
  const tops = areas.filter((el) => !areas.some((other) => other !== el && other.contains(el)));
  return tops.find((el) => own && el.dataset.associatedWidget === own) || (tops.length === 1 ? tops[0] : null);
};
const rowsOf = (area) => $$('[role="option"]', area).filter((el) => el.getAttribute('aria-disabled') !== 'true').map((el) => ({ el, name: tidy($(auto('promptOption'), el)?.textContent || el.textContent), inside: !!$('[data-uxi-multiselectlistitem-hassidecharm="true"]', el) })).filter((row) => row.name && !/^select one$/i.test(row.name));
async function stable(tools, reader, most) {   // a list that filled up and stopped growing
  let last = null, out = null;
  await tools.until(() => { const now = reader(); const text = now && now.map((row) => row.name).join('|'); if (text && text === last) { out = now; return true; } last = text; return false; }, most, 120);
  return out;
}
const only = (rows, ok) => { const hits = rows.filter((row) => ok(row.name)); return hits.length === 1 ? hits[0] : null; };   // two rows that both fit are no answer

async function pickList(id, want, tools) {
  for (let i = 0; i < 3; i++) {   // the first press after typing can go unheard
    const field = find(id), button = field && $(LIST_BUTTON, field.box);
    if (!button || button.disabled) return;
    const area = () => { const now = $(LIST_BUTTON, find(id)?.box || document), named = now?.getAttribute('aria-controls') && document.getElementById(now.getAttribute('aria-controls')); return named && seen(named) ? named : popup(field); };
    if (button.getAttribute('aria-expanded') !== 'true' && !tools.touch(button, 'list')) return;
    const rows = await stable(tools, () => { const now = area(); return now ? rowsOf(now) : null; }, i ? 5000 : 2500);
    if (!rows) continue;
    const hit = (want.best && only(rows, want.best)) || only(rows, want.ok);
    if (hit) { tools.press(hit.el); await tools.until(() => { const now = find(id); return now && want.ok(read(now)); }, 1500); return; }
    const open = $(LIST_BUTTON, find(id)?.box || document);
    if (area() && open) tools.touch(open, 'close');
    await quiet(tools, 120, 800);
    return 'none';
  }
}
async function look(area, ok, tools) {   // long lists draw only the rows in view
  const box = [area, ...$$('*', area)].find((el) => el.scrollHeight > el.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(el).overflowY));
  const hits = new Map();
  for (let i = 0; i < 60; i++) {
    for (const row of rowsOf(area)) if (ok(row.name) && !row.inside) hits.set(row.name, box ? box.scrollTop : 0);
    if (!box || box.scrollTop + box.clientHeight >= box.scrollHeight - 2) break;
    box.scrollTop += Math.max(40, box.clientHeight - 40); await tools.wait(50);
  }
  if (hits.size !== 1) return null;
  if (box) { box.scrollTop = [...hits.values()][0]; await tools.wait(80); }
  return only(rowsOf(area).filter((row) => !row.inside), ok);
}
const dropPill = async (id, name, tools) => { const pill = pills(find(id) || { box: document.createElement('i') }).find((each) => each.name === name); if (pill) { tools.touch($(auto('DELETE_charm') + ',[role="button"][aria-label^="delete" i]', pill.el), 'remove'); await tools.until(() => { const now = find(id); return now && !pills(now).some((each) => each.name === name); }, 1200); } };
async function pickPrompt(id, want, tools, many = false) {
  const names = () => { const now = find(id); return now ? pills(now).map((each) => each.name) : []; };
  const input = () => { const now = find(id); return now && $(SEARCH, now.box); };
  const close = async () => { const box = input(); if (!box) return; if (box.value) tools.put(box, ''); tools.touch(box, 'close'); await quiet(tools, 120, 700); };
  const before = names();
  if (!many) for (const name of before) if (!want.ok(name)) await dropPill(id, name, tools);
  const kept = names();
  const picked = () => names().some(want.ok);
  const wrong = () => names().filter((name) => !kept.includes(name) && !want.ok(name));
  const open = async (word) => {   // one search. The page may choose the only hit by itself, also when it is not the right one
    await close();
    const box = input();
    if (!box) return null;
    box.focus({ preventScroll: true });
    tools.put(box, word);
    if (!tools.touch(box, 'search')) return null;
    let rows = null, last = '';
    await tools.until(() => {
      if (picked() || wrong().length) return true;
      const area = popup(find(id) || { box: document.body });
      if (!area) return false;
      if (/no (items|matches|results)/i.test(area.textContent) && !rowsOf(area).length) return true;
      const text = rowsOf(area).map((row) => row.name).join('|');
      if (text && text === last) { rows = area; return true; }
      last = text; return false;
    }, 5000, 150);
    for (const name of wrong()) await dropPill(id, name, tools);
    return rows;
  };
  const take = async (area) => { const hit = area && !picked() ? await look(area, want.ok, tools) : null; if (hit) { tools.press(hit.el); await tools.until(picked, 1500); } return picked(); };
  if (want.text) for (const word of [want.text, ...(want.text.match(/\(([^()]+)\)/) || []).slice(1)]) if (await take(await open(word)) || picked()) break;
  if (!picked() && want.deep) {   // a short list of kinds, each with its own list: "Job Board", then "LinkedIn"
    const first = await open(''), kinds = first ? rowsOf(first).filter((row) => row.inside).map((row) => row.name).slice(0, 15) : [];
    if (!await take(first)) for (const kind of kinds) {
      const area = await open(''), row = area && rowsOf(area).find((each) => each.name === kind);
      if (!row) break;
      tools.press(row.el); await quiet(tools, 200, 1500);
      if (await take(popup(find(id) || { box: document.body }))) break;
    }
  }
  await close();
  return picked() ? '' : 'none';
}
async function pickDate(id, want, tools) {
  for (const [part, value] of Object.entries(want.parts)) {
    const input = () => { const now = find(id); return now && $$(PART, now.box).find((el) => partOf(el) === part); };
    const good = () => { const now = find(id); return !!now && read(now)[part] === value; };
    if (good() || !input()) continue;
    input().focus({ preventScroll: true });
    tools.put(input(), String(value)); tools.send(input(), 'blur', 'focusout');
    if (await tools.until(good, 350)) continue;
    // some of these boxes only listen to the arrow keys: one below, then one up
    const box = input();
    if (!box) return;
    box.focus({ preventScroll: true });
    tools.write(box, String(value - 1)); tools.touch(box, 'up');
    await tools.until(good, 500);
  }
}
async function put(id, want, tools) {
  const field = find(id);
  if (!field) return;
  switch (field.kind) {
    case 'text': case 'long': {
      const el = $('textarea,input:not([type="hidden"])', field.box);
      if (el.readOnly || el.disabled || (el.maxLength > 0 && want.text.length > el.maxLength)) return 'none';
      el.focus({ preventScroll: true }); tools.put(el, want.text); tools.send(el, 'blur', 'focusout');
      await tools.wait(30); return;
    }
    case 'list': return pickList(id, want, tools);
    case 'prompt': return pickPrompt(id, want, tools);
    case 'month': case 'date': case 'year': return pickDate(id, want, tools);
    case 'radio': { const hits = $$('input[type="radio"]', field.box).filter((el) => want.ok(optionLabel(el))); if (hits.length !== 1) return 'none'; pressTick(hits[0], tools); return; }
    case 'boxes': {
      const all = $$('input[type="checkbox"]', field.box).map((el) => ({ name: optionLabel(el) }));
      if (!want.all || want.all.some((each) => all.filter((other) => canon(other.name) === canon(each)).length !== 1)) return 'none';
      for (const { name } of all) { const el = $$('input[type="checkbox"]', find(id)?.box || document.createElement('i')).find((each) => optionLabel(each) === name); if (el && el.checked !== want.all.some((each) => canon(each) === canon(name))) { pressTick(el, tools); await tools.wait(60); } }
      return;
    }
    case 'box': { const el = $('input[type="checkbox"]', field.box); if (el.checked !== want.on) pressTick(el, tools); }
  }
}

// ---- repeated parts: jobs, schools, languages, links ----
const like = (a, b) => { const [x, y] = [canon(a), canon(b)]; return !!x && !!y && (x === y || (Math.min(x.length, y.length) > 3 && (x.includes(y) || y.includes(x)))); };
const sectionFor = (list) => $$('[role="group"][aria-labelledby]', formOf() || document).find((el) => !/\s\d+$/.test(tidy(document.getElementById(el.getAttribute('aria-labelledby'))?.textContent)) && listOf(tidy(document.getElementById(el.getAttribute('aria-labelledby'))?.textContent)) === list);
const addButton = (list) => { const part = sectionFor(list); return part ? $$('button', part).filter(seen).find((el) => el.matches(auto('add-button', 'Add')) || /^add( another)?$/i.test(textOf(el))) : null; };
function entriesOf(list) {
  const out = new Map();
  for (const field of collect()) if (field.list === list) { const each = out.get(field.entry) || out.set(field.entry, { values: {}, blank: true, theirs: false }).get(field.entry); const value = read(field); each.values[meaning(field) || field.label] = value; if (!isEmpty(value)) each.blank = false; if (isTheirs(field)) each.theirs = true; }
  return out;
}
// Is this entry, written by the page, one of the person's? Two things have to agree. Otherwise it stays as it is and goes on the list to check
const SAME = {
  work: ({ values: v }, job) => { const company = like(v.company, job.company), title = like(v.title, job.title), start = !!v.from?.Year && v.from.Year === job.start?.year && (!job.start.month || v.from.Month === job.start.month); return company && title ? 3 : (company || title) && start ? 2 : (company && !v.title) || (title && !v.company) ? 1 : 0; },
  school: ({ values: v }, school) => { const name = Array.isArray(v.school) ? v.school[0] : v.school; return canon(name) && canon(name) === canon(school.school) ? 2 : 0; },
  lang: ({ values: v }, language) => canon(v.name) && canon(v.name) === canon(language.name) ? 2 : 0,
  web: ({ values: v }, link_) => v.url && v.url.replace(/\/$/, '') === link_.url.replace(/\/$/, '') ? 2 : 0
};
const placed = {};   // which entry holds which job or school. Gone through a second time, on the same step, nothing is added again
async function entries(list, mine, ctx) {
  const map = ctx.map[list] = new Map(), before = placed[list]; placed[list] = map;
  if (!mine.length || !sectionFor(list)) return;
  let there = entriesOf(list);
  if (before) for (const [entry, was] of before) { const one = mine.find((each) => JSON.stringify(each) === JSON.stringify(was) && ![...map.values()].includes(each)); if (one && there.has(entry)) map.set(entry, one); }
  const pairs = [...there].flatMap(([entry, each]) => mine.map((one) => ({ entry, one, score: SAME[list](each, one) }))).filter((pair) => pair.score).sort((a, b) => b.score - a.score);
  for (const { entry, one } of pairs) if (!map.has(entry) && ![...map.values()].includes(one)) map.set(entry, one);
  const free = [...there].filter(([entry, each]) => each.blank && !each.theirs && !map.has(entry)).map(([entry]) => entry);
  for (const one of mine) {
    if ([...map.values()].includes(one)) continue;
    if (free.length) { map.set(free.shift(), one); continue; }
    const before = [...entriesOf(list).keys()], button = addButton(list);
    if (!button || !ctx.tools.touch(button, 'add')) { ctx.missing.push([list, one]); continue; }
    const fresh = await ctx.tools.until(() => [...entriesOf(list).keys()].find((entry) => !before.includes(entry)), 6000);
    if (!fresh) { ctx.missing.push([list, one]); continue; }
    map.set(fresh, one);
    await quiet(ctx.tools);
  }
}

// ---- files. Attached once, and only when the page shows no file of that name ----
function fileRole(field, step) {
  if (kindOf(step) === 'read') return 'resume';
  if (kindOf(step) !== 'experience') return '';
  const text = [field.section, field.label].join(' ');
  if (/^resumeAttachments--/.test(field.code) && !/cover letter/i.test(text)) return 'resume';
  if (/transcript|certificat|licen[sc]e|reference|portfolio|additional|other/i.test(text)) return '';
  const cv = /\b(resume|r\u00e9sum\u00e9|cv)\b/i.test(text), letter = /cover letter/i.test(text);
  return cv && letter ? 'both' : cv ? 'resume' : letter ? 'letter' : '';
}
async function files(ctx) {
  for (const { id } of collect().filter((field) => field.kind === 'file')) {
    const field = find(id), role = field && fileRole(field, ctx.step);
    if (!role || isTheirs(field)) continue;
    const mine = [role !== 'letter' && ctx.resume, role !== 'resume' && ctx.letter].filter(Boolean);
    for (const file of mine) {
      const now = find(id), input = now && $('input[type="file"]', now.box), accept = (input?.accept || '').toLowerCase();
      if (!input || read(now).includes(file.name) || (accept && !accept.split(',').some((part) => file.name.toLowerCase().endsWith(part.trim()) || part.trim() === file.type))) continue;
      const box = new DataTransfer();
      box.items.add(new File([Uint8Array.from(atob(file.base64), (char) => char.charCodeAt(0))], file.name, { type: file.type }));
      input.files = box.files;
      ctx.tools.send(input, 'input', 'change');
      const took = () => { const each = find(id); return each && $$(auto('file-upload-item-name'), each.box).some((el) => tidy(el.textContent) === file.name) && !$$(auto('file-upload-progress'), each.box).some(seen); };
      await ctx.tools.until(() => took() || (find(id) && $(auto('inputAlert'), find(id).box)), 20000, 150);
    }
    if (mine.length) ctx.files.set(id, { names: mine.map((file) => file.name), ok: (now) => mine.every((file) => now.includes(file.name)) });
  }
}

// ---- one step ----
let last = { step: '', plan: new Map(), pressed: 0 }, accepted = new Map();
const errorsNow = () => $$(auto('errorHeading', 'errorBanner', 'inputAlert', 'errorMessage') + ',[aria-invalid="true"]').filter(seen).map((el) => el.matches('[aria-invalid]') ? 'invalid ' + (el.getAttribute('aria-label') || el.id) : textOf(el)).filter(Boolean);
async function run(input, tools, turn = 0) {
  const { me, resume, letter, saved = {} } = input;
  listen();
  await settled(tools);
  const step = stepName(), report = { filled: [], left: [], step };
  if (kindOf(step) === 'review') { where(); return report; }
  const errors = errorsNow().join(' | ');
  if (errors) accepted.set(errors, (accepted.get(errors) || 0) + 1);   // seen, and gone through again below. The same one a third time is the person's
  const ctx = { me, resume, letter, step, tools, map: {}, missing: [], files: new Map(), options: new Map(), facts: input.facts || {} };
  const here = () => stepName() === step && !stop();
  const nowhere = new Set(), tries = new Map();
  if (kindOf(step) === 'experience') {
    const social = collect().some((field) => meaning(field) === 'linkedin');
    await entries('work', me.jobs || [], ctx); await entries('school', (me.schools || []).filter((each) => each.school), ctx); await entries('lang', saved.languages || [], ctx);
    await entries('web', [!social && me.linkedin, me.github, me.website].filter(Boolean).map((url) => ({ url })), ctx);
  }
  const first = (field) => ({ country: 0, code: 1 })[meaning(field)] ?? 2;
  const open = () => collect().map((field) => ({ field, want: isTheirs(field) || nowhere.has(field.id) || (tries.get(field.id) || 0) >= 3 ? null : wanted(field, ctx) })).filter(({ field, want }) => want && !want.items && !want.ok(read(field))).sort((a, b) => first(a.field) - first(b.field))[0];
  const all = async () => {
    for (let i = 0; i < 400 && here(); i++) {
      await readChoices(ctx);
      const next = open();
      if (!next) return;
      const { field: { id, kind }, want } = next;
      tries.set(id, (tries.get(id) || 0) + 1);
      if (await put(id, want, tools) === 'none' && tries.get(id) > 1) nowhere.add(id);   // not found twice: a redraw can cut one search short
      if (kind !== 'text' && kind !== 'long') await quiet(tools, 200, 3000);
    }
  };
  await all();
  for (const field of collect()) {   // skills: only names the page's own list has, word for word
    const want = here() && !isTheirs(field) && field.kind === 'prompt' ? wanted(field, ctx) : null;
    if (!want?.items) continue;
    for (const name of want.items.slice(0, 15)) if (!pills(find(field.id) || field).some((each) => canon(each.name) === canon(name))) await pickPrompt(field.id, oneOf(name), tools, true);
  }
  if (here()) await files(ctx);
  // a late redraw can take values away again: look twice after the page is still, and give a field up after three tries
  for (let i = 0; i < 4 && here(); i++) { await tools.wait(700); await settled(tools); if (!open()) { await tools.wait(300); if (!open()) break; } await all(); }

  const plan = new Map(), same = here();
  if (!same && !stop() && turn < 2 && formOf()) return run(input, tools, turn + 1);   // the page went on to another step under our hands
  for (const field of collect()) {
    if (!same) break;
    const value = read(field), want = field.kind === 'file' ? ctx.files.get(field.id) : wanted(field, ctx), mine = isTheirs(field);
    const el = field.box, id = field.id, shown = field.list && field.groups[0] ? `${field.groups[0]}: ${field.label}` : /^(upload a file|upload either)/i.test(field.label) ? field.section || (/^resume/i.test(field.code) ? 'Resume' : field.label) : field.label;
    const item = { workday: id, step, get el() { return find(id)?.box || el; } }, row = { label: shown, required: field.required, get el() { return item.el; }, item };
    if (want?.items) {
      const names = value.filter((name) => want.items.some((each) => canon(each) === canon(name))), others = value.filter((name) => !names.includes(name));
      if (names.length) report.filled.push({ ...row, el: item.el, key: 'skills', value: names.join(', ') });
      if (names.length) plan.set(id, { label: shown, ok: (now) => names.every((name) => now.includes(name)) });
      if (!names.length || others.length) report.left.push({ ...row, el: item.el, why: '', open: false, byPage: others.length > 0 && !mine });
      continue;
    }
    if (want?.ok(value) && !mine) { report.filled.push({ ...row, el: item.el, key: field.kind === 'file' && value.includes(input.resume?.name) ? 'resumeFile' : meaning(field) || 'saved', value: value === false ? 'No' : say(value) }); plan.set(id, { label: shown, ok: want.ok }); if (field.kind === 'file' && value.some((name) => !want.names.includes(name))) report.left.push({ ...row, el: item.el, why: '', open: false, byPage: true }); continue; }
    if (mine && complete(field, value)) continue;   // done by the person
    if (!isEmpty(value) && want && !mine && /^(text|long)$/.test(field.kind)) { tools.put($('textarea,input:not([type="hidden"])', field.box), ''); tools.send($('textarea,input:not([type="hidden"])', field.box) || field.box, 'blur', 'focusout'); }   // half a value is worse than none
    const now = find(id) ? read(find(id)) : value;
    if (/^selfIdentified\w*--disabilityForm/.test(field.code) && !isEmpty(now)) { if (globalThis.applyFill?.told) report.filled.push({ ...row, el: item.el, key: 'page', value: say(now) }); continue; }   // the form's own language
    const never = tools.decide?.({ el: field.box, kind: field.kind === 'file' ? 'file' : 'select', ask: field.ask, section: field.section, name: '' })?.never || (kindOf(step) === 'private' && field.required ? 'Your own answer' : '');
    if (field.list && want?.text && isEmpty(now)) row.label += ` (${want.text})`;   // which school this entry is for, when the page's list does not have it
    report.left.push({ ...row, el: item.el, why: isEmpty(now) || never ? never : '', open: field.kind === 'long' && !never, byPage: !isEmpty(now) && !mine });
  }
  for (const [list, one] of ctx.missing) report.left.push({ label: `Add: ${one.title || one.school || one.name || one.url}`, why: '', open: false, required: false, el: sectionFor(list) || formOf(), item: { workday: 'none', step } });
  last = { step, plan, pressed: 0 };
  return report;
}
// Before a step is left: is every value still the one we put there, is a required field open, does the page complain?
function leave() {
  const fields = collect(), changed = [], open = [];
  for (const [id, { label, ok }] of last.step === stepName() ? last.plan : []) { const field = fields.find((each) => each.id === id); if (field && !isTheirs(field) && !ok(read(field))) changed.push(label); }
  for (const field of fields) if (field.required && !complete(field, read(field))) open.push(field.label);
  const errors = errorsNow(), text = errors.join(' | '), known = accepted.get(text) || 0;
  return { ok: last.step === stepName() && !stop() && !changed.length && !open.length && (!errors.length || known === 1 || known === 2), changed, open, errors };
}
// What to do now, for the person's panel and for Autopilot. It only points; pressing is the engine's
function now() {
  const at = where();
  if (['signin', 'code', 'captcha'].includes(at)) return { at, do: 'ask' };
  if (at === 'posting' || at === 'choice') return start() ? { at, do: 'press', el: start() } : { at, do: 'ask' };
  if (at !== 'step') return { at, do: at === 'loading' ? 'wait' : 'stop' };
  const step = stepName();
  if (kindOf(step) === 'review') return { at, step, do: 'review' };
  if (footer().disabled) return { at, step, do: 'wait' };   // it is saving
  if (last.step !== step) return { at, step, do: 'fill' };
  const state = leave();
  if (last.pressed && Date.now() - last.pressed < 2500 && accepted.has(state.errors.join(' | '))) return { at, step, do: 'wait' };   // the old complaint can stand there while it saves
  if (state.errors.length && (last.pressed || !accepted.has(state.errors.join(' | ')))) return { at, step, do: 'fill', ...state };   // it did not save: go through the step again
  if (last.pressed && Date.now() - last.pressed < 6000) return { at, step, do: 'wait' };   // it is saving
  return state.ok && nextButton() ? { at, step, do: 'press', el: nextButton() } : { at, step, do: state.changed.length ? 'fill' : 'ask', ...state };
}
function nextButton() {   // Save and Continue. On Review the same button sends, so there it is never given
  const button = footer(), step = stepName();
  return button && !button.disabled && KNOWN.test(step) && !/^(review|account)$/.test(kindOf(step)) && /^(save and continue|next|continue)$/i.test(textOf(button)) ? button : null;
}
// Sending. A separate step behind SEND, which is off, and then only with a clear yes for this one job, on Review, with nothing open
function send({ allowed } = {}) {
  if (!SEND || allowed !== true || where() !== 'step' || kindOf(stepName()) !== 'review' || errorsNow().length) return null;
  const button = footer();
  return button && /^submit$/i.test(textOf(button)) ? button : null;
}
// ---- for a person who answers away from the page: each field as one question, with its choices ----
const shownLabel = (field) => field.list && field.groups[0] ? `${field.groups[0]}: ${field.label}` : /^(upload a file|upload either)/i.test(field.label) ? field.section || (/^resume/i.test(field.code) ? 'Resume' : field.label) : field.label;
const questions = () => collect().map((field) => ({ el: field.box, ask: (field.kind === 'box' && field.notice ? field.ask : shownLabel(field)) + (field.required ? ' *' : ''), name: field.code, section: field.section, required: field.required, workday: field.id, step: stepName(), covers: $$('*', field.box),
  kind: { text: 'text', long: 'long', file: 'file' }[field.kind] || 'own', type: { box: 'tick', radio: 'one', boxes: 'many', list: 'list', prompt: 'list' }[field.kind] || field.kind, many: field.kind === 'boxes',
  ...(field.kind === 'radio' ? { options: $$('input[type="radio"]', field.box).map(optionLabel) } : field.kind === 'boxes' ? { options: $$('input[type="checkbox"]', field.box).map(optionLabel) } : {}) }));
async function every(area, tools) {   // all rows of a list, also of one that draws only those in view
  const box = [area, ...$$('*', area)].find((el) => el.scrollHeight > el.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(el).overflowY)), out = new Map();
  for (let i = 0; i < 80; i++) {
    for (const { name, inside } of rowsOf(area)) out.set(name, inside);
    if (!box || box.scrollTop + box.clientHeight >= box.scrollHeight - 2) return out;
    box.scrollTop += Math.max(40, box.clientHeight - 40); await tools.wait(50);
  }
  return new Map();   // too long to show in full
}
async function choices(item, tools) {
  const field = item.workday && find(item.workday);
  if (!field || !isEmpty(read(field))) return [];
  if (field.kind === 'list') {
    const button = $(LIST_BUTTON, field.box);
    if (button.disabled || !tools.touch(button, 'list')) return [];
    const area = () => { const id = $(LIST_BUTTON, find(item.workday)?.box || document)?.getAttribute('aria-controls'), named = id && document.getElementById(id); return named && seen(named) ? named : popup(field); };
    await stable(tools, () => { const now = area(); return now ? rowsOf(now) : null; }, 2500);
    const out = area() ? [...(await every(area(), tools)).keys()] : [], open = $(LIST_BUTTON, find(item.workday)?.box || document);
    if (area() && open) tools.touch(open, 'close');
    await quiet(tools, 120, 800);
    return out.filter((name) => !/^select one$/i.test(name));
  }
  if (field.kind !== 'prompt') return [];
  const input = () => $(SEARCH, find(item.workday)?.box || document.createElement('i')), area = () => popup(find(item.workday) || field), names = [];
  const open = async () => { const box = input(); if (!box) return null; box.focus({ preventScroll: true }); tools.put(box, ''); tools.touch(box, 'search'); await stable(tools, () => { const now = area(); return now ? rowsOf(now) : null; }, 2500); return area(); };
  const shut = async () => { const box = input(); if (box) tools.touch(box, 'close'); await quiet(tools, 120, 700); };
  const first = await open(), rows = first ? await every(first, tools) : new Map(), kinds = [...rows].filter(([, inside]) => inside).map(([name]) => name);
  names.push(...[...rows].filter(([, inside]) => !inside).map(([name]) => name));
  if (kinds.length > 15) names.length = 0; else for (const kind of kinds) {   // "Job Board", then "LinkedIn"
    await shut();
    const row = (await open()) && rowsOf(area()).find((each) => each.name === kind);
    if (!row) { names.length = 0; break; }
    tools.press(row.el); await quiet(tools, 200, 1500);
    if (area()) names.push(...[...(await every(area(), tools))].filter(([, inside]) => !inside).map(([name]) => name));
  }
  await shut();
  return [...new Set(names)];
}
async function answer(item, want, tools) {   // their own answer to exactly this question
  const field = find(item.workday), ok = (now) => typeof now === 'boolean' ? now : want.all ? want.all(say(now)) : want.test(say(now)) || !!want.also?.(say(now));
  if (!field) return false;
  const parts = want.when && { Month: want.when.month, Day: want.when.day, Year: want.when.year };
  if (/^(date|month|year)$/.test(field.kind) && !parts) return false;
  await put(item.workday, field.kind === 'box' ? { on: true, ok } : parts ? { parts, ok } : { text: field.kind === 'prompt' || /^(text|long)$/.test(field.kind) ? want.text : '', deep: true, ok, all: field.kind === 'boxes' ? want.values || [want.text] : undefined }, tools);
  await quiet(tools, 200, 2000);
  const now = find(item.workday);
  return !!now && !isEmpty(read(now)) && ok(read(now));
}
// after "Save and Continue": the page stays and says what is wrong, in its own words
function refused() {
  if (!onServer() || !footer() || stop()) return '';
  const rows = $$(auto('errorBanner')).filter(seen).flatMap((box) => [...box.children].filter((el) => !el.matches(auto('errorHeading'))).map(textOf)), said = rows.length ? rows : $$(auto('inputAlert', 'errorMessage')).filter(seen).map(textOf);
  return said.filter(Boolean).join(' ').slice(0, 300) || (errorsNow().length ? 'The page marks an answer as wrong.' : '');
}
const formOf = () => { if (stop() || !footer()) return null; const page = $(auto('applyFlowPage')); return page && seen(page) ? page : progress() ? footer().closest('main') || progress().parentElement : null; };

(globalThis.applySites ||= {}).workday = {
  id: 'workday', name: 'Workday', autopilot: false,
  origins: ['https://*.myworkdayjobs.com/*', 'https://*.myworkdaysite.com/*'],
  host: /(^|\.)(myworkdayjobs|myworkdaysite)\.com$/,
  open: (url) => jobOf(url.href)?.form || '',
  key: (url) => jobOf(url.href)?.key || '',
  form: () => { listen(); return where() === 'step' && stepName() ? formOf() : null; },
  step: () => stepName(),
  submit: () => send(),   // null while SEND is off
  next: nextButton,
  done: () => globalThis.applyFill?.told && kindOf(stepName()) === 'review' ? !stop() && !errorsNow().length : leave().ok,
  // The server runner fills in and checks every step and ends on Review: it never sends here. A sign-in, a code or a check ends it at once.
  // No account is made, nothing is typed there, and no page is held open for a password
  endsHere: () => kindOf(stepName()) === 'review' && !stop() && !!footer(),
  stops: { signin: 'This company wants you to sign in or make an account first. We do not do that for you, so we stopped here. Nothing was sent. Please finish this one yourself.',
    code: 'This company asks for a code before the form. We stopped here. Nothing was sent. Please finish this one yourself.', captcha: 'This company asks if you are a person. We stopped here. Nothing was sent. Please finish this one yourself.' },
  refused,
  received, stop, start, where, now, leave, send, run,
  isSend: (el) => kindOf(stepName()) === 'review' && !!footer()?.contains(el),
  extra: () => globalThis.applyFill?.told ? questions() : [],
  isDay: (item) => item.type === 'date',
  // a promise with its words above it, in a part of its own ("Terms and Conditions"): that part, when it holds no other question
  edge: (item) => { const field = item.workday && find(item.workday), part = field?.notice && groupsOf(field.box)[0]?.el; return part && boxes(formOf() || part).filter((box) => part.contains(box)).length === 1 ? part : null; },
  choices,
  options: 'input[type="radio"],input[type="checkbox"]',
  question: (el) => { const box = el.closest('[data-automation-id^="formField-"]'); return box ? (/^upload a file/i.test(tidy(labelOf(box)?.textContent)) ? groupsOf(box)[0]?.title : labelOf(box)?.textContent) || '' : ''; },
  value: (item) => { if (!item.workday) return undefined; if (item.workday === 'none' || item.step !== stepName()) return ''; const field = find(item.workday); return field ? say(read(field)) : ''; },
  // Only used while the engine has no site.run (see REPORT.md): plain text boxes, and in a repeated part the first entry only
  fill: (item, want, key, tools) => {
    if (item.workday) return answer(item, want, tools);
    const field = collect().find((each) => each.box.contains(item.el));
    if (!field) return undefined;
    const step = kindOf(stepName()), means = meaning(field);
    if (field.kind !== 'text' || field.index > 0 || !/^(info|experience)$/.test(step) || !means || (field.list && !['title', 'company', 'school', 'field'].includes(means))) return false;
    if (means === 'phone') return false;
    return undefined;
  }
};
if (globalThis.document) listen();   // from the first moment: what the person types while the page still loads is theirs too
}
