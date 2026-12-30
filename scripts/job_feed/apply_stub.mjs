// apply_stub.mjs (12-30): a stand-in for our apply server, for the preview, the pictures and the page test. It answers every call of assets/apply-calls.js the way
// apply-runner/DASHBOARD-CALLS.md says. It opens no company's page and sends nothing; people, companies and texts are invented.
//   quick: everything is ready at once (tests)     kinds: how one application after the other goes, names of KINDS     S.hold keeps everything where it is
//   S.fail(method, path) -> 401 | 500     S.refuse(application) -> reason     S.change: the form changed at Send
const YES = 'Tick this standard box for me on every application: that my information is true and complete. I see it each time before I press Send.';
const TRUE = { text: 'I certify that the information in this application is true and complete to the best of my knowledge. I understand that a false statement or an omission may be a reason not to hire me.', kind: 'tick', standing: true };
const TEXTS = { text: 'By applying you agree that we may contact you by phone, email and text message about this and similar jobs. Message and data rates may apply.', kind: 'tick', links: [{ text: 'Read the privacy notice', url: 'https://jobs.example.com/privacy' }] };
const PERMIT = { ask: 'Are you authorized to work in the United States?', kind: 'yesno', options: ['Yes', 'No'] }, SPONSOR = { ask: 'Will you now or in the future require sponsorship for a work visa?', kind: 'yesno', options: ['Yes', 'No'] };
const WHY = { ask: 'Why do you want to work at our stores?', kind: 'long', options: [], max: 600, aboutUs: true }, SHIFTS = { ask: 'Which shifts can you work?', kind: 'many', options: ['Mornings', 'Afternoons', 'Nights'] };
const LICENSE = { ask: 'Do you have a valid driver license?', kind: 'yesno', options: ['Yes', 'No'] };
export const KINDS = {
  full: { asks: [PERMIT, SPONSOR, SHIFTS, WHY], agrees: [TRUE, TEXTS] }, plain: { asks: [], agrees: [] }, one: { asks: [PERMIT], agrees: [TRUE] },
  code: { asks: [], agrees: [], end: { state: 'confirm with employer', live: true, why: 'They sent an 8-letter code to your email. Type it on their page.' } },
  unsure: { asks: [], agrees: [], end: { state: 'not confirmed', why: 'We pressed Submit, but the page showed no confirmation.' } },
  signin: { stop: { state: 'needs you', code: 'signin', why: 'The company asks you to sign in to its own site first.' } }, broken: { stop: { state: 'failed', code: 'page', why: 'The company\u2019s page did not load.' } }
};
export function applyStub({ quick = false, kinds = ['full', 'one', 'plain', 'code', 'unsure'], me = null } = {}) {
  const jobs = new Map(), kept = new Map(), S = { log: [], jobs, kept, hold: false, change: false, get me() { return me; } }; let count = 0;
  const card = ({ made, sentAt, kind, packet, facts, ...c }) => c, text = (v) => (Array.isArray(v) ? v.join(', ') : v === true ? 'Yes' : String(v)), again = (j) => (j.seen = 's' + ++count);
  function ready(j) {
    const k = KINDS[j.kind], p = j.packet.profile, know = (q) => (q === PERMIT && j.facts.workUS ? (j.facts.workUS === 'yes' ? 'Yes' : 'No') : q === SPONSOR && j.facts.sponsor === 'never' ? 'No' : kept.get(q.ask)?.answer);
    j.rows = [['First name', p.firstName], ['Last name', p.lastName], ['Email', p.email], ['Phone', p.phone], ['City', [p.city, p.state].filter(Boolean).join(', ')], ['LinkedIn', p.linkedin || ''], ['Gender', 'Decline to answer'], ['Race', 'Decline to answer'], ['Resume', j.resume]];
    j.asks = []; for (const q of k.asks) { const a = know(q); if (a) j.rows.push([q.ask, text(a)]); else j.asks.push(q); }
    j.agrees = []; k.agrees.forEach((a, id) => { if (a.standing && me?.yes) j.rows.push([a.text, 'Yes, as you told us in My answers']); else j.agrees.push({ id, ...a }); }); j.state = 'check'; again(j);
  }
  function tick() {
    if (S.hold) return;
    for (const j of jobs.values()) {
      const age = Date.now() - j.made; if (j.state === 'queued' && (quick || age > 2000)) { j.state = 'working'; j.step = 'open'; } if (j.state === 'working' && !quick && age > 4000) j.step = 'fill';
      if (j.state === 'working' && (quick || age > 9000)) { if (KINDS[j.kind].stop) Object.assign(j, KINDS[j.kind].stop); else ready(j); }
      if (j.state === 'sending') { const s = Date.now() - j.sentAt; j.step = s > 3000 ? 'submit' : 'attach'; if (quick || s > 7000) Object.assign(j, KINDS[j.kind].end || { state: 'sent', proof: 'Thank you for applying.', at: Date.now(), copy: true }); }
    }
  }
  Object.assign(S, { told: (j) => (S.news ||= new Map()).set(j.id, { ...j, sentAt: Date.parse(j.sentAt), status: '', statusBy: '', statusAt: 0, reason: '', ask: true }), third: (id) => { S.news.get(id).third = true; }, listed: (id) => jobs.has(id), stop() {},
    async applied(j, n, how) { const sent = how === 'sent'; jobs.set(j.id, { ...j, link: 'https://job-boards.greenhouse.io/madeup/jobs/' + n, pay: '', resume: 'r.pdf', tailored: null, state: sent ? 'sent' : 'needs you', step: '', code: sent ? '' : how === 'stopped' ? 'stopped' : 'page', why: '', proof: sent ? 'Thank you.' : '', at: Date.now(), made: Date.now(), rows: [], asks: [], agrees: [], picture: false, live: how === 'running' || how === 'queued', copy: sent, kind: 'plain', facts: {} }); if (sent) (S.news ||= new Map()).set(j.id, { ...j, sentAt: Date.now(), by: 'server', status: '', statusBy: '', statusAt: 0, reason: '', ask: false }); },
    down() { S.away = true; }, async up() { S.away = false; } });
  const PAGE = '<!doctype html><title>A made-up company page</title><body style="font:18px sans-serif;padding:24px"><h1>Made-up company page</h1><p>Type the code from your email.</p><input aria-label="Code"> <button onclick="fetch(\'/__apply/fake-code\',{method:\'POST\'}).then(()=>parent.postMessage({atshack:\'live\',closed:true},\'*\'))">Submit</button> <button onclick="parent.postMessage({atshack:\'live\',closed:true},\'*\')">Close</button></body>';
  S.answer = async (method, path, body) => {
    S.log.push([method, path, body]); tick(); const [what, id, part] = path.split('/'), ok = (b, status = 200) => ({ status, body: b }), no = S.away && what !== 'status' ? 502 : S.fail && S.fail(method, path); if (no) return ok({}, no);
    if (what === 'fake-page') return { html: PAGE }; if (what === 'fake-code') { for (const j of jobs.values()) if (j.live) Object.assign(j, { state: 'sent', live: false, proof: 'Application received.', at: Date.now(), copy: true }); return ok({}); }
    if (what === 'status') return ok({ ok: true, on: !S.off, ...(S.only !== undefined ? { only: S.only } : {}) });
    if (what === 'me') { if (method === 'PUT') { if (body.me.yes && body.me.yes.words !== YES) return ok({ ok: false }, 400); me = body.me; return ok({ ok: true }); } if (method === 'DELETE') { me = null; kept.clear(); jobs.clear(); return ok({ ok: true }); } return ok({ me, yesWords: YES }); }
    if (what === 'answers') { if (method === 'PUT') body.answers.forEach((k) => kept.set(k.ask, k)); if (method === 'DELETE') { if (body.all) kept.clear(); else kept.delete(body.ask); } return ok(method === 'GET' ? { answers: [...kept.values()] } : { ok: true }); }
    if (what === 'replies') {      // "Did they get back to you?": S.news is a Map of id -> job, or missing on a server that does not know it yet
      if (!S.news) return ok({}, 404); const r = id && S.news.get(id), out = ({ steps, third, ...x }) => ({ ...x, undo: !!(steps && steps.length), again: !third && !(x.status && x.status !== 'nothing') }); if (method === 'GET') return ok({ ok: true, jobs: [...S.news.values()].sort((a, b) => b.ask - a.ask).map(out) });
      if (method === 'POST' && !id) { if (!S.news.has(body.id)) S.news.set(body.id, { id: body.id, title: body.title, company: body.company, place: body.place, sentAt: Number.isFinite(body.appliedAt) ? body.appliedAt : Date.now(), by: 'person', status: '', statusBy: '', statusAt: '', reason: '', ask: false, undo: false }); return ok({ ok: true, job: out(S.news.get(body.id)) }); }
      if (method === 'DELETE') { const j = jobs.get(id); if (j && S.closing) return ok({ ok: false, reason: 'closing' }); if (j && j.live && S.stopping) await new Promise((y) => setTimeout(y, S.stopping)); jobs.delete(id); return ok(S.news.delete(id) || j ? { ok: true, sent: !j ? '' : j.state === 'sent' ? 'yes' : j.state === 'not confirmed' ? 'maybe' : '', file: !!(j && (j.fileOut || j.state === 'sent')) } : { ok: true, reason: 'gone' }); } if (!r) return ok({ ok: false, reason: 'gone' });
      r.steps = r.steps || []; if (body.undo) { if (!r.steps.length) return ok({ ok: false, reason: 'nothing' }); Object.assign(r, r.steps.pop()); } else if (r.status !== body.status || r.ask) { r.steps = r.steps.concat({ status: r.status, ask: r.ask }).slice(-10); Object.assign(r, { status: body.status, statusBy: 'person', ask: false }); }
      return ok({ ok: true, job: out(r) });
    }
    if (what === 'stop') { for (const j of jobs.values()) if (['queued', 'working', 'sending'].includes(j.state)) Object.assign(j, { state: 'needs you', code: 'stopped', why: '' }); return ok({ ok: true }); }
    if (method === 'GET' && !id) return ok({ jobs: [...jobs.values()].reverse().map(card), sites: ['greenhouse'], quick: [], today: { sent: 0, limit: 3 }, tailors: false, modes: ['review'] });
    if (method === 'POST' && !id) {
      const a = body.applications[0], why = S.refuse && S.refuse(a) || (jobs.has(a.id) ? 'busy' : !a.profile.firstName || !a.profile.email ? 'fields' : ''); if (why) return ok({ ok: false, jobs: [], refused: [{ id: a.id, reason: why }] });
      const j = { id: a.id, feed: a.show.feed, title: a.title, company: a.company, link: a.url, place: a.show.place, pay: a.show.pay, resume: a.resume.name, tailored: null, state: 'queued', step: 'open', code: '', why: '', proof: '', at: Date.now(), made: Date.now(), rows: [], asks: [], agrees: [], picture: false, live: false, copy: false, fileOut: 0, kind: kinds[count++ % kinds.length], packet: a, facts: body.facts }; jobs.set(j.id, j); return ok({ ok: true, jobs: [card(j)], refused: [] });
    }
    const j = jobs.get(id); if (!j) return ok({}, 404); if (method === 'DELETE') { jobs.delete(id); return ok({ ok: true }); }
    if (part === 'resume') return { pdf: S.pdf }; if (part === 'effort') return ok({ ok: true }); if (part === 'live') return ok(j.live ? { ok: true, url: '/__apply/fake-page' } : { ok: false, reason: 'closed' });
    if (part === 'copy') return ok({ answers: j.rows, files: [], link: j.link, at: j.at });
    if (part === 'answer') {
      if (body.agree !== undefined) { const a = j.agrees.find((x) => x.id === body.agree); if (a) { j.agrees = j.agrees.filter((x) => x !== a); j.rows.push([a.text, text(body.value)]); } }
      else { const q = j.asks.find((x) => x.ask === body.ask); j.asks = j.asks.filter((x) => x !== q); j.rows = j.rows.filter((r) => r[0] !== body.ask).concat([[body.ask, text(body.answer)]]); if (body.remember) kept.set(body.ask, { ask: body.ask, answer: body.answer, options: q?.options || [], kind: q?.kind }); }
      if (body.facts) me = { profile: {}, yes: null, ...me, facts: { ...me?.facts, ...body.facts } }; again(j); return ok({ ok: true, job: card(j) });
    }
    if (part === 'send') {
      if (j.state !== 'check') return ok({ ok: false, reason: 'closed' }); if (S.refuseSend) { const r = S.refuseSend; S.refuseSend = ''; if (r === 'questions') { j.asks.push(PERMIT); again(j); } return ok({ ok: false, reason: r, job: card(j) }); } if (S.late) { S.late = false; j.asks.push(LICENSE); again(j); return ok({ ok: true }); } if (S.change) { S.change = false; j.asks.push(LICENSE); again(j); return ok({ ok: false, reason: 'changed', job: card(j) }); } if (body.seen !== j.seen) return ok({ ok: false, reason: 'changed', job: card(j) });
      if (j.asks.some((q) => !(body.answers[q.ask] || '').length) || j.agrees.some((a) => !body.agreed[a.id])) return ok({ ok: false, reason: 'questions' }); Object.assign(j, { state: 'sending', step: 'attach', sentAt: Date.now(), fileOut: Date.now() }); return ok({ ok: true });
    }
    return ok({}, 404);
  };
  return S;
}
