import http from 'node:http';

// The runner's side of the mailbox: a job stands at a code page, the mailbox has the mail, and the code goes into the page. Nothing of it is written down.
// Not done here, on purpose: codes that ask if a person is there (mail-systems.json says "person"), a page the customer is already looking at, and any button that sends the application.
const ask = (socket, path, body) => new Promise((done) => {
  const request = http.request({ socketPath: socket, path, method: 'POST' }, (reply) => { let text = ''; reply.on('data', (part) => { text += part; }); reply.on('end', () => { try { done(JSON.parse(text)); } catch (_) { done(null); } }); });
  request.on('error', () => done(null)); request.end(JSON.stringify(body));
});
const FIELDS = 'input[autocomplete="one-time-code"], input[name*="code" i], input[id*="code" i], input[name*="otp" i], input[id*="otp" i]';

export const codes = ({ socket, ms = 120000 }) => async (session) => {
  if (session.mailAsked) return;   // one code per job. A second page that wants one is for the person
  session.mailAsked = true;
  const { job } = session, got = await ask(socket, '/wait', { person: session.held.row.person, system: job.site.id, company: job.company, since: Date.now() - 90000, ms });
  if (!got) return;
  const ok = await session.inTurn(() => enter(session, got.code)).catch(() => false);
  await ask(socket, '/used', { id: got.id, ok: ok === true });
};

// mails that could not be passed on, for the person's own page: who sent it and when, never what is in it
export const notes = ({ socket }) => async (person) => (await ask(socket, '/notes', { person })) || [];

async function enter(session, code) {
  const { page, job } = session;
  if (!page || !session.holding || session.live?.on || new URL(page.url()).hostname !== job.site.host) return false;
  const all = page.locator(FIELDS), fields = [];
  for (const each of await all.all()) if (await each.isVisible() && await each.isEditable() && !/zip|postal|country|area|promo|referral/i.test(`${await each.getAttribute('name')} ${await each.getAttribute('id')}`)) fields.push(each);
  const single = fields.length === 1, split = fields.length === code.length && fields.length > 1;
  if (!single && !split) return false;
  const form = page.locator('form').filter({ has: fields[0] }), button = form.locator('button:not([type="button"]):visible, input[type="submit"]:visible');
  if (await form.count() !== 1 || await button.count() !== 1) return false;
  const says = (await button.innerText().catch(() => '')) || await button.getAttribute('value') || '';
  if (!/^\s*(verify|confirm|continue|next|enter|ok)\b/i.test(says)) return false;   // "Submit application" is a send, and a send needs the gate
  if (single) await fields[0].fill(code); else for (let n = 0; n < code.length; n++) await fields[n].fill(code[n]);
  await button.click();
  const gone = await fields[0].waitFor({ state: 'hidden', timeout: 10000 }).then(() => true, () => false);
  // the application was in before, and the page is through: nothing left for the person. After a refused code the page stays open for them
  if (gone && /^(held|needs)$/.test(job.step) && session.holding) setTimeout(() => session.finishLive().catch(() => {}), 0);
  return gone;
}
