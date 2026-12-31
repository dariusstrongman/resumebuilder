import { DatabaseSync } from 'node:sqlite';
import { randomBytes, randomInt } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import { authenticate } from 'mailauth';
import { simpleParser } from 'mailparser';
import nodemailer from 'nodemailer';
import { SMTPServer } from 'smtp-server';
import { getDomain } from 'tldts';
import { readCode } from './read-code.mjs';

// The mail address each customer gets from us. A code goes to the job that waits for it; everything else goes on to the customer's own mail at once.
// It takes mail for the addresses it knows and for nobody else, and sends mail to one place only: the customer it belongs to.
const MINUTE = 60000, DAY = 86400000, WEEK = 7 * DAY;
const HOLD = MINUTE / 2;          // a code nobody asked for yet waits this long, then it goes to the customer. The runner asks within seconds
const AGAIN = [1, 5, 15, 60, 180, 360, 720, 1440, 1440].map((each) => each * MINUTE);   // tries to forward: about 4 days
export const LIMITS = { size: 10 * 1024 * 1024, perIp: 5, clients: 20, perIpHour: 300, perAddressDay: 100, recipients: 5, outSize: 1900000, outDay: 100, outPerson: 40, head: 256 * 1024, lines: 1000, signatures: 10, parts: 200, hops: 30 };
const MARK = 'X-ATSHack-Mail', OURS = /^(from|sender|reply-to|return-path|dkim-signature|domainkey-signature|authentication-results|received|received-spf|arc-.*|x-atshack-.*|bcc|resent-.*|disposition-notification-to|return-receipt-to|dmarc-filter)$/i;
const no = (code, text) => Object.assign(new Error(text), { responseCode: code });
const domainOf = (address) => String(address || '').toLowerCase().split('@').pop();
const site = (name) => getDomain(name || '', { allowPrivateDomains: true }) || name;   // mail.harbor.com and harbor.com are the same company
const under = (name, parent) => name === parent || name.endsWith('.' + parent);
const word = (text) => /^[\x20-\x7e]*$/.test(text) ? `"${text.replace(/["\\]/g, '')}"` : [...text].reduce((all, each) => { if (Buffer.byteLength(all.at(-1) + each) > 42) all.push(''); all[all.length - 1] += each; return all; }, ['']).map((part) => `=?UTF-8?B?${Buffer.from(part).toString('base64')}?=`).join('\r\n ');

export class Mailbox {
  // out: where mail leaves. This prototype has one exit, a test server on this machine
  // stopFile: while it is there, senders are asked to come later and nothing goes out
  constructor({ file, box, domain, out, stopFile = '', systems = {}, resolver, now = Date.now, limits = {}, tls = {}, sender = 'jobmail', dkim, tell = () => {} }) {
    if (out?.host !== '127.0.0.1') throw new Error('This prototype only sends mail to the test server on this machine');
    Object.assign(this, { stopFile, box, domain, systems, resolver, now, tls, tell, from: `${sender}@${domain}`, limits: { ...LIMITS, ...limits }, waiting: new Set(), offered: new Map(), ips: new Map(), stopped: false });
    this.post = nodemailer.createTransport({ ...out, pool: true, maxConnections: 2, ...(dkim ? { dkim } : {}) });
    this.db = new DatabaseSync(file);
    this.db.exec(`pragma busy_timeout = 10000; pragma journal_mode = wal; pragma synchronous = full; pragma secure_delete = on;
      create table if not exists people (id text primary key, mark text not null unique, address blob not null, mail blob not null);
      create table if not exists mails (id text primary key, person text not null, at integer not null, sender text not null, state text not null, tries integer not null default 0, next_at integer not null default 0, body blob, ended_at integer, small integer not null default 0);
      create index if not exists mails_next on mails (state, next_at);`);
    this.db.prepare("update mails set state = 'forward', next_at = 0 where state in ('held', 'offered')").run();   // after a restart nobody waits any more: the customer gets it
  }
  one(sql, ...values) { return this.db.prepare(sql).get(...values); }
  run(sql, ...values) { return this.db.prepare(sql).run(...values); }
  // ---- people ----
  open(person, mail, name = '') {
    if (!/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[a-z]{2,}$/i.test(mail) || under(domainOf(mail), this.domain)) throw new Error('That is no mail address we can forward to');
    const key = this.box.key('mail', person), had = this.one('select address from people where id = ?', person)?.address, sealed = this.box.seal(key, 'to', mail);
    if (had) { this.run('update people set mail = ? where id = ?', sealed, person); return this.box.open(key, 'address', had); }
    const plain = name.normalize('NFKD').toLowerCase().replace(/[^a-z ]/g, '').trim().split(/ +/).filter(Boolean).slice(0, 2).join('.').slice(0, 24) || 'job';
    const tail = Array.from({ length: 6 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[randomInt(31)]).join('');   // nobody can guess it, so nobody can fill it with junk
    const address = `${plain}.${tail}@${this.domain}`;
    this.run('insert into people (id, mark, address, mail) values (?, ?, ?, ?)', person, this.box.mark('', address), this.box.seal(key, 'address', address), sealed);   // the address has their name in it, so the file only holds a mark of it
    return address;
  }
  who(address) { return this.one('select id from people where mark = ?', this.box.mark('', String(address).toLowerCase()))?.id; }
  // mail that did not get through to them in the last week: who sent it and when. For their own page
  notes(person) { return this.db.prepare("select sender, ended_at at from mails where person = ? and state = 'failed' order by ended_at desc limit 20").all(person).map(({ sender, at }) => ({ sender, at })); }
  forget(person) { this.run('delete from mails where person = ?', person); this.run('delete from people where id = ?', person); }
  pause(on) { this.held = on; }   // the stop button: new mail is asked to come later (451), nothing is lost
  get paused() { return !!this.held || !!this.stopFile && fs.existsSync(this.stopFile); }
  // ---- mail comes in ----
  listen(port = 2525, host = '0.0.0.0') {
    const { limits } = this;
    this.smtp = new SMTPServer({ ...this.tls, name: `mx.${this.domain}`, banner: 'ATSHack job mail', size: limits.size, disabledCommands: ['AUTH'], authOptional: true, maxClients: limits.clients, socketTimeout: MINUTE, closeTimeout: 2000, disableReverseLookup: true, logger: false,
      onConnect: (session, done) => {
        const ip = this.ips.get(session.remoteAddress) || { open: 0, hour: 0, mails: 0 };
        this.ips.set(session.remoteAddress, ip);
        if (ip.open >= limits.perIp) return done(no(421, '4.7.0 Too many connections'));
        ip.open++; session.counted = true; done();
      },
      onClose: (session) => { const ip = this.ips.get(session.remoteAddress); if (ip && session.counted) ip.open--; },
      onMailFrom: (address, session, done) => {
        if (this.paused) return done(no(451, '4.3.0 Please try again later'));
        const ip = this.ips.get(session.remoteAddress), hour = Math.floor(this.now() / 3600000);
        if (ip.hour !== hour) Object.assign(ip, { hour, mails: 0 });
        session.back = '';
        done(++ip.mails > limits.perIpHour ? no(451, '4.7.0 Too many mails, try again later') : null);
      },
      onRcptTo: (address, session, done) => {
        const back = address.address.toLowerCase().match(/^bounce\.([0-9a-f]{24})@(.+)$/);
        if (back?.[2] === this.domain && !session.envelope.mailFrom?.address && !session.envelope.rcptTo.length && this.one("select 1 from mails where id = ? and state = 'done'", back[1])) { session.back = back[1]; return done(); }   // the customer's provider sends back what we forwarded
        const person = session.back ? null : { id: this.who(address.address) };
        if (!person?.id) { session.wrong = (session.wrong || 0) + 1; return done(no(session.wrong > 3 ? 421 : 550, '5.1.1 No such address')); }
        if ((session.envelope.rcptTo.length >= limits.recipients)) return done(no(452, '4.5.3 Too many recipients'));
        if (this.one('select count(*) n from mails where person = ? and at > ?', person.id, this.now() - DAY).n >= limits.perAddressDay) return done(no(452, '4.2.2 This address gets too much mail today'));
        done();
      },
      onData: (stream, session, done) => {
        const parts = []; let size = 0;
        stream.on('data', (part) => { size += part.length; if (size <= limits.size) parts.push(part); });
        stream.on('error', done);
        stream.on('end', () => {
          if (stream.sizeExceeded || size > limits.size) return done(no(552, '5.3.4 Mail is too big'));
          this.take(Buffer.concat(parts), session).then(() => done(null, 'Taken'), (error) => done(error.responseCode ? error : no(451, '4.3.0 Please try again later')));
        });
      } });
    this.smtp.on('error', () => {});   // a caller that hangs up
    this.clock = setInterval(() => this.turn().catch(() => {}), 1000);
    return new Promise((done, fail) => { this.smtp.server.once('error', fail); this.smtp.listen(port, host, () => done(this.smtp.server.address().port)); });
  }
  // Before anything is worked out of a mail: is it made to keep us busy? A normal mail is far away from all of these
  plain(raw) {
    const { limits } = this, text = raw.toString('latin1'), end = text.search(/\r?\n\r?\n/), head = end < 0 ? text : text.slice(0, end), count = (where, what) => (where.match(what) || []).length;
    if (head.length > limits.head || count(head, /\n/g) > limits.lines || count(head, /^(dkim-signature|arc-seal):/gim) > limits.signatures || count(text, /^content-type:/gim) > limits.parts) throw no(550, '5.6.0 This mail is not built like a mail');
    if (count(head, /^received:/gim) > limits.hops) throw no(550, '5.4.6 This mail goes round in circles');
  }
  // A mail of ours came back. The customer is told on our site; an out-of-office answer is thrown away. Neither is ever answered, so nothing can go round
  returned(raw, id) {
    if (!/^content-type:\s*multipart\/report/im.test(raw.toString('latin1', 0, 65536)) || /^(action:\s*(delayed|delivered|relayed))/im.test(raw.toString('latin1'))) return;
    const row = this.one("select person from mails where id = ? and state = 'done'", id);
    if (!row) return;
    this.run("update mails set state = 'failed', ended_at = ? where id = ?", this.now(), id);
    this.tell(row.person, id, 'not-forwarded');
  }
  async take(raw, session) {
    const { mailFrom, rcptTo } = session.envelope;
    this.plain(raw);
    if (session.back) return this.returned(raw, session.back);
    const seen = await authenticate(raw, { ip: session.remoteAddress.replace(/^::ffff:/, ''), helo: session.hostNameAppearsAs, sender: mailFrom?.address || '', mta: `mx.${this.domain}`, trustReceived: false, disableArc: true, disableBimi: true, ...(this.resolver ? { resolver: this.resolver } : {}) });
    const spf = seen.spf?.status?.result, dmarc = seen.dmarc?.status?.result, signed = (seen.dkim?.results || []).some((each) => each.status?.result === 'pass');
    if ([spf, dmarc].includes('temperror')) throw no(451, '4.4.3 Could not check the sender, try again later');
    // Mail nobody stands behind would be forwarded in our name, and our name would pay for it
    if (dmarc === 'fail' || !signed && spf !== 'pass') throw no(550, '5.7.26 The sender could not be confirmed (SPF, DKIM, DMARC)');
    const mail = await simpleParser(raw, { skipImageLinks: true, skipTextToHtml: true });
    if (mail.headers.has(MARK.toLowerCase())) throw no(550, '5.4.6 This mail was here before');
    if (mail.from?.value?.length !== 1 || !mail.from.value[0].address) throw no(550, '5.6.0 One sender is needed');
    const sender = domainOf(mail.from.value[0].address), code = rcptTo.length === 1 ? readCode(mail.subject, mail.text) : null, text = `${mail.from.value[0].name} ${mail.subject} ${mail.text}`.toLowerCase();
    // Who really stands behind it. Where that is somebody else than the From says, the customer reads it in the name
    const behind = [...(seen.dkim?.results || []).filter((each) => each.status?.result === 'pass').map((each) => each.signingDomain), ...(spf === 'pass' ? [domainOf(mailFrom?.address) || session.hostNameAppearsAs] : [])];
    const by = dmarc === 'pass' || behind.some((each) => site(each) === site(sender)) ? '' : behind[0] || 'unknown', taken = [];
    this.db.exec('begin immediate');   // for every reader or for none: a sender that tries again must not reach one of them twice
    try { for (const { address } of rcptTo) {
      const person = this.who(address);
      if (!person || taken.includes(person)) continue;
      taken.push(person);
      const id = randomBytes(12).toString('hex');
      // Only a code from a sender we know for this system, with a pass of its own signature or DMARC, may go to a job
      const system = code && dmarc === 'pass' ? Object.keys(this.systems).find((each) => this.systems[each].codes === 'auto' && this.systems[each].from.some((from) => under(sender, from))) : null;
      this.run('insert into mails (id, person, at, sender, state, next_at, body) values (?, ?, ?, ?, ?, ?, ?)', id, person, this.now(), sender, system ? 'held' : 'forward', system ? this.now() + HOLD : 0, this.box.seal(this.box.key('mail', person), id, Buffer.concat([Buffer.from(`${by}\n`), raw])));
      if (system) this.offered.set(id, { id, person, system, code, text, at: this.now() });
    } this.db.exec('commit'); } catch (error) { try { this.db.exec('rollback'); } catch (_) { /* done by a full disk */ } throw error; }
    this.match();
    setImmediate(() => this.turn().catch(() => {}));
  }
  // ---- codes ----
  // The runner asks for one job. Answer: { id, code }, or null when the time is up
  wait({ person, system, company = '', since = 0, ms = 60000 }) {
    if (this.systems[system]?.codes !== 'auto' || !this.systems[system].from.length) return Promise.resolve(null);
    return new Promise((done) => {
      const ask = { person, system, company: company.toLowerCase(), since, done: (value) => { clearTimeout(ask.end); this.waiting.delete(ask); done(value); } };
      ask.end = setTimeout(() => ask.done(null), Math.min(ms, 10 * MINUTE));
      this.waiting.add(ask); this.match();
    });
  }
  match() {
    for (const mail of this.offered.values()) {
      if (mail.given) continue;
      const asks = [...this.waiting].filter((each) => each.person === mail.person && each.system === mail.system && mail.at >= each.since), named = asks.filter((each) => each.company.length > 2 && mail.text.includes(each.company));
      const ask = asks.length === 1 ? asks[0] : named.length === 1 ? named[0] : null;   // two jobs wait and the mail does not say which: the customer decides
      if (!ask) continue;
      const newer = [...this.offered.values()].some((each) => each !== mail && !each.given && each.person === mail.person && each.system === mail.system && each.at >= mail.at);
      if (newer) continue;   // the last code counts, the older one goes to the customer
      mail.given = true;
      this.run("update mails set state = 'offered', next_at = ? where id = ?", this.now() + MINUTE, mail.id);
      ask.done({ id: mail.id, code: mail.code });
    }
  }
  // Did the page take it? If not, or if nobody says so within a minute, the customer gets the mail
  used(id, ok) {
    this.offered.delete(id);
    if (ok) return this.run("update mails set state = 'used', body = null, ended_at = ? where id = ? and state = 'offered'", this.now(), id).changes === 1;
    this.run("update mails set state = 'forward', next_at = 0 where id = ? and state = 'offered'", id);
    return false;
  }
  // ---- mail goes on ----
  async turn() {
    if (this.busy || this.stopped || this.paused) return;
    this.busy = true;
    try {
      const now = this.now();
      for (const [id, mail] of this.offered) if (now - mail.at > HOLD + MINUTE) this.offered.delete(id);
      this.run("update mails set state = 'forward', next_at = 0 where state in ('held', 'offered') and next_at <= ?", now);
      if (!this.cleaned || now - this.cleaned > MINUTE) { this.cleaned = now; this.old(now); for (const [ip, each] of this.ips) if (!each.open && each.hour < Math.floor(now / 3600000)) this.ips.delete(ip); }
      let left = this.limits.outDay - this.one("select count(*) n from mails where state = 'done' and ended_at > ?", now - DAY).n;
      while (left > 0 && !this.stopped && !this.paused) {
        // one customer who gets very much mail must not use up the day for all the others
        const row = this.one(`select * from mails m where state = 'forward' and next_at <= ? and (select count(*) from mails d where d.person = m.person and d.state = 'done' and d.ended_at > ?) < ? order by at, rowid limit 1`, this.now(), this.now() - DAY, this.limits.outPerson);
        if (!row) break;
        left -= await this.forward(row);
      }
    } finally { this.busy = false; }
  }
  // After a week everything goes. What never got through by then is not dropped in silence
  old(now) {
    for (const { id, person } of this.db.prepare("select id, person from mails where at < ? and state = 'forward'").all(now - WEEK)) { this.run("update mails set state = 'failed', body = null, ended_at = ? where id = ?", now, id); this.tell(person, id, 'not-forwarded'); }
    this.run("delete from mails where at < ? and (state != 'failed' or ended_at < ?)", now - WEEK, now - WEEK);
    this.run("update mails set body = null where state = 'failed' and at < ?", now - WEEK);
  }
  async forward(row) {
    const person = this.one('select * from people where id = ?', row.person);
    if (!person) return 0;
    const key = this.box.key('mail', row.person), to = this.box.open(key, 'to', person.mail), whole = this.box.open(key, row.id, row.body, true), cut = whole.indexOf(10), by = whole.toString('utf8', 0, cut), raw = whole.subarray(cut + 1);
    try {
      await this.post.sendMail({ envelope: { from: `bounce.${row.id}@${this.domain}`, to }, raw: await this.dress(raw, { by, small: row.small === 1 }) });
      this.run("update mails set state = 'done', body = null, ended_at = ? where id = ?", this.now(), row.id);   // gone from here as soon as it is there
      return 1;
    } catch (error) {
      // Only a no to this reader or this mail counts as one. A wrong password at our own mail service, or an address it does not let us use, is our problem: it waits
      const wait = AGAIN[row.tries], never = error.responseCode >= 500 && /^(RCPT TO|DATA)/.test(error.command || '');
      if (never && error.command === 'DATA' && !row.small) { this.run('update mails set small = 1, next_at = 0 where id = ?', row.id); return 0; }   // they don't like what is in it, most often an attachment. Once more with the words alone
      if (!never) this.trouble?.(error);
      if (never || !wait) { this.run("update mails set state = 'failed', ended_at = ? where id = ?", this.now(), row.id); this.tell(row.person, row.id, 'not-forwarded'); }   // kept for the week, and the person is told
      else this.run('update mails set tries = tries + 1, next_at = ? where id = ?', this.now() + wait, row.id);
      return 0;
    }
  }
  // The mail as it came, from us: the employer's name stays readable, an answer goes to the employer, and SPF, DKIM and DMARC are ours, so they pass
  async dress(raw, { by = '', small: bare = false } = {}) {
    raw = Buffer.from(raw.toString('latin1').replace(/\r\n|\n|\r/g, '\r\n'), 'latin1');   // some programs send bare line ends, and then the text would count as part of the head
    const mail = await simpleParser(raw, { skipImageLinks: true }), who = mail.from.value[0], plain = (who.name || domainOf(who.address)).replace(/[\r\n<>]/g, ' ').replace(/\S+@\S+/g, '').trim().slice(0, 60) || domainOf(who.address), name = by ? `${plain} (sent by ${by.slice(0, 60)})` : plain;
    const answer = (mail.replyTo?.value?.[0]?.address || who.address).replace(/[\r\n<>\s]/g, '');
    const top = [`From: ${word(name + ' via ATSHack')} <${this.from}>`, `Reply-To: <${answer}>`, `X-Original-From: <${who.address.replace(/[\r\n<>\s]/g, '')}>`, `${MARK}: 1`];
    const cut = raw.indexOf('\r\n\r\n'), head = (cut < 0 ? raw : raw.subarray(0, cut)).toString('latin1').split(/\r\n(?![ \t])/).filter((line) => line && !OURS.test(line.split(':')[0].trim()));
    const whole = Buffer.concat([Buffer.from([...top, ...head].join('\r\n') + '\r\n\r\n', 'latin1'), cut < 0 ? Buffer.alloc(0) : raw.subarray(cut + 4)]);
    if (!bare && whole.length <= this.limits.outSize) return whole;
    const names = mail.attachments.map((each) => each.filename).filter(Boolean).join(', ').slice(0, 500);
    const small = nodemailer.createTransport({ streamTransport: true, buffer: true, newline: 'windows' });
    return (await small.sendMail({ from: { name: name + ' via ATSHack', address: this.from }, to: mail.to?.text, replyTo: answer, subject: mail.subject, messageId: mail.messageId, headers: { [MARK]: '1' }, text: `${bare ? 'Your mail provider did not take this mail with everything in it' : 'This mail was too big to pass on whole'}. Left out: ${names || 'pictures and layout'}. Ask ${answer} to send them to you directly.\n\n${(mail.text || '').slice(0, 200000)}` })).message;
  }
  // ---- the runner's way in: a socket file, no network ----
  serve(file) {
    fs.rmSync(file, { force: true });
    this.web = http.createServer(async (request, reply) => {
      const say = (value) => { reply.setHeader('content-type', 'application/json'); reply.end(JSON.stringify(value)); };
      try {
        let body = ''; for await (const part of request) { body += part; if (body.length > 10000) return request.destroy(); }
        const ask = JSON.parse(body || '{}');
        if (request.url === '/wait') return say(await this.wait(ask));
        if (request.url === '/notes') return say(this.notes(String(ask.person)));
        if (request.url === '/used') return say(this.used(String(ask.id), ask.ok === true));
        reply.statusCode = 404; say(null);
      } catch (_) { reply.statusCode = 400; say(null); }
    });
    return new Promise((done) => this.web.listen(file, done));
  }
  async stop() {
    this.stopped = true; clearInterval(this.clock);
    for (const ask of [...this.waiting]) ask.done(null);
    this.web?.close(); this.web?.closeAllConnections();
    if (this.smtp) await new Promise((done) => this.smtp.close(done));
    while (this.busy) await new Promise((done) => setTimeout(done, 50));
    this.post.close(); this.db.close();
  }
}
