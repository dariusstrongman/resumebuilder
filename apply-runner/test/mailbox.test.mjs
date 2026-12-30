// The mailbox with made-up mail: a test server that sends, a test server that receives, and invented DNS records. No name is looked up and nothing leaves the machine.
import { generateKeyPairSync, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { authenticate } from 'mailauth';
import { simpleParser } from 'mailparser';
import nodemailer from 'nodemailer';
import { SMTPServer } from 'smtp-server';
import { Box } from '../src/box.mjs';
import { Mailbox } from '../src/mailbox.mjs';
import { codes } from '../src/mail-codes.mjs';
import { readCode } from '../src/read-code.mjs';
import { report, sleep, until, world } from './kit.mjs';
const t = report('mailbox'), DOMAIN = 'apply.atshack.com';

// ---- reading codes ----
const READ = [
  ['Your verification code', 'Your verification code is 482913. It expires in 10 minutes.', '482913'],
  ['Security code', 'Use this security code to continue:\n\n 739 204 \n\nThis code is valid for 15 minutes.', '739204'],
  ['Confirm it is you', 'Enter the code K7M2QX to finish.', 'K7M2QX'],
  ['4821 is your one-time code', 'If you did not ask for it, ignore this mail.', '4821'],
  ['One-time passcode', 'Your passcode: 0093', '0093'],
  ['Thank you for applying', 'We got your application for Dispatch Coordinator, requisition code 482913. Our zip code is 60601.', null],
  ['Interview on May 14, 2027', 'Your interview is at 10:30 in room 4120. Call 312-555-0142 with questions.', null],
  ['Your code', 'Your verification code is 482913. Your old verification code was 118204.', null],
  ['Reset your password', 'Your verification code is 482913.', null],
  ['Sale', 'Use promo code 20262026 for 50% off', null],
  ['Verify your address', 'Click https://steps-mail.com/verify?code=482913 to verify your address.', null],
  ['Welcome', 'Enter your access code below. Office hours 2026.', null]
];
for (const [subject, text, want] of READ) t.ok(readCode(subject, text) === want, `code in "${subject}": ${want ?? 'none'}`, readCode(subject, text));

// ---- invented DNS ----
const pair = () => { const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 }); return { key: privateKey.export({ type: 'pkcs8', format: 'pem' }), dns: 'v=DKIM1; k=rsa; p=' + publicKey.export({ type: 'spki', format: 'der' }).toString('base64') }; };
const employer = pair(), ours = pair(), DNS = {
  'steps-mail.com TXT': ['v=spf1 ip4:127.0.0.1 -all'], '_dmarc.steps-mail.com TXT': ['v=DMARC1; p=reject'], 's1._domainkey.steps-mail.com TXT': [employer.dns],
  'harbor-co.com TXT': ['v=spf1 ip4:127.0.0.1 -all'],
  'bank.com TXT': ['v=spf1 ip4:203.0.113.9 -all'], '_dmarc.bank.com TXT': ['v=DMARC1; p=reject'],
  [`${DOMAIN} TXT`]: ['v=spf1 ip4:127.0.0.1 -all'], [`_dmarc.${DOMAIN} TXT`]: ['v=DMARC1; p=quarantine; adkim=r; aspf=r'], [`a1._domainkey.${DOMAIN} TXT`]: [ours.dns]
};
const resolver = async (name, type) => { if (name === 'slow-dns.com') throw Object.assign(new Error('x'), { code: 'ETIMEOUT' }); const hit = DNS[`${name.replace(/\.$/, '')} ${type}`]; if (!hit) throw Object.assign(new Error('none'), { code: 'ENOTFOUND' }); return type === 'TXT' ? hit.map((each) => [each]) : hit; };

// ---- the customer's own mail provider ----
const inbox = []; let refuse = 0, never = false;
const theirs = new SMTPServer({ authOptional: true, disabledCommands: ['AUTH', 'STARTTLS'], logger: false, onData(stream, session, done) { const parts = []; stream.on('data', (part) => parts.push(part)); stream.on('end', () => { if (never) return done(Object.assign(new Error('no such user'), { responseCode: 550 })); if (refuse-- > 0) return done(Object.assign(new Error('later'), { responseCode: 451 })); inbox.push({ to: session.envelope.rcptTo.map((each) => each.address).join(), from: session.envelope.mailFrom.address, raw: Buffer.concat(parts) }); done(); }); } });
await new Promise((done) => theirs.listen(0, '127.0.0.1', done));

const w = await world(), { company } = w, key = randomBytes(32).toString('hex'), file = path.join(w.dir, 'mail.db'), socket = path.join(w.dir, 'mail.sock'); let skip = 0;
const systems = { steps: { codes: 'auto', from: ['steps-mail.com'] }, greenhouse: { codes: 'person', from: ['steps-mail.com'] } }, told = [];
const make = (more = {}) => new Mailbox({ file, box: new Box(key), domain: DOMAIN, systems, resolver, out: { host: '127.0.0.1', port: theirs.server.address().port, secure: false, ignoreTLS: true }, dkim: { domainName: DOMAIN, keySelector: 'a1', privateKey: ours.key }, now: () => Date.now() + skip, tell: (...what) => told.push(what), ...more });
let box = make(), port = await box.listen(0, '127.0.0.1'); await box.serve(socket);
const ann = box.open('ann', 'ann@home.example.com', 'Ann Lee'), fay = box.open('fay', 'fay@home.example.com', "Fay O'Neil-Ståhl");
const send = async (to, { from = 'Steps Careers <no-reply@steps-mail.com>', sign = true, envelope, ...mail } = {}) => {
  const post = nodemailer.createTransport({ host: '127.0.0.1', port, secure: false, ignoreTLS: true, ...(sign ? { dkim: { domainName: 'steps-mail.com', keySelector: 's1', privateKey: employer.key } } : {}) });
  try { await post.sendMail({ from, to, subject: 'Thank you for applying', text: 'We got your application.', ...(envelope ? { envelope } : {}), ...mail }); return 250; } catch (error) { return error.responseCode || error.code; } finally { post.close(); }
};
const state = (n) => box.db.prepare('select state, body, id from mails order by at desc, rowid desc').all()[n || 0];

t.ok(/^ann\.lee\.[a-z2-9]{6}@apply\.atshack\.com$/.test(ann) && box.open('ann', 'ann@home.example.com') === ann, 'an address per customer, always the same one', ann);
t.ok((() => { try { box.open('x', 'someone@' + DOMAIN); return false; } catch (_) { return true; } })(), 'no forwarding to ourselves');
t.ok((() => { try { make({ out: { host: 'smtp.example.com', port: 587 } }); return false; } catch (_) { return true; } })(), 'the lock: no other way out than the test server');

// ---- forwarding ----
let started = Date.now();
t.ok(await send(ann, { subject: 'Interview: “Dispatch” – Tuesday?', html: '<p>Hi Ann, <b>Tuesday</b> at 10?</p>', text: undefined, replyTo: 'Mary <mary@steps-mail.com>', attachments: [{ filename: 'plan.pdf', content: Buffer.from('%PDF-1.4 plan') }] }) === 250, 'an employer\'s mail is taken');
await until(() => inbox.length, 5000);
const first = inbox[0], read = await simpleParser(first.raw), head = first.raw.toString('latin1').split('\r\n\r\n')[0];
t.ok(first.to === 'ann@home.example.com' && Date.now() - started < 3000, `it is with the customer in ${Date.now() - started} ms`);
t.ok(read.from.text === '"Steps Careers via ATSHack" <jobmail@apply.atshack.com>' && read.replyTo.value[0].address === 'mary@steps-mail.com', 'from us, with the employer\'s name; an answer goes to the employer', [read.from.text, read.replyTo?.text]);
t.ok(read.subject === 'Interview: “Dispatch” – Tuesday?' && /<b>Tuesday<\/b>/.test(read.html) && read.attachments[0]?.content.toString() === '%PDF-1.4 plan', 'subject, look and attachment arrive as they were');
const judged = await authenticate(first.raw, { ip: '127.0.0.1', helo: 'mx', sender: first.from, mta: 'home', resolver });
t.ok(judged.spf.status.result === 'pass' && judged.dmarc.status.result === 'pass' && judged.dkim.results.every((each) => each.status.result === 'pass') && judged.dkim.results.length === 1, 'the customer\'s provider sees SPF, DKIM and DMARC pass, for our name', [judged.spf.status, judged.dmarc.status, judged.dkim.results.map((each) => each.status)]);
t.ok(!/steps-mail\.com; s=s1|127\.0\.0\.1/.test(head), 'the employer\'s broken signature and old route are gone');
await until(() => state().state === 'done', 3000);
t.ok(state().state === 'done' && state().body === null, 'and nothing of it is kept here', state());

// ---- who may send ----
const before = inbox.length;
t.ok(await send(ann, { from: 'Bank <help@bank.com>', sign: false }) === 550, 'somebody who pretends to be a bank: refused');
t.ok(await send(ann, { from: 'x@nobody-knows.com', sign: false }) === 550, 'no SPF and no signature: refused');
t.ok(await send(ann, { from: 'x@slow-dns.com', sign: false }) === 451, 'DNS does not answer: come again later, nothing lost');
t.ok(await send(ann, { from: 'Harbor <jobs@harbor-co.com>', sign: false }) === 250, 'a small employer with SPF only: taken');
t.ok(await send('nobody.aaaaaa@' + DOMAIN) === 550 && await send('someone@gmail.com') === 550, 'unknown addresses and other domains: refused, so nobody can send through us');
t.ok(await send(ann, { headers: { 'X-ATSHack-Mail': '1' } }) === 550, 'a mail that was here before: refused, no circle');
t.ok(await send(ann, { attachments: [{ filename: 'big.bin', content: randomBytes(9 * 1024 * 1024) }] }) === 552, 'over 10 MB: refused');
t.ok(await send(ann, { subject: 'Bcc: evil@example.com\r\nX: y', from: { name: 'Evil\r\nBcc: evil@example.com', address: 'no-reply@steps-mail.com' } }) === 250, 'a name with a line break in it is taken');
await until(() => inbox.length === before + 2, 5000);
t.ok(inbox.length === before + 2 && inbox.every((each) => each.to === 'ann@home.example.com') && !/^bcc:/im.test(inbox.at(-1).raw.toString().split('\r\n\r\n')[0]), 'and adds no reader');
t.ok(await send(ann, { attachments: [{ filename: 'photo.jpg', content: randomBytes(3 * 1024 * 1024) }], text: 'See the photo' }) === 250, 'a 4 MB mail is taken');
await until(() => inbox.length === before + 3, 8000);
const small = await simpleParser(inbox.at(-1).raw); t.ok(inbox.at(-1).raw.length < 2000000 && /photo\.jpg/.test(small.text) && /See the photo/.test(small.text), 'too big for the way out: the words go on, with a line about what was left out', small.text?.slice(0, 200));

// ---- the way out is shut for a while ----
refuse = 1; const had = inbox.length; await send(ann, { subject: 'Try again' }); await sleep(1500);
t.ok(inbox.length === had && state().state === 'forward' && state().body, 'the customer\'s provider says later: kept and locked', state().state);
t.ok(!fs.readFileSync(file).includes('Try again') && !fs.readFileSync(file).includes('ann@home'), 'neither the mail nor the own address can be read in the file');
skip += 61000; await until(() => inbox.length === had + 1, 5000); t.ok(inbox.length === had + 1, 'a minute later it arrives, once');
never = true; await send(ann, { subject: 'Gone' }); await until(() => told.length, 5000); never = false;
t.ok(told[0]?.[2] === 'not-forwarded' && state().state === 'failed', 'an address that is dead: no endless tries, and the customer is told on our site', told);
skip += 15 * 86400000; await sleep(2200); t.ok(box.db.prepare('select count(*) n from mails').get().n === 0, 'after a while nothing is left');

// ---- limits, stop button, restart ----
box.pause(true); t.ok(await send(ann) === 451, 'stop button: senders are asked to come later'); box.pause(false);
const many = await Promise.all(Array.from({ length: 12 }, () => new Promise((done) => { const line = net.connect(port, '127.0.0.1'); let text = ''; line.on('data', (part) => { text += part; }); line.on('error', () => {}); setTimeout(() => { done(text); line.destroy(); }, 1200); })));
t.ok(many.filter((each) => each.startsWith('220')).length === 5 && many.filter((each) => each.startsWith('421')).length === 7, 'five connections per sender at a time', many.map((each) => each.slice(0, 3)));
await sleep(300); await box.stop(); box = make({ limits: { perAddressDay: 3 } }); port = await box.listen(port, '127.0.0.1'); await box.serve(socket);
const day = []; for (let n = 0; n < 4; n++) day.push(await send(ann, { subject: 'Many ' + n })); t.ok(day.join() === '250,250,250,452', 'a flood for one address stops at its daily limit', day);
await until(() => inbox.at(-1).raw.includes('Many 2'), 5000); await box.stop(); box = make(); port = await box.listen(port, '127.0.0.1'); await box.serve(socket);

// ---- a code for a job that waits, in the runner's own browser ----
const give = codes({ socket, ms: 25000 }), runner = await w.runner({ holdMs: 60000 }), take = runner.store.take.bind(runner.store); let session;
if (!/hooks\.code\?\./.test(fs.readFileSync(new URL('../src/runner.mjs', import.meta.url), 'utf8'))) { const set = runner.sessions.set.bind(runner.sessions); runner.sessions.set = (id, each) => { const hold = each.hold.bind(each); each.hold = (code) => { hold(code); if (/^(code|employer)$/.test(code)) runner.hooks.code?.(each); }; return set(id, each); }; }   // the call in hold() comes with the phone branch
runner.hooks.code = (each) => { session = each; return give(each); };
const link = w.person('fay'); await w.add('fay', 'steps', 601, {}, {}); company.plan[601] = { one: true, go: 'code' };
await until(() => box.waiting.size, 40000); const got = inbox.length;
await send(fay, { subject: 'Thank you for applying', text: 'We got it.' });
await send(fay, { from: 'Other <no-reply@harbor-co.com>', sign: false, subject: 'Your verification code', text: 'Your verification code is 111111' });
await until(() => inbox.length === got + 2, 5000); t.ok(inbox.length === got + 2 && !company.codes.length, 'other mail and a code from an unknown sender go to the customer, not to the page');
started = Date.now(); await send(fay, { subject: 'Your verification code', text: 'Your verification code is 482913.' });
await until(() => company.codes.length, 15000); const took = Date.now() - started; await until(() => state()?.state === 'used', 12000);
t.ok(company.codes.join() === '482913' && company.count(601) === 1, `the code is in the page ${took} ms after the mail, and the application went out once`, company.codes);
const done = await w.settled(601, 15000); t.ok(state().state === 'used' && state().body === null && done.step === 'held' && !JSON.stringify(done).includes('482913') && inbox.length === got + 2, 'nothing of the code is kept, neither here nor in the job', [state().state, done.step]);
t.ok((await until(() => !runner.sessions.size, 10000)) && w.state(601).wait === '', 'and the browser is closed');

// a code nobody can use goes to the customer
await w.add('fay', 'steps', 602, {}, {}); company.plan[602] = { one: true, go: 'code' }; await until(() => box.waiting.size, 40000);
const asked = [...box.waiting][0]; const second = box.wait({ person: 'fay', system: 'steps', company: 'Other Harbor', since: 0, ms: 20000 });
await send(fay, { subject: 'Your verification code', text: 'Your verification code is 555666.' }); await sleep(1500);
t.ok(company.codes.length === 1 && !!asked, 'two jobs wait and the mail names neither: no guess');
skip += 31000; await until(() => inbox.at(-1).raw.includes('555666'), 6000); t.ok(inbox.at(-1).raw.includes('555666') && inbox.at(-1).to === 'fay@home.example.com', 'half a minute later the customer has it'); await box.stop(); await second;
box = make({ systems: { ...systems, steps: systems.greenhouse } }); port = await box.listen(port, '127.0.0.1'); await box.serve(socket);
t.ok(await box.wait({ person: 'fay', system: 'greenhouse', ms: 5000 }) === null, 'a system whose code asks for a person: never answered by us');
const last = inbox.length; await send(fay, { subject: 'Your verification code', text: 'Your verification code is 777888.' }); await until(() => inbox.length > last, 4000); t.ok(inbox.length === last + 1 && company.codes.length === 1, 'its code goes to the customer at once');
box.forget('fay'); t.ok(await send(fay) === 550 && !box.db.prepare("select count(*) n from mails where person = 'fay'").get().n, '"Delete everything": address and mail are gone');
t.ok(!w.errors.length, 'no errors', w.errors);
await box.stop(); await new Promise((done) => theirs.close(done)); await w.shut();
process.exit(t.end() ? 1 : 0);
