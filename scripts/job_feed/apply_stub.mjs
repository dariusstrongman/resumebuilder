// apply_stub.mjs (12-30): a stand-in for our apply server (apply-runner on apply-phone-1230, same answers), for the preview and the page tests. It opens no company's
// page and sends nothing. quick: everything is ready at once (tests).
export function applyStub({ quick = false } = {}) {
  const jobs = new Map(), S = { sites: ['greenhouse', 'lever', 'workday', 'icims', 'paycom', 'ukg', 'ultipro', 'adp', 'smartrecruiters', 'workable', 'phenom', 'oracle', 'taleo', 'paylocity'], jobs, log: [], refuse: null, change: null, fail: null, pdf: null };
  const CARDS = [
    { asks: [{ ask: 'Are you able to work weekends?', kind: 'yesno', options: ['Yes', 'No'] }, { ask: 'Why do you want to work at our stores?', kind: 'long', options: [], max: 600, aboutUs: true }], agrees: [{ text: 'I certify that the information in this application is true and complete. I understand that a false statement can end my employment.', kind: 'tick' }] },
    { asks: [], agrees: [{ text: 'By applying you agree that we may contact you by phone, email and text message about this and similar jobs. Message and data rates may apply. You can stop at any time.', kind: 'tick', links: [{ text: 'Read the privacy notice', url: 'https://jobs.example.com/privacy' }] }] },
    { asks: [{ ask: 'Are you able to work weekends?', kind: 'yesno', options: ['Yes', 'No'] }, { ask: 'Which shifts can you work?', kind: 'many', options: ['Mornings', 'Afternoons', 'Nights'] }, { ask: 'Which best describes your management experience?', kind: 'choice', options: ['None', '1 to 2 years', '3 to 5 years', 'More than 5 years'] }], agrees: [] },
    { asks: [], agrees: [] },
    { asks: [{ ask: 'How did you hear about this job?', kind: 'text', options: [] }], agrees: [{ text: 'Electronic signature. My typed name has the same effect as a signature on paper.', kind: 'sign' }] },
  ], ENDS = ['check', 'check', 'check', 'needs you', 'check', 'check', 'check', 'check'];
  const ROWS = [['First name', 'Marisol'], ['Last name', 'Vega'], ['Email', 'marisol@example.com'], ['Phone', '214-555-0100'], ['Resume', 'Marisol-Vega.pdf'], ['Are you allowed to work in the United States?', 'Yes'], ['LinkedIn', '']];
  let count = 0; const card = (j) => { const { made, end, sentAt, ...c } = j; return c; };
  function tick() {
    for (const j of jobs.values()) {
      const age = Date.now() - j.made; if (j.state === 'queued' && (quick || age > 3000)) j.state = 'working';
      if (j.state === 'working' && (quick || age > 7000 + j.n * 2500)) { j.state = j.end; if (j.end === 'check') Object.assign(j, { seen: 's' + j.n, rows: ROWS, ...structuredClone(CARDS[j.n % CARDS.length]) }), j.agrees.forEach((a, i) => { a.id = i; }); else j.why = 'The company asks you to sign in to its own site first.'; }
      if (j.state === 'sending' && Date.now() - j.sentAt > (quick ? 0 : 6000)) { j.state = j.n % 5 === 3 ? 'not confirmed' : 'sent'; if (j.state === 'sent') j.proof = 'Thank you for applying.'; else j.why = 'The page showed no confirmation after we pressed Submit.'; }
    }
  }
  S.answer = async (method, path, body) => {
    S.log.push([method, path, body]); tick(); const [what, id, part] = path.split('/').map(decodeURIComponent), ok = (b, status = 200) => ({ status, body: b }); if (S.fail && S.fail(method, path)) return ok({ reason: 'link' }, 401);
    if (method === 'GET' && !id) return ok({ jobs: [...jobs.values()].reverse().map(card), sites: S.sites });
    if (method === 'POST' && !id) { const refused = [], taken = []; for (const a of body.applications) { const no = S.refuse && S.refuse(a); if (no) { refused.push({ id: a.id, reason: no }); continue; } const n = count++, j = { id: a.id, n, title: a.title, company: a.company, link: a.url, place: a.show.place, pay: a.show.pay, resume: a.resume.name, state: 'queued', why: '', proof: '', at: Date.now(), made: Date.now(), end: ENDS[n % ENDS.length] }; jobs.set(a.id, j); taken.push(card(j)); } return ok({ ok: !!taken.length, jobs: taken, refused }); }
    const j = jobs.get(id); if (!j) return ok({}, 404); if (method === 'DELETE') { jobs.delete(id); return ok({ ok: true }); }
    if (part === 'resume') return S.pdf ? { status: 200, pdf: S.pdf } : ok({}, 404); if (part === 'later') return ok({ ok: true });
    if (part === 'send') { if (S.change && S.change(j)) { j.seen += 'x'; j.asks = [...j.asks, { ask: 'Do you have a valid driver license?', kind: 'yesno', options: ['Yes', 'No'] }]; return ok({ ok: false, reason: 'changed', job: card(j) }); } if (body.seen !== j.seen) return ok({ ok: false, reason: 'changed', job: card(j) }); j.state = 'sending'; j.sentAt = Date.now(); return ok({ ok: true }); }
    return ok({}, 404);
  };
  return S;
}
