// demo_replies.mjs (01-01): the person's address for applications, in the demo only. A stand-in for our mailbox with its own calls, names and words (mail, mail/open, mail/confirm, mail/choose .., replies: assets/apply-calls.js).
// Made-up companies write back a little after an application went out with that address. No email is received, sent or passed on; what would be passed on stands under "Their emails" in the demo strip.
export const DOMAIN = 'apply.atshack.com', CODE = '482913';
const SEC = 1000, WHO = [['Dana Reed', 'we liked your resume and would like to talk with you'], ['Marcus Hill', ''], ['Priya Shah', ''], ['Owen Clarke', ''], ['Lena Ortiz', '']];
const TEXT = {
  received: (j, n) => ['We received your application', `Hi ${n}, thank you for applying for ${j.title}. We read every application and write back within two weeks.`],
  interview: (j, n) => [`Interview for ${j.title}`, `Hi ${n}, we liked your resume and would like to talk with you. Are you free on Tuesday or Wednesday afternoon? The call takes about 20 minutes.`],
  question: (j, n) => [`A question about your application`, `Hi ${n}, thank you for applying for ${j.title}. Which days of the week can you work? A short answer is enough.`],
  no: (j, n) => [`Your application for ${j.title}`, `Hi ${n}, thank you for your interest in ${j.company}. We decided to go on with other people this time. We wish you the best in your search.`],
};
/** what comes back for the first, second .. application, and how many seconds later */
const PLAN = [[['received', 6], ['interview', 20]], [['no', 14]], [['received', 8]], [], [['received', 9]], [], [['no', 16]], [['received', 7]], [], [['interview', 18]]];
/** S: the apply stub of this person. o: { email: their normal email, first, last } */
export function demoReplies(S, o) {
  const M = { inbox: '', confirm: '', state: 'off', use: 'own', address: '', agreed: 0, gmail: { state: 'off' }, jobs: new Map(), until: 0 }, old = S.answer; let me = null;
  const names = () => { const p = me && me.profile || {}; return [p.firstName || o.first, p.lastName || o.last]; }, slug = (t) => String(t).toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
  const offer = (a = names()) => a.map(slug).filter(Boolean).join('.') + '@' + DOMAIN, card = () => ({ ok: true, state: M.state, address: M.address, offer: M.address || offer(), inbox: M.inbox, confirm: M.confirm, until: M.until, use: M.use, direct: false, spam: false, gmail: { ...M.gmail }, notes: [], codes: [], asks: [], facts: false });
  /** the address on the next application, '' when companies reply to the person's own email */
  M.at = () => (M.state === 'on' && M.use === 'own' ? M.address : M.use === 'gmail' && M.gmail.state === 'working' ? M.gmail.address : '');
  /** an application went out with that address */
  M.sent = (j, plan) => { if (!j.address || M.jobs.has(j.id)) return; const k = M.jobs.size, who = WHO[k % WHO.length][0], n = names()[0], domain = slug(j.company) + '.example'; M.jobs.set(j.id, { id: j.id, title: j.title, company: j.company, place: j.place || '', sentAt: j.at, mails: (plan || PLAN[k % PLAN.length]).map(([kind, s], i) => { const [subject, first] = TEXT[kind](j, n); return { id: j.id + ':' + i, kind, name: who, domain, subject, first, at: j.at + s * SEC }; }) }); };
  /** the person after a week: the address is on, and what came back stands beside what the list says */
  M.week = (cards) => { Object.assign(M, { state: 'on', address: offer(), inbox: o.email }); const H = 3600, D = 24 * H; cards.sort((a, b) => a.at - b.at).forEach((c, i) => M.sent({ ...c, address: M.address }, c.as.status === 'interview' ? [['received', 2 * H], ['interview', 4 * D]] : c.as.status === 'rejected' ? [['no', 3 * D]] : /^They asked/.test(c.as.notes || '') ? [['received', H], ['question', 3 * D]] : i % 2 ? [['received', 3 * H]] : [])); return M; };
  const row = (r) => { const mails = r.mails.filter((m) => m.at <= Date.now()), says = mails.filter((m) => m.kind !== 'received').at(-1), got = mails.find((m) => m.kind === 'received'); return { id: r.id, title: r.title, company: r.company, place: r.place, sentAt: r.sentAt, status: says ? says.kind : 'nothing', statusBy: says ? 'mail' : '', statusAt: says ? says.at : 0, receivedAt: got ? got.at : 0, mails: mails.slice(-10).map(({ id, ...m }) => m) }; };
  /** what would stand in their normal inbox by now: our code, and each reply as it is passed on */
  M.box = () => { const all = [...M.jobs.values()].flatMap((r) => r.mails).filter((m) => m.at <= Date.now()).sort((a, b) => b.at - a.at).map((m) => ({ id: 'reply' + slug(m.id), from: `${m.name} (${m.domain}) via ATSHack`, subject: m.subject, text: m.first + '\n\n' + m.name, when: 'Passed on by ATSHack' })); return M.agreed ? [...all, { id: 'replycode', from: 'ATSHack', subject: 'Your ATSHack code: ' + CODE, text: `Your code is ${CODE}. It works for 30 minutes.\n\nType it where you chose your ATSHack inbox. After that, replies to your applications come to this email.`, when: 'After they chose the ATSHack inbox' }] : all; };
  const post = {
    open: (b) => { if (b.agree !== true) return { ok: false, reason: 'agree' }; if (!/^\S+@\S+\.\S+$/.test(b.mail || '')) return { ok: false, reason: 'inbox' }; if (!b.first || !b.last) return { ok: false, reason: 'name' }; if (!M.address) M.address = offer([b.first, b.last]); M.confirm = b.mail; M.agreed = Date.now(); if (M.state === 'off') M.state = 'new'; return card(); },
    confirm: (b) => { if (!M.confirm) return { ok: false, reason: 'gone' }; if (Date.now() - M.agreed > 18e5) return { ok: false, reason: 'late' }; if (String(b.code) !== CODE) return { ok: false, reason: 'wrong' }; M.inbox = M.confirm; M.confirm = ''; M.state = 'on'; M.use = 'own'; return card(); },
    gmail: (b) => { const m = /^([^@+]+)(?:\+[^@]*)?@(gmail|googlemail)\.com$/i.exec(b.mail || ''); if (b.agree !== true) return { ok: false, reason: 'agree' }; if (!m) return { ok: false, reason: 'not-gmail' }; const tag = `${m[1]}+jobs@${m[2]}.com`.toLowerCase(); M.use = 'gmail'; M.gmail = { state: 'waiting', address: tag, forwardTo: 'in.3f9c27d1a8e4@' + DOMAIN, search: `to:(${tag})`, at: Date.now() }; return card(); },
    check: () => { M.gmail.testAt = Date.now(); return card(); }, choose: (b) => { M.use = b.use === 'gmail' ? 'gmail' : 'own'; return card(); }, direct: card, facts: card, again: card, answer: card,
    end: () => { if (M.state === 'on') { M.state = 'ending'; M.until = Date.now() + 180 * 864e5; } else { M.state = 'off'; M.confirm = ''; M.gmail = { state: 'off' }; M.use = 'own'; } return card(); }, back: () => { if (M.state === 'ending') { M.state = 'on'; M.until = 0; } return card(); },
  };
  S.mail = M; S.answer = async (method, path, body) => {
    const [what, part] = path.split('?')[0].split('/'), ok = (b) => ({ status: 200, body: b });
    if (M.gmail.state === 'waiting' && Date.now() - M.gmail.at > 12 * SEC) Object.assign(M.gmail, { state: 'confirm', google: { code: '715 204 638', link: '', at: Date.now() } }); if (M.gmail.testAt && Date.now() - M.gmail.testAt > 6 * SEC) Object.assign(M.gmail, { state: 'working', working: Date.now() });
    if (what === 'mail') return ok(method === 'GET' ? part === 'address' ? { ok: true, use: M.use, address: M.at(), tracked: !!M.at() } : card() : post[part] ? post[part](body || {}) : { ok: false, reason: 'path' });
    if (what === 'replies') { await old('GET', 'jobs'); for (const j of S.jobs.values()) if (j.state === 'sent' && j.packet && j.packet.profile.email === M.at() && M.at()) M.sent({ id: j.id, title: j.title, company: j.company, place: j.place, at: j.at, address: M.at() }); return ok({ ok: true, jobs: [...M.jobs.values()].map(row) }); }
    const a = await old(method, path, body); if (what === 'status' && a.body && a.body.on) a.body.mail = true; if (what === 'me') me = method === 'GET' ? a.body.me : body && body.me || null; return a;
  };
  return M;
}
