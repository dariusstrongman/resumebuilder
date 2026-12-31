// The mailbox under people who mean harm, broken programs and bad days. Made-up mail and invented DNS only; nothing leaves the machine.
import { generateKeyPairSync, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { simpleParser } from 'mailparser';
import nodemailer from 'nodemailer';
import { SMTPServer } from 'smtp-server';
import { Box } from '../src/box.mjs';
import { Mailbox } from '../src/mailbox.mjs';
const sleep = (ms) => new Promise((done) => setTimeout(done, ms)), until = async (test, ms = 6000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(50)) { const now = await test(); if (now) return now; } return null; };
let good = 0, bad = 0; const ok = (test, what, more) => { if (test) good++; else bad++; console.log(`  ${test ? 'ok  ' : 'FAIL'} ${what}${test || more === undefined ? '' : ' ' + JSON.stringify(more).slice(0, 900)}`); };
const DOMAIN = 'apply.atshack.com', MIN = 60000, DAY = 1440 * MIN, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hard-')), file = path.join(dir, 'mail.db'), stopFile = path.join(dir, 'STOP');
const pair = () => { const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 }); return { key: privateKey.export({ type: 'pkcs8', format: 'pem' }), dns: 'v=DKIM1; k=rsa; p=' + publicKey.export({ type: 'spki', format: 'der' }).toString('base64') }; };
const steps = pair(), evil = pair(), DNS = {
  'steps-mail.com TXT': ['v=spf1 ip4:127.0.0.1 -all'], '_dmarc.steps-mail.com TXT': ['v=DMARC1; p=reject'], 's1._domainkey.steps-mail.com TXT': [steps.dns],
  'evil.com TXT': ['v=spf1 ip4:127.0.0.1 -all'], '_dmarc.evil.com TXT': ['v=DMARC1; p=none'], 's1._domainkey.evil.com TXT': [evil.dns],
  'harbor-co.com TXT': ['v=spf1 ip4:203.0.113.9 -all'], 'xn--stps-mail-g7a.com TXT': ['v=spf1 ip4:127.0.0.1 -all'], 'home.example.com TXT': ['v=spf1 ip4:127.0.0.1 -all'], 'mx.home.example.com TXT': ['v=spf1 ip4:127.0.0.1 -all']
};
let looked = 0; const resolver = async (name, type) => { looked++; const hit = DNS[`${name.replace(/\.$/, '')} ${type}`]; if (!hit) throw Object.assign(new Error('none'), { code: 'ENOTFOUND' }); return type === 'TXT' ? hit.map((each) => [each]) : hit; };
// the customer's provider. "say" may refuse at the reader or at the content
const inbox = []; let say = () => null;
const theirs = new SMTPServer({ authOptional: true, disabledCommands: ['STARTTLS'], logger: false, size: 20e6, onAuth: (auth, session, done) => done(Object.assign(new Error('bad password'), { responseCode: 535 })),
  onMailFrom: (address, session, done) => done(say('from') || null), onRcptTo: (address, session, done) => done(say('to', address.address) || null),
  onData(stream, session, done) { const parts = []; stream.on('data', (part) => parts.push(part)); stream.on('end', () => { const raw = Buffer.concat(parts), no = say('data', raw); if (no) return done(no); inbox.push({ to: session.envelope.rcptTo.map((each) => each.address).join(), from: session.envelope.mailFrom.address, raw }); done(); }); } });
await new Promise((done) => theirs.listen(0, '127.0.0.1', done));
const refuse = (code) => Object.assign(new Error('no'), { responseCode: code });
const key = randomBytes(32).toString('hex'), told = [], trouble = []; let skip = 0, box, port;
const systems = { steps: { codes: 'auto', from: ['steps-mail.com'] }, greenhouse: { codes: 'person', from: ['steps-mail.com'] } };
const open = async (more = {}) => { box = new Mailbox({ file, stopFile, box: new Box(key), domain: DOMAIN, systems, resolver, out: { host: '127.0.0.1', port: theirs.server.address().port, secure: false, ignoreTLS: true }, now: () => Date.now() + skip, tell: (...what) => told.push(what), ...more }); box.trouble = (error) => trouble.push(error.responseCode || error.code); port = await box.listen(port || 0, '127.0.0.1'); };
await open();
const ann = box.open('ann', 'ann@home.example.com', 'Ann Lee'), bob = box.open('bob', 'bob@home.example.com', 'Bob Ray');
const send = async (to, { from = 'Steps Careers <no-reply@steps-mail.com>', by = 'steps-mail.com', key: own = steps.key, sign = true, ...mail } = {}) => {
  const post = nodemailer.createTransport({ host: '127.0.0.1', port, secure: false, ignoreTLS: true, ...(sign ? { dkim: { domainName: by, keySelector: 's1', privateKey: own } } : {}) });
  try { await post.sendMail({ from, to, subject: 'Thank you for applying', text: 'We got your application.', ...mail }); return 250; } catch (error) { return error.responseCode || error.code; } finally { post.close(); }
};
// speaks SMTP itself, for mails no proper program would send. Returns the last answer's number
const talk = (lines, { data, helo = 'mx.home.example.com' } = {}) => new Promise((done) => {
  const line = net.connect(port, '127.0.0.1'), todo = [`EHLO ${helo}`, ...lines, ...(data === undefined ? [] : ['DATA', null])]; let text = '', last = 0;
  line.setTimeout(20000, () => line.destroy()); line.on('error', () => {}); line.on('close', () => done(last));
  let over = false; line.on('data', (part) => { if (over) return; text += part; if (!/^\d{3} [^\n]*\r\n$/m.test(text)) return; last = +text.match(/^(\d{3}) [^\n]*\r\n$/m)[1]; text = ''; const next = todo.shift(); if (last >= 400 || next === undefined) { over = true; return line.end('QUIT\r\n'); } if (next === null) line.write(Buffer.concat([Buffer.isBuffer(data) ? data : Buffer.from(data, 'latin1'), Buffer.from('\r\n.\r\n')])); else line.write(next + '\r\n'); });
});
const from = (address) => `MAIL FROM:<${address}>`, to = (address) => `RCPT TO:<${address}>`, last = () => box.db.prepare('select * from mails order by at desc, rowid desc').get();
const CODE = { subject: 'Your verification code' }, code = (n, company = '') => ({ ...CODE, text: `${company ? company + ': ' : ''}Your verification code is ${n}.` });

// ---- somebody pretends ----
ok(await send(ann, { ...code(111222), by: 'evil.com', key: evil.key, envelope: { from: 'x@evil.com', to: ann } }) === 550, 'a code "from" the job site, signed by somebody else: refused, the real one has DMARC');
let waits = box.wait({ person: 'ann', system: 'steps', company: 'Harbor', since: box.now() - 90000, ms: 4000 }), had = inbox.length;
await send(ann, { ...code(111333), from: 'Steps Careers <no-reply@evil.com>', by: 'evil.com', key: evil.key, envelope: { from: 'x@evil.com', to: ann } });
await send(ann, { ...code(111444), from: 'Steps Careers <no-reply@steps-mail.com.evil.com>', by: 'evil.com', key: evil.key, envelope: { from: 'x@evil.com', to: ann } });
await send(ann, { ...code(111555), from: 'Steps <no-reply@xn--stps-mail-g7a.com>', sign: false, envelope: { from: 'x@xn--stps-mail-g7a.com', to: ann } });
ok(await waits === null && await until(() => inbox.length >= had + 2), 'names that look alike never give a code to a job. They go to the customer like any other mail');
had = inbox.length; await send(ann, { from: 'Harbor Hiring <jobs@harbor-co.com>', by: 'evil.com', key: evil.key, envelope: { from: 'x@evil.com', to: ann }, subject: 'Pay for your badge' }); await until(() => inbox.length > had);
ok(/^from: "Harbor Hiring \(sent by evil\.com\) via ATSHack" <jobmail@/im.test(inbox.at(-1).raw.toString()), 'a company without DMARC, and somebody else sends in its name: the customer reads who it was', inbox.at(-1).raw.toString().slice(0, 300));
had = inbox.length; await send(ann); await until(() => inbox.length > had); ok(/^from: "Steps Careers via ATSHack"/im.test(inbox.at(-1).raw.toString()), 'and a mail that is what it says has no such note');
ok(await talk([from('a@steps-mail.com'), to(ann)], { data: 'From: a@steps-mail.com, b@evil.com\r\nSubject: x\r\n\r\nx' }) === 550 && await talk([from('a@steps-mail.com'), to(ann)], { data: 'Subject: x\r\n\r\nx' }) === 550 && await talk([from('a@evil.com'), to(ann)], { data: 'From: a@evil.com\r\nFrom: ceo@steps-mail.com\r\nSubject: x\r\n\r\nx' }) >= 250, 'two senders or none: refused');

// ---- two customers, one company ----
const asked = [box.wait({ person: 'ann', system: 'steps', company: 'Harbor', since: box.now() - 1000, ms: 8000 }), box.wait({ person: 'bob', system: 'steps', company: 'Harbor', since: box.now() - 1000, ms: 8000 })];
await Promise.all([send(bob, code(222222, 'Harbor')), send(ann, code(333333, 'Harbor'))]); const [a, b] = await Promise.all(asked);
ok(a?.code === '333333' && b?.code === '222222', 'two customers apply at the same company at the same moment: each gets their own code', [a, b]); box.used(a.id, true); box.used(b.id, true);
waits = box.wait({ person: 'ann', system: 'steps', company: 'Harbor', since: box.now() - 1000, ms: 2500 }); had = inbox.length;
await send([ann, bob], code(444444)); ok(await waits === null && await until(() => inbox.length === had + 2) && new Set(inbox.slice(-2).map((each) => each.to)).size === 2, 'one mail to both of them is no code for anybody: each gets it once, by themselves', inbox.slice(had).map((each) => each.to));
ok(!inbox.some((each) => each.to.startsWith('ann') && each.raw.toString().includes(bob) && !each.raw.toString().includes(ann)), 'nobody gets the other one\'s mail');
const two = [box.wait({ person: 'ann', system: 'steps', company: 'Harbor Freight Yard', since: box.now() - 1000, ms: 3000 }), box.wait({ person: 'ann', system: 'steps', company: 'Tacoma Steel', since: box.now() - 1000, ms: 3000 })];
await send(ann, code(454545, 'Tacoma Steel')); const [one, other] = await Promise.all(two); ok(one === null && other?.code === '454545', 'one customer with two open jobs: the company\'s name in the mail decides'); box.used(other.id, true);

// ---- late, twice, wrong ----
await box.wait({ person: 'ann', system: 'steps', company: 'Harbor', since: box.now() - 1000, ms: 300 }); had = inbox.length;
await send(ann, code(555555)); ok(last().state === 'held' && inbox.length === had, 'a code after the job has stopped waiting is kept half a minute'); skip += 31000;
ok(await until(() => inbox.length === had + 1) && inbox.at(-1).raw.includes('555555'), 'then it goes to the customer');
await send(ann, code(565656)); skip += 5000; const early = await box.wait({ person: 'ann', system: 'steps', company: 'Harbor', since: box.now() - 90000, ms: 1000 }); ok(early?.code === '565656', 'a code that was faster than the job is still there for it'); box.used(early.id, true);
await send(ann, code(575757)); skip += 20000; await send(ann, code(585858)); const newest = await box.wait({ person: 'ann', system: 'steps', company: 'Harbor', since: box.now() - 90000, ms: 1000 }); ok(newest?.code === '585858', 'two codes: the newer one counts', newest); box.used(newest.id, true); had = inbox.length;
skip += 31000; ok(await until(() => inbox.slice(had - 1).some((each) => each.raw.includes('575757'))), 'and the older one goes to the customer');
had = inbox.length; waits = box.wait({ person: 'ann', system: 'steps', company: 'Harbor', since: box.now() - 1000, ms: 3000 }); await send(ann, code(595959)); const first = await waits; await send(ann, code(595959)); box.used(first.id, true); skip += 31000;
ok(await until(() => inbox.length === had + 1) && !box.used(first.id, true) && !box.used('nonsense', true), 'the same code twice: one is used, the other goes to the customer; "used" twice changes nothing');
waits = box.wait({ person: 'ann', system: 'steps', company: 'Harbor', since: box.now() - 1000, ms: 3000 }); await send(ann, code(606060)); const wrong = await waits; had = inbox.length; box.used(wrong.id, false); ok(await until(() => inbox.length === had + 1) && inbox.at(-1).raw.includes('606060'), 'the page did not take it: the customer has it at once');
waits = box.wait({ person: 'ann', system: 'steps', company: 'Harbor', since: box.now() - 1000, ms: 3000 }); await send(ann, code(616161)); await waits; had = inbox.length; skip += 61000; ok(await until(() => inbox.length === had + 1), 'the runner died with the code in its hand: a minute later the customer has it');

// ---- huge and broken ----
const parts = (n) => { const list = ['From: a@steps-mail.com', 'Subject: nest', 'MIME-Version: 1.0']; for (let i = 0; i < n; i++) list.push(`Content-Type: multipart/mixed; boundary="b${i}"`, '', `--b${i}`); return list.join('\r\n') + '\r\n\r\nx'; };
const timed = async (data) => { const at = Date.now(); let gap = 0, tick = at; const watch = setInterval(() => { gap = Math.max(gap, Date.now() - tick); tick = Date.now(); }, 20); const said = await talk([from('a@steps-mail.com'), to(ann)], { data }); clearInterval(watch); return [said, Date.now() - at, gap]; };
const HARD = {
  'five thousand parts inside each other': [parts(5000), 550], 'fifty thousand lines above the text': ['From: a@steps-mail.com\r\n' + 'X-A: b\r\n'.repeat(50000) + '\r\nx', 550],
  'two thousand signatures to check': ['From: a@steps-mail.com\r\n' + 'DKIM-Signature: v=1; a=rsa-sha256; d=evil.com; s=s1; h=from; bh=x; b=x\r\n'.repeat(2000) + '\r\nx', 550],
  'a head of one megabyte': ['From: a@steps-mail.com\r\nSubject: ' + 'x'.repeat(1e6) + '\r\n\r\nx', 550], 'nine megabytes in one line': ['From: a@steps-mail.com\r\nSubject: long\r\n\r\n' + 'x'.repeat(9e6), 250],
  'nine megabytes of tags': ['From: a@steps-mail.com\r\nContent-Type: text/html\r\n\r\n' + '<div><a href="'.repeat(640000), 250], 'a hundred parts': [parts(100), 250],
  'bytes that mean nothing': [Buffer.concat([Buffer.from('From: a@steps-mail.com\r\nSubject: '), randomBytes(200), Buffer.from('\r\nContent-Type: text/plain; charset=nonsense\r\nContent-Transfer-Encoding: base64\r\n\r\n'), randomBytes(5000)].map((each) => Buffer.from(each.toString('latin1').replace(/\r?\n\.|\0/g, 'x'), 'latin1'))), 0],
  'a part that never ends': ['From: a@steps-mail.com\r\nContent-Type: multipart/mixed; boundary=b\r\n\r\n--b\r\nContent-Type: application/pdf\r\nContent-Transfer-Encoding: base64\r\n\r\nJVBER', 250]
};
for (const [name, [data, want]] of Object.entries(HARD)) { const [said, ms, gap] = await timed(data); ok((want ? said === want : said > 0) && ms < 8000, `${name}: ${said}, ${ms} ms, others wait ${gap} ms at most`, [said, ms, gap]); }
ok(await until(() => !box.one("select 1 from mails where state = 'forward'"), 20000), 'what was taken is also passed on, broken or not', box.db.prepare('select state, tries from mails').all().slice(-5));
had = inbox.length; ok(await talk([from('a@steps-mail.com'), to(ann)], { data: 'From: a@steps-mail.com\nSubject: bare\n\nBcc: everyone@example.com\nThe words' }) > 0, 'bare line ends');
if (await until(() => inbox.length > had, 4000)) { const mail = await simpleParser(inbox.at(-1).raw); ok(mail.subject === 'bare' && /The words/.test(mail.text) && !mail.bcc, 'the text stays text and does not become part of the head', [mail.subject, mail.text]); } else ok(false, 'bare line ends arrive');
had = inbox.length; await talk([from('a@steps-mail.com'), to(ann)], { data: 'From: a@steps-mail.com\r\nSubject: one\r\n\r\nhello\n.\nMAIL FROM:<ceo@steps-mail.com>\nRCPT TO:<' + ann + '>\nDATA\nFrom: ceo@steps-mail.com\nSubject: smuggled\n\nx' }); await sleep(1500);
ok(inbox.length <= had + 1, 'a second mail hidden behind a bad line end stays inside the first one', inbox.length - had);
ok(await talk([`${from('a@steps-mail.com')} SIZE=99999999`]) === 552, 'a mail that says beforehand that it is too big is not even sent');

// ---- attachments ----
had = inbox.length; await send(ann, { subject: 'Offer', text: 'See the offer', attachments: [{ filename: 'offer.pdf', content: randomBytes(300000) }, { filename: 'plan.exe', content: Buffer.from('MZ') }] }); await until(() => inbox.length > had);
ok((await simpleParser(inbox.at(-1).raw)).attachments.length === 2, 'attachments go on unopened. The customer\'s provider checks them, as with any mail');
say = (at, raw) => at === 'data' && /content-disposition: attachment/i.test(raw.toString('latin1')) ? refuse(552) : null; had = inbox.length; await send(ann, { subject: 'Offer 2', text: 'See the offer', attachments: [{ filename: 'plan.exe', content: Buffer.from('MZ') }] });
ok(await until(() => inbox.length > had) && /Your mail provider did not take/.test((await simpleParser(inbox.at(-1).raw)).text) && /See the offer/.test((await simpleParser(inbox.at(-1).raw)).text), 'the provider refuses an attachment: the words go on, with a line about what is missing'); say = () => null;

// ---- a refused forward, and who is told ----
told.length = 0; say = (at) => at === 'to' ? refuse(550) : null; await send(bob, { subject: 'Secret interview' }); await until(() => told.length); say = () => null;
ok(told.length === 1 && told[0][0] === 'bob' && box.notes('bob')[0]?.sender === 'steps-mail.com' && !box.notes('ann').length && !JSON.stringify(box.notes('bob')).includes('Secret'), 'the customer\'s address is dead: they are told on our site, with the sender and not a word of the mail', [told, box.notes('bob')]);
say = (at) => at === 'from' ? refuse(550) : null; await send(bob, { subject: 'wait' }); await until(() => trouble.length); ok(last().state === 'forward' && told.length === 1, 'our own mail service refuses us: nothing is given up, it waits', [last().state, trouble]); say = () => null;
skip += 61000; ok(await until(() => inbox.at(-1).raw.includes('wait')), 'and goes when the service is back');
// it comes back later, as from a real provider behind a mail service
had = inbox.length; await send(ann, { subject: 'Comes back' }); await until(() => inbox.length > had); const back = inbox.at(-1).from; await until(() => last().state === 'done'); told.length = 0;
const report = `From: mailer@home.example.com\r\nTo: ${back}\r\nSubject: failed\r\nContent-Type: multipart/report; report-type=delivery-status; boundary=b\r\n\r\n--b\r\nContent-Type: message/delivery-status\r\n\r\nAction: failed\r\nStatus: 5.1.1\r\n\r\n--b--`;
ok(/^bounce\.[0-9a-f]{24}@apply\.atshack\.com$/.test(back) && await talk([from(''), to(back)], { data: `From: ann@home.example.com\r\nSubject: Out of office\r\nAuto-Submitted: auto-replied\r\n\r\nI am away` }) === 250 && !told.length && last().state === 'done', 'an out-of-office answer to it is thrown away and answers nobody');
ok(await talk([from('x@evil.com'), to(back)]) === 550 && await talk([from(''), to(`bounce.${'0'.repeat(24)}@${DOMAIN}`)]) === 550 && await talk([from(''), to(back), to(ann)]) === 550, 'that address takes nothing else and from nobody else');
ok(await talk([from(''), to(back)], { data: report }) === 250 && told[0]?.[0] === 'ann' && box.notes('ann').length === 1, 'a real "could not deliver" reaches the customer as a note on our site', told);
ok(inbox.length === had + 1 && await talk([from(''), to(back)], { data: report }) === 550, 'and starts no mail of its own');

// ---- circles ----
had = inbox.length; await send(ann, { subject: 'round' }); await until(() => inbox.length > had); const ring = inbox.at(-1).raw.toString('latin1');
ok(await talk([from('ann@home.example.com'), to(ann)], { data: ring }) === 550, 'the customer\'s own mail sends everything back to us: refused the first time');
const bare = ring.replace(/^X-ATSHack-Mail:.*\r\n/im, '').replace(/^From:.*\r\n/im, 'From: ann@home.example.com\r\n').replace(/^Received:.*(\r\n[ \t].*)*\r\n/gim, '');
ok(await talk([from('ann@home.example.com'), to(ann)], { data: 'Received: from a by b; x\r\n'.repeat(31) + bare }) === 550, 'also without our mark, after thirty stations');

// ---- floods ----
await box.stop(); fs.rmSync(file, { force: true }); for (const each of ['-wal', '-shm']) fs.rmSync(file + each, { force: true }); inbox.length = 0;
await open({ limits: { outDay: 12, outPerson: 5, perAddressDay: 8, perIpHour: 30 } }); const ann2 = box.open('ann', 'ann@home.example.com', 'Ann Lee'), bob2 = box.open('bob', 'bob@home.example.com', 'Bob Ray');
const flood = []; for (let n = 0; n < 10; n++) flood.push(await send(ann2, { subject: 'junk ' + n })); await send(bob2, { subject: 'for bob' });
ok(flood.filter((each) => each === 250).length === 8 && flood.at(-1) === 452, 'a flood for one address stops at eight a day here', flood);
ok(await until(() => inbox.some((each) => each.to.startsWith('bob'))) && inbox.filter((each) => each.to.startsWith('ann')).length === 5, 'and does not use up the day for the others: five of them go, Bob\'s mail goes too', inbox.map((each) => each.to));
skip += DAY + MIN; ok(await until(() => inbox.filter((each) => each.to.startsWith('ann')).length === 8), 'the rest goes the next day, nothing is lost');
const many = []; for (let n = 0; n < 32; n++) many.push(await talk([from('a@steps-mail.com')])); ok(many.at(-1) === 451 && many[0] === 250, 'one sending machine: a limit per hour, and it may come back later', many.slice(-3));
let guess = 0; for (let n = 0; n < 3; n++) guess = await talk([from('a@evil.com'), to(`ann.lee.aaaaa${n}@${DOMAIN}`)]); ok(guess >= 450, 'guessing addresses finds nothing', guess);

// ---- stop, and what is kept ----
skip += 61 * MIN; fs.writeFileSync(stopFile, ''); had = inbox.length; ok(await send(ann2) === 451, 'the stop button for everything also stops the mail: senders come back later'); fs.rmSync(stopFile);
await send(ann2, { subject: 'Personal words', text: 'Your pay is 58,000' }); await until(() => last().state === 'done'); box.db.exec('pragma wal_checkpoint(truncate)');
const disk = () => ['', '-wal'].map((each) => fs.existsSync(file + each) ? fs.readFileSync(file + each, 'latin1') : '').join(''); ok(!/Personal words|58,000|ann@home|ann\.lee|Ann Lee/.test(disk()), 'on the disk: no words, no address of theirs, not even the one we gave them');
ok(last().body === null, 'passed on: the mail itself is gone, the sender\'s domain and the time stay for a week');
say = (at) => at === 'to' ? refuse(451) : null; told.length = 0; await send(ann2, { subject: 'never gets through' }); await sleep(1200); skip += 8 * DAY; ok(await until(() => told.length) && box.notes('ann').length === 1 && last().body === null, 'after a week without success: not dropped in silence, the customer is told'); say = () => null;
skip += 8 * DAY; ok(await until(() => box.one('select count(*) n from mails').n === 0, 5000), 'and a week later nothing at all is left');
await box.stop(); await new Promise((done) => theirs.close(done)); fs.rmSync(dir, { recursive: true, force: true });
console.log(`mailbox, hard: ${good} good, ${bad} bad`); process.exit(bad ? 1 : 0);
