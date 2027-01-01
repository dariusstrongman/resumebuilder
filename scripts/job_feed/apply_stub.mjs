// apply_stub.mjs (12-30): a stand-in for our apply server, for the preview, the pictures and the page test. It answers every call of assets/apply-calls.js the way
// apply-runner/DASHBOARD-CALLS.md says. It opens no company's page and sends nothing; people, companies and texts are invented.
//   quick: everything is ready at once (tests)     kinds: how one application after the other goes, names of KINDS     S.hold keeps everything where it is
//   S.fail(method, path) -> 401 | 500     S.refuse(application) -> reason     S.change: the form changed at Send
const YES = 'Tick this standard box for me on every application: that my information is true and complete. I see it each time before I press Send.';
export const TRUE = { text: 'I certify that the information in this application is true and complete to the best of my knowledge. I understand that a false statement or an omission may be a reason not to hire me.', kind: 'tick', standing: true };
const TEXTS = { text: 'By applying you agree that we may contact you by phone, email and text message about this and similar jobs. Message and data rates may apply.', kind: 'tick', links: [{ text: 'Read the privacy notice', url: 'https://jobs.example.com/privacy' }] };
export const PERMIT = { ask: 'Are you authorized to work in the United States?', kind: 'yesno', options: ['Yes', 'No'], group: 'facts', input: 'tap' }, SPONSOR = { ask: 'Will you now or in the future require sponsorship for a work visa?', kind: 'yesno', options: ['Yes', 'No'], group: 'facts', input: 'tap' };
const WHY = { ask: 'Why do you want to work at our stores?', kind: 'long', options: [], max: 600, aboutUs: true, group: 'words', input: 'long' }, SHIFTS = { ask: 'Which shifts can you work?', kind: 'many', options: ['Mornings', 'Afternoons', 'Nights'], group: 'company', input: 'tap' };
const LICENSE = { ask: 'Do you have a valid driver license?', kind: 'yesno', options: ['Yes', 'No'] };
const YEARS = { ask: 'How many years of forklift experience do you have?', kind: 'text', group: 'facts', input: 'number', number: { min: 0, max: 60, unit: 'years' }, remember: true }, BEFORE = { ask: 'Have you worked here before? If yes, when?', kind: 'text', group: 'company', input: 'text', picks: ['Yes', 'No'] };
export const KINDS = {
  fields: { asks: [WHY, YEARS, BEFORE], agrees: [] },
  full: { asks: [PERMIT, SPONSOR, SHIFTS, WHY], agrees: [TRUE, TEXTS] }, plain: { asks: [], agrees: [] }, one: { asks: [PERMIT], agrees: [TRUE] },
  code: { asks: [], agrees: [], end: { state: 'confirm with employer', live: true, why: 'They sent an 8-letter code to your email. Type it on their page.' } },
  emailed: { asks: [], agrees: [], end: { state: 'confirm with employer', live: true, code: 'emailed', codeTries: 0, codeSentTo: 'marisol.vega@example.com', codeKind: { length: 8, letters: true }, codeAgain: true, why: '' } },
  unsure: { asks: [], agrees: [], end: { state: 'not confirmed', why: 'We pressed Submit, but the page showed no confirmation.' } },
  signin: { stop: { state: 'needs you', code: 'signin', why: 'The company asks you to sign in to its own site first.' } }, broken: { stop: { state: 'failed', code: 'page', why: 'The company\u2019s page did not load.' } }
};
export function applyStub({ quick = false, kinds = ['full', 'one', 'plain', 'code', 'unsure'], me = null, practice = false, anyCode = false, limit = 0 } = {}) {
  const jobs = new Map(), kept = new Map(), S = { log: [], jobs, kept, hold: false, change: false, taken: 0, get me() { return me; } }; let count = 0;
  // as our server does it since apply-line-2: the yes taken back stops what is on its way, and one more call (again) fills it in for a look
  // limit: so many a day, counted like the server does: sent today, plus what is on its way or waits for the person
  const today = () => [...jobs.values()].filter((j) => /^(sent|not confirmed)$/.test(j.state) && new Date(j.at).toDateString() === new Date().toDateString()).length, used = () => today() + [...jobs.values()].filter((j) => /^(queued|working|check|sending|checking|confirm with employer)$/.test(j.state)).length, morning = () => new Date(new Date().setHours(24, 0, 0, 0)).getTime();
  const halt = (j) => { if (!j.consent || !/queued|working/.test(j.state)) { j.consent = undefined; return; } Object.assign(j, { consent: undefined, state: 'needs you', code: 'stopped', canAgain: true, line: 0, waits: '', why: 'You want to look before it is sent, so we stopped. Nothing was sent. Start again, and we show you everything first.' }); };
  const card = ({ made, sentAt, kind, packet, facts, ...c }) => practice ? { ...c, practice } : c, text = (v) => (Array.isArray(v) ? v.join(', ') : v === true ? 'Yes' : String(v)), again = (j) => (j.seen = 's' + ++count);
  function ready(j) {
    const k = KINDS[j.kind], p = j.packet.profile, know = (q) => (q === PERMIT && j.facts.workUS ? (j.facts.workUS === 'yes' ? 'Yes' : 'No') : q === SPONSOR && j.facts.sponsor === 'never' ? 'No' : kept.get(q.ask)?.answer);
    j.rows = [['First name', p.firstName], ['Last name', p.lastName], ['Email', p.email], ['Phone', p.phone], ['City', [p.city, p.state].filter(Boolean).join(', ')], ['LinkedIn', p.linkedin || ''], ['Gender', 'Decline to answer'], ['Race', 'Decline to answer'], ['Resume', j.resume]];
    j.asks = []; for (const q of k.asks) { const a = know(q); if (a) j.rows.push([q.ask, text(a)]); else j.asks.push(q); }
    j.agrees = []; k.agrees.forEach((a, id) => { if (a.standing && me?.yes) j.rows.push([a.text, 'Yes, as you told us in My answers']); else j.agrees.push({ id, ...a }); }); j.state = 'check'; again(j);
  }
  function tick() {
    if (S.hold) return;
    for (const j of jobs.values()) {
      if (j.from > Date.now()) continue; const age = Date.now() - j.made; if (j.state === 'queued' && (quick || age > 2000)) { j.state = 'working'; j.step = 'open'; } if (j.state === 'working' && !quick && age > 4000) j.step = 'fill';
      if (j.state === 'working' && (quick || age > 9000)) { if (KINDS[j.kind].stop) Object.assign(j, KINDS[j.kind].stop); else { ready(j); if (j.consent && !j.asks.length) { j.agrees = j.agrees.filter((a) => !a.standing); if (!j.agrees.length) Object.assign(j, { state: 'sending', step: 'attach', sentAt: Date.now(), fileOut: Date.now() }); } if (j.consent && j.state === 'check') { j.consentStop = (j.asks[0] || {}).ask || 'a text to agree to'; j.consent = undefined; } } }
      if (j.state === 'sending') { const s = Date.now() - j.sentAt; j.step = s > 3000 ? 'submit' : 'attach'; if (quick || s > 7000) Object.assign(j, KINDS[j.kind].end || { state: 'sent', proof: 'Thank you for applying.', at: Date.now(), copy: true }); if (j.code === 'emailed') Object.assign(j, { codeTill: Date.now() + (S.codeFor || 1200000), codeNew: j.codeNew || 0, codeAgain: (j.codeNew || 0) < 3 }); }
      if (j.code === 'emailed' && j.state === 'confirm with employer' && Date.now() > j.codeTill) Object.assign(j, { state: 'needs you', code: 'nocode', live: false, canAgain: (j.codeNew || 0) < 3, why: 'Not sent. The code was not entered in time.' });
      if (j.state === 'checking' && Date.now() - j.codeAt > (S.codeTakes || 700)) Object.assign(j, j.typed === '12AB34CD' || anyCode && j.typed.length === 8 ? { state: 'sent', code: '', live: false, proof: 'Your application has been submitted.', at: Date.now(), copy: true } : j.typed === 'NOTSURE1' ? { state: 'not confirmed', code: '', live: false, why: 'The company\u2019s page did not answer after the code.' } : { state: 'confirm with employer', codeTries: j.codeTries + 1, codeSays: 'Incorrect security code' });
    }
  }
  const PAGE = '<!doctype html><title>A made-up company page</title><body style="font:18px sans-serif;padding:24px"><h1>Made-up company page</h1><p>Type the code from your email.</p><input aria-label="Code"> <button onclick="fetch(\'/__apply/fake-code\',{method:\'POST\'}).then(()=>parent.postMessage({atshack:\'live\',closed:true},\'*\'))">Submit</button> <button onclick="parent.postMessage({atshack:\'live\',closed:true},\'*\')">Close</button></body>';
  // S.slow(method, path) -> ms before it is taken      S.lose(method, path): it is taken, the answer gets lost      S.ends: what DELETE says about how it ended
  S.answer = async (method, path, body) => { const ms = S.slow && S.slow(method, path); if (ms) await new Promise((done) => setTimeout(done, ms)); const a = await take(method, path, body); return S.lose && S.lose(method, path) ? { status: 500, body: {} } : a; };
  const take = async (method, path, body) => {
    S.log.push([method, path, body]); tick(); const [what, id, part] = path.split('/'), ok = (b, status = 200) => ({ status, body: b }), no = S.fail && S.fail(method, path); if (no) return ok({}, no);
    if (what === 'fake-page') return { html: PAGE }; if (what === 'fake-code') { for (const j of jobs.values()) if (j.live) Object.assign(j, { state: 'sent', live: false, proof: 'Application received.', at: Date.now(), copy: true }); return ok({}); }
    if (what === 'status') return ok({ ok: true, on: !S.off, ...(S.only !== undefined ? { only: S.only } : {}) });
    if (what === 'me') { if (method === 'PUT') { if (body.me.yes && body.me.yes.words !== YES) return ok({ ok: false }, 400); me = body.me; return ok({ ok: true }); } if (method === 'DELETE') { me = null; kept.clear(); jobs.clear(); return ok({ ok: true }); } return ok({ me, yesWords: YES }); }
    if (what === 'answers') { if (method === 'PUT') body.answers.forEach((k) => kept.set(k.ask, k)); if (method === 'DELETE') { if (body.all) kept.clear(); else kept.delete(body.ask); } return ok(method === 'GET' ? { answers: [...kept.values()] } : { ok: true }); }
    if (what === 'consent') { if (!S.consent) return ok({ ok: false, reason: 'off' }); S.consent.all = method === 'PUT' ? Date.now() : null; if (method === 'DELETE') for (const j of jobs.values()) if (/queued|working/.test(j.state)) halt(j); return ok({ ok: true }); }
    if (part === 'consent') { const j = jobs.get(id); if (!j || !/queued|working/.test(j.state)) return ok({ ok: false, reason: 'closed' }); halt(j); return ok({ ok: true }); }
    if (part === 'stop') { const j = jobs.get(id); if (!j) return ok({}, 404); if (!['queued', 'working', 'check'].includes(j.state) && !(j.state === 'sending' && (j.line || j.from))) return ok({ ok: false, reason: 'closed' }); Object.assign(j, { state: 'needs you', code: 'stopped', why: '' }); return ok({ ok: true, state: j.state }); }
    if (what === 'stop') { for (const j of jobs.values()) if (['queued', 'working', 'sending'].includes(j.state)) Object.assign(j, { state: 'needs you', code: 'stopped', why: '' }); return ok({ ok: true }); }
    if (method === 'GET' && !id) return ok({ jobs: [...jobs.values()].reverse().map(card), sites: ['greenhouse'], quick: [], today: { sent: limit ? today() : 0, limit: limit || 3 }, day: S.day || (limit ? { used: used(), limit, next: morning() } : { used: 0, limit: 25 }), room: { running: 0, most: 3 }, ...(S.consent ? { consent: S.consent } : {}), tailors: false, modes: ['review'] });
    if (method === 'POST' && !id) {
      if (limit && used() >= limit) return ok({ ok: false, jobs: [], next: morning(), refused: [{ id: body.applications[0].id, reason: 'daily' }] });
      if (S.full && !body.tomorrow) return ok({ ok: false, jobs: [], next: S.full, refused: [{ id: body.applications[0].id, reason: 'daily' }] });
      const a = body.applications[0], why = S.refuse && S.refuse(a) || (jobs.has(a.id) ? 'busy' : a.consent && S.consent && a.consent.version !== S.consent.version ? 'fields' : !a.profile.firstName || !a.profile.email ? 'fields' : ''); if (why) return ok({ ok: false, jobs: [], refused: [{ id: a.id, reason: why }] });
      const j = { id: a.id, feed: a.show.feed, title: a.title, company: a.company, link: a.url, place: a.show.place, pay: a.show.pay, resume: a.resume.name, tailored: null, state: 'queued', step: 'open', code: '', why: '', proof: '', at: Date.now(), made: Date.now(), ...(body.tomorrow && S.full ? { from: S.full } : {}), rows: [], asks: [], agrees: [], picture: false, live: false, copy: false, fileOut: 0, kind: kinds[(S.given ? S.taken++ : count++) % kinds.length], packet: a, facts: body.facts, consent: a.consent && S.consent && (a.consent.kind !== 'all' || S.consent.all) && a.consent.version === S.consent.version && a.consent.words === S.consent.words.replace('<company>', a.company) ? { kind: a.consent.kind } : !a.consent && !a.look && S.consent && S.consent.all ? { kind: 'all' } : undefined }; jobs.set(j.id, j); return ok({ ok: true, jobs: [card(j)], refused: [] });
    }
    const j = jobs.get(id); if (!j) return ok({}, 404); if (method === 'DELETE') { if (!S.ends || S.ends.ok !== false) jobs.delete(id); return ok({ ok: true, sent: '', ...S.ends }); }
    if (part === 'resume') { const f = j.packet && j.packet.resume, b = f && f.base64 ? Buffer.from(f.base64, 'base64') : null; return S.given && b ? /pdf/.test(f.type) ? { pdf: b } : { file: b, type: f.type } : { pdf: S.pdf }; } /* given: the very file that was handed over */ if (part === 'effort') return ok({ ok: true }); if (part === 'live') return ok(j.live ? { ok: true, url: '/__apply/fake-page' } : { ok: false, reason: 'closed' });
    if (part === 'copy') return ok({ answers: j.rows, leftEmpty: ['Do you need an accommodation for the interview?'], files: [], link: j.link, at: j.at });
    if (part === 'answer') {
      if (body.agree !== undefined) { const a = j.agrees.find((x) => x.id === body.agree); if (a) { j.agrees = j.agrees.filter((x) => x !== a); j.rows.push([a.text, text(body.value)]); } }
      else if (body.answer === '') { const q = [...KINDS[j.kind].asks, ...(j.more || [])].find((x) => x.ask === body.ask); if (!q) return ok({ ok: false, reason: 'fields' }); j.rows = j.rows.filter((r) => r[0] !== body.ask); if (!j.asks.includes(q)) j.asks = [...j.asks, q]; if (body.remember) kept.delete(body.ask); again(j); return ok({ ok: true, emptied: true, job: card(j) }); }      // emptied: open again
      else { const q = j.asks.find((x) => x.ask === body.ask); j.asks = j.asks.filter((x) => x !== q); j.rows = j.rows.filter((r) => r[0] !== body.ask).concat([[body.ask, text(body.answer)]]); if (body.remember) kept.set(body.ask, { ask: body.ask, answer: body.answer, options: q?.options || [], kind: q?.kind }); }
      if (body.facts) me = { profile: {}, yes: null, ...me, facts: { ...me?.facts, ...body.facts } }; again(j); return ok({ ok: true, job: card(j) });
    }
    if (part === 'again' && j.code === 'stopped' && j.canAgain) { Object.assign(j, { state: 'queued', step: 'open', code: '', why: '', canAgain: undefined, made: Date.now() }); return ok({ ok: true }); }
    if (part === 'again') { if (j.code !== 'nocode' && j.code !== 'emailed') return ok({ ok: false, reason: 'closed' }); Object.assign(j, { state: 'sending', step: 'open', code: '', live: false, codeSays: '', codeNew: (j.codeNew || 0) + 1, sentAt: Date.now() }); return ok({ ok: true }); }
    if (part === 'code') { if (j.state === 'checking') return ok({ ok: false, reason: 'busy' }); if (j.code !== 'emailed') return ok({ ok: false, reason: 'closed' }); const v = String(body.code || '').replace(/[\s-]/g, ''); if (!v || v.length > 20) return ok({ ok: false, reason: 'fields' }); Object.assign(j, { state: 'checking', typed: v, codeAt: Date.now() }); return ok({ ok: true }); }
    if (part === 'send' && S.full && j.state === 'check') { if (!body.tomorrow) return ok({ ok: false, reason: 'daily', next: S.full, job: card(j) }); Object.assign(j, { state: 'sending', from: S.full }); return ok({ ok: true, from: S.full }); }
    if (part === 'send') {
      if (j.state !== 'check') return ok({ ok: false, reason: 'closed' }); if (S.refuseSend) { const r = S.refuseSend; S.refuseSend = ''; if (r === 'questions') { j.asks.push(PERMIT); again(j); } return ok({ ok: false, reason: r, job: card(j) }); } if (S.late) { S.late = false; j.asks.push(LICENSE); again(j); return ok({ ok: true }); } if (S.change) { S.change = false; j.asks.push(LICENSE); again(j); return ok({ ok: false, reason: 'changed', job: card(j) }); } if (body.seen !== j.seen) return ok({ ok: false, reason: 'changed', job: card(j) });
      if (j.asks.some((q) => !(body.answers[q.ask] || '').length) || j.agrees.some((a) => !body.agreed[a.id])) return ok({ ok: false, reason: 'questions' }); Object.assign(j, { state: 'sending', step: 'attach', sentAt: Date.now(), fileOut: Date.now() }); return ok({ ok: true });
    }
    return ok({}, 404);
  };
  return S;
}
