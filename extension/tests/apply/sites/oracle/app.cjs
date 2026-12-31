// Oracle's own page, run at home. Its public client (the code every visitor's browser gets from static.oracle.com) runs in our test browser under an invented
// address, and every question it asks is answered here with invented replies. No company is reached, nothing is typed on a real page, and nothing leaves the
// browser. The client is Oracle's: it is downloaded for the test and never kept in this repository.
//   ORACLE_APP=folder   where main-minimal.js and the rest are kept. First: node app.cjs folder
const fs = require('fs'), path = require('path');
const VERSION = '2610.20.263210604', CDN = 'https://static.oracle.com/cdn/fa/oj-hcm-ce/' + VERSION, JET = 'https://static.oracle.com/cdn/jet/20.0.0/default/css/redwood/oj-redwood-min.css';
const PUBLIC = 'https://eeho.fa.us2.oraclecloud.com/hcmRestApi/CandidateExperience';   // Oracle's own careers site: words and settings every visitor gets
const FILES = { 'main-minimal.js': CDN + '/js/main-minimal.js', 'main-minimal.css': CDN + '/css/main-minimal.css', 'oj-redwood-min.css': JET, 'settings.json': PUBLIC + '/en/siteSettings/CX_45001', 'global.json': PUBLIC + '/globalSettings', 'words-en.json': PUBLIC + '/translations?language=en', 'words-es.json': PUBLIC + '/translations?language=es' };
const DIR = process.env.ORACLE_APP || '';
const lists = JSON.parse(fs.readFileSync(path.join(__dirname, 'lists.json')));
const upper = (name) => name[0].toUpperCase() + name.slice(1);
const file = {};
const read = (name) => file[name] ||= fs.readFileSync(path.join(DIR, name));
const ready = () => !!DIR && Object.keys(FILES).every((name) => fs.existsSync(path.join(DIR, name)));

const TYPES = { radio: 'SingleChoiceRadio', pills: 'SingleChoiceList', select: 'SingleChoiceList', checks: 'MultipleChoiceCheck', multipills: 'MultipleChoiceList', textarea: 'TextArea', text: 'TextBox', date: 'DatePicker' };
const question = (field) => ({ attributeName: field.name, prompt: field.label, uidisplayType: TYPES[field.kind], requiredFlag: !!field.required, readonlyFlag: false, answers: (field.options || []).map((meaning, i) => ({ lookupCode: field.name + '-' + i, meaning })), questionnaireId: 9, qstnrVersionNumber: 1, conditionQuestionId: field.after?.[0], conditionAnswerId: field.after && field.after[0] + '-' + field.after[1], conditionDisplay: field.after ? 'Y' : 'N' });
const LEVEL = { postalCode: 'GeoElement5', city: 'GeoElement4', region1: 'GeoElement3', region2: 'GeoElement2', country: 'GeoElement1' };

// what: { token, draft, slowMs, failUpload, applied, codes, unverified, closed, visitor }
async function serve(page, flow, link, what = {}) {
  const url = new URL(link), HOST = url.origin, log = { drafts: [], files: [], sent: 0, posts: [], saved: [], asked: [], errors: [] };
  const settings = JSON.parse(read('settings.json'));
  Object.assign(settings.app, { apiBaseUrl: HOST, uiBaseUrl: '/hcmUI', faHostUrl: '', siteName: 'Harbor Co', siteNumber: 'CX_1', siteCode: 'CX_1', siteURLName: flow.site, cdnUrl: CDN, customHeaders: [], customWidgets: [], customIcons: [], images: {}, footerMode: 0, headerMode: 0,
    siteLang: flow.lang || 'en', languages: [{ code: 'en', label: 'English', direction: 'ltr', fusionCode: 'US' }, { code: 'es', label: 'Español', direction: 'ltr', fusionCode: 'E' }] });
  settings.app.settings = settings.app.settings.filter((each) => !/PIXEL|CHATBOT|AGENT|infinity|ADDRESS_SEARCH/i.test(each.settingKey)).concat({ settingKey: 'ADDRESS_SEARCH_ENABLED', settingValue: String(!!flow.search) });
  const global = JSON.parse(read('global.json'));
  const set = (key, value) => { const hit = global.settings.find((each) => each.settingKey === key); if (hit) hit.settingValue = value; else global.settings.push({ settingKey: key, settingValue: value }); };
  set('SMS_ENABLED_EXTERNAL_CANDIDATES', flow.sms ? 'Y' : 'N'); set('ORA_IRC_USER_TRACKING_ENABLE', 'N'); set('infinityTag', '');
  global.settings = global.settings.filter((each) => !/infinity/i.test(JSON.stringify(each)));
  let id = 100;
  const service = { ORA_NAME_CONTACT_INFO: 'mock/contact', ORA_ADDRESS: 'mock/address/<COUNTRY_CODE>', ORA_DQ_QUESTIONS: 'mock/questions?job=<REQ_NUM>', ORA_DIVERSITY: 'mock/reg/<BLOCK_CODE>?job=<REQ_NUM>', ORA_DISABILITY: 'mock/reg/<BLOCK_CODE>?job=<REQ_NUM>', ORA_VETERAN: 'mock/reg/<BLOCK_CODE>?job=<REQ_NUM>' };
  const reply = {};   // block fields by service
  const restBlock = (block) => {
    id++;
    if (block.tiles) reply['tiles' + block.tiles] = block;
    else reply[block.code] = block;
    const need = block.fields.filter((field) => field.kind === 'file');
    const props = block.tiles ? `ContentTypeId=${block.tiles}||SectionId=${block.tiles}||IsRequired=${!!block.required}` : block.code === 'ORA_DOCUMENTS' ? `IRC_CANDIDATE_RESUME_REQUIRED=${!!need[0].required}||IRC_CANDIDATE_COVERLETTER_REQUIRED=false||IRC_CANDIDATE_SOCIAL_REQUIRED=false` : block.code === 'ORA_MISC_DOCUMENTS' ? 'MISC_REQUIRED=false' : null;
    return { blockCode: block.code, blockTitle: block.title, blockId: id, pageBlockId: id, blockHideInMobileFlag: false, metadataService: block.tiles ? `mock/tiles${block.tiles}?s=<SECTION_ID>&v=<FLOW_VERSION_ID>` : service[block.code] || null, readWriteService: null, blockProperties: props };
  };
  const restFlow = { PrimaryKey: 1, FlowId: 11, FlowCode: 'H', FlowTypeCode: 'ORA_EXTERNAL', FlowVersionId: 12, FlowName: 'H', SingleClickApplyFlag: !!flow.onePage, LegalEnabledFlag: true, EsignEnabledFlag: true, OptinEnabledFlag: !flow.noNews, QuickApplyEnabledFlag: false,
    LegalDescriptionVersionId: 1, EsignDescriptionVersionId: 2, OptinDescriptionVersionId: 3, LegalDescriptionStr: 'Terms of Harbor Co', EsignDescriptionStr: 'I certify that everything above is true. My typed name has the force of my written signature.', OptinDescriptionStr: 'News', ProfileVersion: 'V2', requisitionFlexFields: [],
    sections: flow.sections.map(([SectionName, blocks], i) => ({ SectionSequence: i + 1, SectionName, pages: [{ PageSequence: 1, blocks: blocks.map(restBlock) }] })) };
  const drafts = what.draft ? [what.draft] : [];
  const attached = (what.draftFiles || []).map((name, i) => ({ APPDraftId: 555, Id: 900 + i, Category: 'IRC_CANDIDATE_RESUME', Type: 'document', Attachment: name, Title: name }));
  const geo = (query) => {
    const level = +(query.match(/findByElement(\d)/)?.[1] || 0), at = { 5: 4, 4: 3, 3: 2, 2: flow.codes === false ? 1 : 0 }[level];
    const conditions = [...query.matchAll(/(Value|GeographyName|GeoElement(\d))="([^"]*)"/g)].map(([, name, n, value]) => [name, n && { 5: 4, 4: 3, 3: 2, 2: flow.codes === false ? 1 : 0 }[n], decodeURIComponent(value).toLowerCase()]);
    const hits = lists.places.filter((place) => conditions.every(([name, i, value]) => name === 'Value' ? place[at].toLowerCase().startsWith(value) : name === 'GeographyName' ? place[at].toLowerCase() === value : place[i].toLowerCase() === value));
    const state = (place) => place[flow.codes === false ? 1 : 0];
    return hits.map((place) => ({ geographyName: place[at], displayName: place[at], geoElement1: 'US', geoElement2: state(place), ...(level > 2 ? { geoElement3: place[2] } : {}), ...(level > 3 ? { geoElement4: place[3] } : {}), ...(level > 4 ? { geoElement5: place[4] } : {}) }))
      .filter((each, i, all) => all.findIndex((other) => JSON.stringify(other) === JSON.stringify(each)) === i);
  };
  page.on('console', (message) => { if (message.type() === 'error' && !/ERR_|CSS file|Geoloc/.test(message.text())) log.errors.push(message.text().slice(0, 400)); });
  page.on('pageerror', (error) => log.errors.push(String(error.stack || error.message).slice(0, 300)));
  await page.route('**/*', async (route) => {
    const request = route.request(), at = new URL(request.url()), where = decodeURIComponent(at.pathname + at.search), method = request.method();
    const json = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) }), items = (all) => json({ items: all, count: all.length, hasMore: false });
    if (at.origin === 'https://static.oracle.com') { const name = at.pathname.split('/').pop(); return FILES[name] ? route.fulfill({ contentType: name.endsWith('.js') ? 'text/javascript' : 'text/css', body: read(name) }) : route.abort(); }
    if (at.origin !== HOST) return route.abort();
    if (!/hcmRestApi|ircRestAuthApi/.test(where)) return route.fulfill({ contentType: 'text/html', body: shell(flow, HOST) });
    if (what.slowMs) await new Promise((done) => setTimeout(done, what.slowMs * (0.5 + Math.random())));
    if (/siteSettings/.test(where)) return json(settings);
    if (/globalSettings/.test(where)) return json(global);
    if (/translations/.test(where)) return route.fulfill({ contentType: 'application/json', body: read(/language=es/.test(where) ? 'words-es.json' : 'words-en.json') });
    log.asked.push(method + ' ' + where.replace(/.*resources\/latest/, '').slice(0, 160));
    if (method !== 'GET' && request.headers()['ora-irc-validation-mode'] !== 'Y' && /recruitingCECandidate(EducationItems|PreviousExpItems|s\b)/.test(where)) { try { log.saved.push([where.match(/recruitingCECandidate(\w+)/)[1], JSON.parse(request.postData() || '{}')]); } catch (_) {} }
    // Oracle checks a form by asking to save it in a trial mode, and says "good" with an error number and these words
    if (request.headers()['ora-irc-validation-mode'] === 'Y') return route.fulfill({ status: 400, contentType: 'text/plain', body: what.refuse || 'IRC-Candidate Data Validation Successful (IRC--1) IRC-PII Validation Successful (IRC--1) IRC-Education Validation Successful (IRC--1) IRC-PreviousExp Validation Successful (IRC--1) IRC-Certification Validation Successful (IRC--1) IRC-Candidate Citizenship Validation Successful' });
    if (/\/page\//.test(where)) return json({ pageCode: 1, sections: [], params: {} });
    if (/ApplyFlows/.test(where)) return items([restFlow]);
    if (/ProfileImportConfigs/.test(where)) return items([{ Provider: 'RESUME_PARSER', ActiveFlag: true }]);
    if (/RequisitionDetails/.test(where)) return what.closed ? items([]) : items([{ Id: flow.number, Title: flow.job, PrimaryLocation: 'Tacoma, WA', PrimaryLocationCountry: what.visitor || 'US', ContentLocale: 'en', ExternalDescriptionStr: 'Work at Harbor Co', requisitionFlexFields: [], secondaryLocations: [], workLocation: [], otherWorkLocations: [], media: [], skills: [] }]);
    if (/VerificationTokens/.test(where)) {
      const sent = JSON.parse(request.postData() || '{}');
      if (what.code && !sent.ShortCode && !sent.shortCode) return json({ accessCode: null, challengeFlag: true, cookieMatchedFlag: true }, 201);
      if (what.code && (sent.ShortCode || sent.shortCode) !== what.code) return route.fulfill({ status: 400, contentType: 'text/plain', body: 'ORA_IRC_INVALID_CODE' });
      return json({ accessCode: 'ac1', candidateNumber: what.known || sent.ShortCode || sent.shortCode ? '77' : null, challengeFlag: false, cookieMatchedFlag: true, draftUser: !(what.known || sent.ShortCode || sent.shortCode), consumerResponse: null }, 201);
    }
    if (/JobApplicationDrafts.*attachments/.test(where)) {
      if (method === 'POST') { if (what.failUpload) return route.fulfill({ status: 400, contentType: 'text/plain', body: 'ORA_IRC_ATTACHMENT_FAILED' }); const sent = JSON.parse(request.postData()); const made = { APPDraftId: 555, Id: ++id, Category: sent.Category, Type: 'document', Attachment: sent.Attachment, Title: sent.Attachment }; attached.push(made); log.files.push(sent.Category + ' ' + sent.Attachment); return json(made, 201); }
      return items(attached);
    }
    if (/JobApplicationDrafts/.test(where)) {
      if (method === 'GET') return items(drafts.map((Content) => ({ APPDraftId: 555, RequisitionNumber: flow.number, SubmissionId: null, Content, LastUpdateDate: '2026-12-29T10:00:00+00:00' })));
      const sent = JSON.parse(request.postData() || '{}'); if (sent.Content) log.drafts.push(sent.Content);
      return json({ APPDraftId: 555, RequisitionNumber: flow.number, SubmissionId: null, Content: sent.Content }, method === 'POST' ? 201 : 200);
    }
    if (/mock\/contact/.test(where)) return items(reply.ORA_NAME_CONTACT_INFO.fields.map((field, i) => ({ attributeName: { email: 'Email', phoneNumber: 'Phone' }[field.name] || upper(field.name), attributeType: { email: 'Email', phoneNumber: 'Phone' }[field.name] || 'Name', prompt: field.label, requiredFlag: !!field.required, displaySequence: i, length: 150, ...(field.options ? { dictionary: 'TITLE' } : {}) })));
    if (/mock\/address/.test(where)) { const country = where.match(/address\/(\w\w)/)[1], us = country === 'US'; return json({ territoryCode: country, addressFormatDetails: reply.ORA_ADDRESS.fields.filter((field) => us || field.kind !== 'geo').concat(us ? [] : [{ kind: 'text', name: 'city', label: 'Town', required: true }, { kind: 'text', name: 'region3', label: 'Province', required: true }]).map((field, i) => ({ attributeName: upper(field.name), prompt: field.label, requiredFlag: !!field.required, displaySequence: i, uidisplaytype: flow.free ? 'TextBox' : field.kind === 'geo' ? 'SingleChoiceList' : 'TextBox', ...(field.name === 'country' || field.kind === 'geo' ? { lovColumn: LEVEL[field.name], geographyLevel: +LEVEL[field.name].slice(-1), geographyType: field.name.toUpperCase() } : {}) })) }); }
    if (/AddressFormats\?/.test(where)) return items(geo(at.pathname + decodeURI(at.search)));
    if (/mock\/questions/.test(where)) return items(reply.ORA_DQ_QUESTIONS.fields.map(question));
    if (/mock\/reg\/(\w+)/.test(where)) { const code = where.match(/mock\/reg\/(\w+)/)[1]; return items(reply[code].fields.map((field) => ({ afblockCode: code, legislationCode: 'US', legislationName: 'United States', headerDescription: '<p>Completion is voluntary.</p>', footerDescription: '', attributeCode: field.name.replace(/^US-(STANDARD-)?/, ''), attributeType: 'STANDARD', displayPrompt: field.label, displayTypeCode: { text: 'text', radio: 'SingleChoiceRadio', select: 'SingleChoiceList', checks: 'MultipleChoiceCheck' }[field.kind], hiddenFlag: 'false', requiredFlag: false, readonlyFlag: false, options: field.options ? '{' + field.options.map((meaning, i) => `${i + 1}=${meaning}`).join('||') + '}' : null }))); }
    if (/mock\/tiles(\d+)/.test(where)) { const block = reply['tiles' + where.match(/tiles(\d+)/)[1]]; const rows = block.fields.flatMap((field) => field.kind === 'combo' ? [{ ...field, name: 'educationalEstablishmentId', required: false }, { ...field, list: null, kind: 'text' }] : [field]).concat(block.tiles === 129 ? [{ name: 'jobFamilyId', label: 'Job Family', hidden: true }] : []); return items(rows.map((field, i) => ({ attributeName: upper(field.name), prompt: field.label, type: { month: 'DATE', select: 'NUMBER' }[field.kind] || 'TEXT', requiredFlag: !!field.required, readonlyFlag: false, uihiddenFlag: !!field.hidden, maximumLength: 150, displaySequence: i, sectionId: block.tiles, ...(field.list === 'degrees' ? { dictionary: 'profileContentItems?finder=findByContentTypeId;ContentTypeId=106' } : field.kind === 'combo' ? { dictionary: 'educationInstitutions' } : {}) }))); }
    if (/lov\/countries/.test(where)) return items(lists.countries.map(([TerritoryCode, TerritoryShortName]) => ({ TerritoryCode, TerritoryShortName })));
    if (/phoneCountryCodes/.test(where)) return items(lists.phoneCodes.map(([PhoneCountryCode, TerritoryCode, TerritoryShortName]) => ({ PhoneCountryCode, TerritoryCode, TerritoryShortName })));
    if (/profileContentItems/.test(where)) return items(lists.degrees.map(([ContentItemId, Name]) => ({ ContentItemId, Name })));
    if (/educationInstitutions/.test(where)) { const exact = where.match(/Name='([^']+)'/i)?.[1], like = where.match(/LIKE UPPER\('\*([^*]*)\*'\)/i)?.[1]; return items(lists.schools.map((Name, i) => ({ EstablishmentId: 500 + i, Name })).filter(({ Name }) => (!exact || Name === exact.replace(/\+/g, ' ')) && (!like || Name.toLowerCase().includes(like.replace(/\+/g, ' ').toLowerCase())))); }
    if (/nameTitles/.test(where)) return items(['Mr.', 'Mrs.', 'Ms.', 'Dr.'].map((Meaning) => ({ LookupCode: Meaning.toUpperCase(), Meaning })));
    if (/JobApplications/.test(where)) { if (method !== 'GET') { const sent = JSON.parse(request.postData() || '{}'); if (sent.Questionnaires || sent.questionnaires || !log.sent) log.sent++; log.posts.push(sent); return json({ SubmissionId: 1, RequisitionNumber: flow.number, RemainingSubmissions: 2, RemainingSubmission: 2, Remaining: 2, AssessmentFlag: false, hiringJobApplications: [] }, 201); } return items(what.applied ? [{ SubmissionId: 1, RequisitionNumber: flow.number, IsConfirmed: true, ConfirmedFlag: true, ActiveFlag: true, SubmissionDate: '2026-12-01T10:00:00+00:00' }] : []); }
    if (/CandidateSitePreferences/.test(where)) return json({ CandidateNumber: '77', SiteNumber: 'CX_1', siteTCPreferences: [{ preferredLocations: [], preferredJobFamilies: [], preferredJobFunctions: [] }], sitePreferences: [], preferences: [], items: [], OptInCommunicationFlag: false });
    if (/recruitingCECandidates\/77\?/.test(where)) return json({ CandidateNumber: '77', DisplayName: 'Invented Person', Email: '', citizenships: [], CandidatePIIData: [] });
    if (/recruitingCECandidates/.test(where) && method !== 'GET') return json({ CandidateNumber: '77' }, 201);
    return items([]);
  });
  // the last draft the client saved, which is what Oracle itself holds
  log.held = () => { const last = log.drafts.at(-1); return last ? JSON.parse(Buffer.from(last, 'base64').toString('utf8')) : null; };
  return log;
}
const shell = (flow, HOST) => `<!DOCTYPE html><html lang="${flow.lang || 'en'}" dir="ltr"><head><meta charset="utf-8"><title>Harbor Co</title><base href="/hcmUI/CandidateExperience/${flow.lang || 'en'}/sites/${flow.site}" data-apibaseurl="${HOST}" data-fahosturl="" data-vanitybaseurl="" data-sitenumber="CX_1" data-shorturl='{"challengeFlag":null,"url":null}' data-customjs-src=""/>
<link rel="stylesheet" href="${JET}"><link rel="stylesheet" href="${CDN}/css/main-minimal.css"><style title="cx-custom" data-custom-css></style><script id="custom-js" data-custom-js></script><script src="${CDN}/js/main-minimal.js" defer></script></head>
<body class="app-loading font-family-primary" data-bind="loadingIndicator, a11y.toggleFocusIndicator, bodyScrolledDown, currentRoute"><div class="app-loading-spinner"></div><div class="app" data-bind="view: 'layout'"></div></body></html>`;

// what the PERSON does on the first page. Never part of the extension: only the test plays the person
async function person(page, link, email, code) {
  await page.goto(link + '/apply/email');
  await page.waitForSelector('input[type=email]', { timeout: 15000 });
  await page.fill('input[type=email]', email);
  await page.click('.apply-flow-input-checkbox__button');
  await page.click('button[type=submit].apply-flow-pagination__button');
}
module.exports = { serve, person, ready };
if (require.main === module) (async () => {
  const dir = process.argv[2]; if (!dir) throw new Error('node app.cjs FOLDER (outside the repository)');
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, link] of Object.entries(FILES)) if (!fs.existsSync(path.join(dir, name))) require('child_process').execFileSync('curl', ['-sSf', '-m', '120', '-o', path.join(dir, name), link], { stdio: 'inherit' });
  console.log('Oracle\'s public client is in', dir);
})();
