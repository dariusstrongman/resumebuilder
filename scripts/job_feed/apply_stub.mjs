// apply_stub.mjs (12-30): a stand-in for our apply server, for the preview, the pictures and the page tests. It answers every call of assets/apply-calls.js the way
// apply-runner on apply-phone-1230 does, plus the calls marked NEW there. It opens no company's page and sends nothing; people, companies and texts are invented.
//   quick: everything is ready at once (tests)     limit: applications a day     ends: how job number n ends: 'check' or 'needs you'
//   S.refuse(application) -> reason   S.change(job) the form changed at Send   S.fail(method, path) -> 401 | 500   S.slow ms for each answer   S.hold keeps everything where it is
const TICK = { text: 'I certify that the information in this application is true and complete to the best of my knowledge. I understand that a false statement or an omission may be a reason not to hire me, or to end my employment if it is found out later. I understand that this application is not a contract of employment.', kind: 'tick' };
const CONTACT = { text: 'By applying you agree that we may contact you by phone, email and text message about this and similar jobs. Message and data rates may apply. You can stop at any time.', kind: 'tick', links: [{ text: 'Read the privacy notice', url: 'https://jobs.example.com/privacy' }] };
const WEEKEND = { ask: 'Are you able to work weekends?', kind: 'yesno', options: ['Yes', 'No'] }, PERMIT = { ask: 'Are you allowed to work in the United States?', kind: 'yesno', options: ['Yes', 'No'] };
export const CARDS = [
  { asks: [PERMIT, WEEKEND, { ask: 'Why do you want to work at our stores?', kind: 'long', options: [], max: 600, aboutUs: true }], agrees: [TICK] },
  { asks: [], agrees: [CONTACT] },
  { asks: [WEEKEND, { ask: 'Which shifts can you work?', kind: 'many', options: ['Mornings', 'Afternoons', 'Nights'] }, { ask: 'Which best describes your management experience?', kind: 'choice', options: ['None', '1 to 2 years', '3 to 5 years', 'More than 5 years'] }], agrees: [] },
  { asks: [], agrees: [] },
  { asks: [{ ask: 'How did you hear about this job?', kind: 'text', options: [] }, { ask: 'What is your gender? (You may choose not to say)', kind: 'choice', options: ['Woman', 'Man', 'Another', 'I don\u2019t want to say'] }], agrees: [{ text: 'Electronic signature. My typed name has the same effect as a signature on paper.', kind: 'sign' }] },
];
const CHANGES = [{ was: 'Supervise 14 sales associates across opening and closing shifts.', now: 'Lead a store team of 14 across opening and closing shifts.' }, { was: 'Lead inventory counts and cycle counts, and lowered shrink from 2.4% to 1.6%.', now: 'Run inventory management and cycle counts; lowered shrink from 2.4% to 1.6%.' }, { was: 'Skills: store operations, visual merchandising, loss prevention', now: 'Skills: visual merchandising, loss prevention, store operations' }];
const ROWS = [['First name', 'Marisol'], ['Last name', 'Vega'], ['Email', 'marisol.vega@example.com'], ['Phone', '214-555-0136'], ['City', 'Dallas, TX'], ['LinkedIn', '']];
export function applyStub({ quick = false, limit = 10, ends = ['check', 'check', 'check', 'needs you', 'check', 'check', 'check', 'check'], sentToday = 0 } = {}) {
  const jobs = new Map(), kept = new Map(), S = { sites: ['greenhouse', 'lever', 'workday', 'icims', 'paycom', 'ukg', 'ultipro', 'adp', 'smartrecruiters', 'workable', 'phenom', 'oracle', 'taleo', 'paylocity'], quick: ['greenhouse', 'lever'], jobs, kept, log: [], refuse: null, change: null, fail: null, pdf: null, limit, sentToday, slow: 0, hold: false };
  let count = 0; const card = ({ n, made, end, sentAt, packet, ...c }) => c, sent = () => S.sentToday + [...jobs.values()].filter((x) => x.state === 'sent').length;
  // what the runner does: kept answers go into the form, only what is still open is asked
  function ready(j) {
    const c = structuredClone(CARDS[j.n % CARDS.length]), asks = c.asks.filter((q) => !kept.has(q.ask)), known = c.asks.filter((q) => kept.has(q.ask)).map((q) => [q.ask, kept.get(q.ask).answer]);
    Object.assign(j, { state: 'check', seen: 's' + j.n + '.' + Date.now(), rows: [...ROWS, ...known], asks, agrees: c.agrees.map((a, id) => ({ id, ...a })) });
  }
  function tick() {
    if (S.hold) return;
    for (const j of jobs.values()) {
      const age = Date.now() - j.made; if (j.state === 'queued' && (quick || age > 2500)) j.state = 'working';
      if (j.state === 'working' && (quick || age > 6000 + (j.n % 6) * 2200)) { if (j.end === 'check') ready(j); else Object.assign(j, { state: 'needs you', code: 'signin', why: 'The company asks you to sign in to its own site first.' }); }
      if (j.state === 'sending' && Date.now() - j.sentAt > (quick ? 0 : 5000)) { const odd = j.n % 5 === 3; Object.assign(j, odd ? { state: 'not confirmed', why: 'The page showed no confirmation after we pressed Submit. We will not send it again.' } : { state: 'sent', proof: 'Thank you for applying.', at: Date.now() }); }
    }
  }
  S.put = (more) => { const n = count++, j = { id: 'x' + n, n, feed: 90000 + n, title: 'Store Manager', company: 'Company ' + n, link: 'https://jobs.example.com/a' + n, place: 'Dallas, TX', pay: '', resume: 'Marisol-Vega.pdf', state: 'queued', code: '', why: '', proof: '', at: Date.now(), made: Date.now(), end: 'check', tailored: null, ...more }; jobs.set(j.id, j); if (more?.state === 'check') ready(j); return j; };
  S.answer = async (method, full, body) => {
    const [path, query = ''] = full.split('?'); S.log.push([method, path, body, query]); if (S.slow) await new Promise((r) => setTimeout(r, S.slow)); tick(); const [what, id, part] = path.split('/').map(decodeURIComponent), ok = (b, status = 200) => ({ status, body: b }), no = S.fail && S.fail(method, path); if (no) return ok({ reason: 'link' }, no === true ? 401 : no);
    if (what === 'answers') { if (method === 'PUT') body.answers.forEach((k) => kept.set(k.ask, k)); if (method === 'DELETE') { if (body.all) kept.clear(); else kept.delete(body.ask); } return ok(method === 'GET' ? { answers: [...kept.values()] } : { ok: true }); }
    if (what === 'stop') { for (const j of jobs.values()) if (['queued', 'working', 'sending'].includes(j.state)) Object.assign(j, { state: 'needs you', code: 'stopped', why: '' }); return ok({ ok: true }); }
    if (method === 'GET' && !id) return ok({ jobs: [...jobs.values()].reverse().map(card), sites: S.sites, quick: S.quick, today: { sent: sent(), limit: S.limit } });
    if (method === 'POST' && !id) {
      const refused = [], taken = [];
      for (const a of body.applications) { const why = S.refuse && S.refuse(a); if (why || jobs.has(a.id)) { refused.push({ id: a.id, reason: why || 'busy' }); continue; } const n = count, own = a.resume.name; taken.push(card(S.put({ id: a.id, feed: a.show.feed, title: a.title, company: a.company, link: a.url, place: a.show.place, pay: a.show.pay, resume: own, end: ends[n % ends.length], tailored: a.tailor ? { from: own, changes: CHANGES } : null, packet: a }))); }
      return ok({ ok: !!taken.length, jobs: taken, refused });
    }
    const j = jobs.get(id); if (!j) return ok({}, 404); if (method === 'DELETE') { jobs.delete(id); return ok({ ok: true }); }
    if (part === 'resume') return S.pdf ? { status: 200, pdf: S.pdf } : ok({}, 404); if (part === 'later') return ok({ ok: true });
    if (part === 'send') {
      if (j.state !== 'check') return ok({ ok: false, reason: 'closed' }); if (sent() >= S.limit) return ok({ ok: false, reason: 'daily' });
      if (S.change && S.change(j)) { j.seen += 'x'; j.asks = [...j.asks, { ask: 'Do you have a valid driver license?', kind: 'yesno', options: ['Yes', 'No'] }]; return ok({ ok: false, reason: 'changed', job: card(j) }); } if (body.seen !== j.seen) return ok({ ok: false, reason: 'changed', job: card(j) });
      const open = [...j.asks.filter((q) => !(body.answers[q.ask] || '').length), ...j.agrees.filter((a) => !body.agreed[a.id])]; if (open.length) return ok({ ok: false, reason: 'questions' }); j.state = 'sending'; j.sentAt = Date.now(); return ok({ ok: true });
    }
    return ok({}, 404);
  };
  return S;
}
