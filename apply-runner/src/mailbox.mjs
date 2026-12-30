import { DatabaseSync } from 'node:sqlite';
import { randomBytes, randomInt } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import { authenticate } from 'mailauth';
import { simpleParser } from 'mailparser';
import nodemailer from 'nodemailer';
import { SMTPServer } from 'smtp-server';
import { readCode } from './read-code.mjs';

// The mail address each customer gets from us. A code goes to the job that waits for it; everything else goes on to the customer's own mail at once.
// It takes mail for the addresses it knows and for nobody else, and sends mail to one place only: the customer it belongs to.
const MINUTE = 60000, DAY = 86400000, WEEK = 7 * DAY;
const HOLD = 2 * MINUTE;          // a code nobody asked for yet waits this long, then it goes to the customer
const AGAIN = [1, 5, 15, 60, 180, 360, 720, 1440, 1440].map((each) => each * MINUTE);   // tries to forward: about 4 days
export const LIMITS = { size: 10 * 1024 * 1024, perIp: 5, clients: 20, perIpHour: 300, perAddressDay: 100, recipients: 5, outSize: 1900000, outDay: 100 };
const MARK = 'X-ATSHack-Mail', OURS = /^(from|sender|reply-to|return-path|dkim-signature|domainkey-signature|authentication-results|received|received-spf|arc-.*|x-atshack-.*|bcc|resent-.*|disposition-notification-to|return-receipt-to|dmarc-filter)$/i;
const no = (code, text) => Object.assign(new Error(text), { responseCode: code });
const domainOf = (address) => String(address || '').toLowerCase().split('@').pop();
const under = (name, parent) => name === parent || name.endsWith('.' + parent);
const word = (text) => /^[\x20-\x7e]*$/.test(text) ? `"${text.replace(/["\\]/g, '')}"` : `=?UTF-8?B?${Buffer.from([...text].slice(0, 14).join('')).toString('base64')}?=`;

export class Mailbox {
  // out: where mail leaves. This prototype has one exit, a test server on this machine
  constructor({ file, box, domain, out, systems = {}, resolver, now = Date.now, limits = {}, tls = {}, sender = 'jobmail', dkim, tell = () => {} }) {
    if (out?.host !== '127.0.0.1') throw new Error('This prototype only sends mail to the test server on this machine');
    Object.assign(this, { box, domain, systems, resolver, now, tls, tell, from: `${sender}@${domain}`, limits: { ...LIMITS, ...limits }, waiting: new Set(), offered: new Map(), ips: new Map(), stopped: false });
    this.post = nodemailer.createTransport({ ...out, pool: true, maxConnections: 2, ...(dkim ? { dkim } : {}) });
    this.db = new DatabaseSync(file);
    this.db.exec(`pragma busy_timeout = 10000; pragma journal_mode = wal; pragma synchronous = full; pragma secure_delete = on;
      create table if not exists people (id text primary key, address text not null unique, mail blob not null, forward integer not null default 1);
      create table if not exists mails (id text primary key, person text not null, at integer not null, sender text not null, state text not null, tries integer not null default 0, next_at integer not null default 0, body blob, ended_at integer);
      create index if not exists mails_next on mails (state, next_at);`);
    this.db.prepare("update mails set state = 'forward', next_at = 0 where state in ('held', 'offered')").run();   // after a restart nobody waits any more: the customer gets it
  }
  one(sql, ...values) { return this.db.prepare(sql).get(...values); }
  run(sql, ...values) { return this.db.prepare(sql).run(...values); }
  // ---- people ----
  open(person, mail, name = '') {
    if (!/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[a-z]{2,}$/i.test(mail) || under(domainOf(mail), this.domain)) throw new Error('That is no mail address we can forward to');
    const had = this.one('select address from people where id = ?', person)?.address, sealed = this.box.seal(this.box.key('mail', person), 'to', mail);
    if (had) { this.run('update people set mail = ? where id = ?', sealed, person); return had; }
    const plain = name.normalize('NFKD').toLowerCase().replace(/[^a-z ]/g, '').trim().split(/ +/).filter(Boolean).slice(0, 2).join('.').slice(0, 24) || 'job';
    const tail = Array.from({ length: 6 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[randomInt(31)]).join('');   // nobody can guess it, so nobody can fill it with junk
    const address = `${plain}.${tail}@${this.domain}`;
    this.run('insert into people (id, address, mail) values (?, ?, ?)', person, address, sealed);
    return address;
  }
  forget(person) { this.run('delete from mails where person = ?', person); this.run('delete from people where id = ?', person); }
  pause(on) { this.paused = on; }   // the stop button: new mail is asked to come later (451), nothing is lost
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
        done(++ip.mails > limits.perIpHour ? no(451, '4.7.0 Too many mails, try again later') : null);
      },
      onRcptTo: (address, session, done) => {
        const person = this.one('select id from people where address = ?', address.address.toLowerCase());
        if (!person) { session.wrong = (session.wrong || 0) + 1; return done(no(session.wrong > 3 ? 421 : 550, '5.1.1 No such address')); }
        if (session.envelope.rcptTo.length >= limits.recipients) return done(no(452, '4.5.3 Too many recipients'));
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
  async take(raw, session) {
    const { mailFrom, rcptTo } = session.envelope;
    const seen = await authenticate(raw, { ip: session.remoteAddress.replace(/^::ffff:/, ''), helo: session.hostNameAppearsAs, sender: mailFrom?.address || '', mta: `mx.${this.domain}`, trustReceived: false, disableArc: true, disableBimi: true, ...(this.resolver ? { resolver: this.resolver } : {}) });
    const spf = seen.spf?.status?.result, dmarc = seen.dmarc?.status?.result, signed = (seen.dkim?.results || []).some((each) => each.status?.result === 'pass');
    if ([spf, dmarc].includes('temperror')) throw no(451, '4.4.3 Could not check the sender, try again later');
    // Mail nobody stands behind would be forwarded in our name, and our name would pay for it
    if (dmarc === 'fail' || !signed && spf !== 'pass') throw no(550, '5.7.26 The sender could not be confirmed (SPF, DKIM, DMARC)');
    const mail = await simpleParser(raw, { skipImageLinks: true, skipTextToHtml: true });
    if (mail.headers.has(MARK.toLowerCase())) throw no(550, '5.4.6 This mail was here before');
    if (mail.from?.value?.length !== 1 || !mail.from.value[0].address) throw no(550, '5.6.0 One sender is needed');
    const sender = domainOf(mail.from.value[0].address), code = readCode(mail.subject, mail.text), text = `${mail.from.value[0].name} ${mail.subject} ${mail.text}`.toLowerCase();
    for (const { address } of rcptTo) {
      const person = this.one('select id from people where address = ?', address.toLowerCase())?.id;
      if (!person) continue;
      const id = randomBytes(12).toString('hex');
      // Only a code from a sender we know for this system, with a pass of its own signature or DMARC, may go to a job
      const system = code && dmarc === 'pass' ? Object.keys(this.systems).find((each) => this.systems[each].codes === 'auto' && this.systems[each].from.some((from) => under(sender, from))) : null;
      this.run('insert into mails (id, person, at, sender, state, next_at, body) values (?, ?, ?, ?, ?, ?, ?)', id, person, this.now(), sender, system ? 'held' : 'forward', system ? this.now() + HOLD : 0, this.box.seal(this.box.key('mail', person), id, raw));
      if (system) this.offered.set(id, { id, person, system, code, text, at: this.now() });
    }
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
    if (this.busy || this.stopped) return;
    this.busy = true;
    try {
      const now = this.now();
      for (const [id, mail] of this.offered) if (now - mail.at > HOLD + MINUTE) this.offered.delete(id);
      this.run("update mails set state = 'forward', next_at = 0 where state in ('held', 'offered') and next_at <= ?", now);
      if (!this.cleaned || now - this.cleaned > MINUTE) { this.cleaned = now; this.run('delete from mails where at < ?', now - WEEK); for (const [ip, each] of this.ips) if (!each.open && each.hour < Math.floor(now / 3600000)) this.ips.delete(ip); }
      let left = this.limits.outDay - this.one("select count(*) n from mails where state = 'done' and ended_at > ?", now - DAY).n;
      while (left > 0 && !this.stopped) {
        const row = this.one("select * from mails where state = 'forward' and next_at <= ? order by at limit 1", this.now());
        if (!row) break;
        left -= await this.forward(row);
      }
    } finally { this.busy = false; }
  }
  async forward(row) {
    const person = this.one('select * from people where id = ?', row.person);
    if (!person) return 0;
    const key = this.box.key('mail', row.person), to = this.box.open(key, 'to', person.mail), raw = this.box.open(key, row.id, row.body, true);
    try {
      await this.post.sendMail({ envelope: { from: this.from, to }, raw: await this.dress(raw) });
      this.run("update mails set state = 'done', body = null, ended_at = ? where id = ?", this.now(), row.id);   // gone from here as soon as it is there
      return 1;
    } catch (error) {
      const wait = AGAIN[row.tries], never = error.responseCode >= 500;
      if (never || !wait) { this.run("update mails set state = 'failed', ended_at = ? where id = ?", this.now(), row.id); this.tell(row.person, row.id, 'not-forwarded'); }   // kept for the week, and the person is told
      else this.run('update mails set tries = tries + 1, next_at = ? where id = ?', this.now() + wait, row.id);
      return 0;
    }
  }
  // The mail as it came, from us: the employer's name stays readable, an answer goes to the employer, and SPF, DKIM and DMARC are ours, so they pass
  async dress(raw) {
    const mail = await simpleParser(raw, { skipImageLinks: true }), who = mail.from.value[0], name = (who.name || domainOf(who.address)).replace(/[\r\n<>]/g, ' ').replace(/\S+@\S+/g, '').trim().slice(0, 60) || domainOf(who.address);
    const answer = (mail.replyTo?.value?.[0]?.address || who.address).replace(/[\r\n<>\s]/g, '');
    const top = [`From: ${word(name + ' via ATSHack')} <${this.from}>`, `Reply-To: <${answer}>`, `X-Original-From: <${who.address.replace(/[\r\n<>\s]/g, '')}>`, `${MARK}: 1`];
    const cut = raw.indexOf('\r\n\r\n'), head = (cut < 0 ? raw : raw.subarray(0, cut)).toString('latin1').split(/\r\n(?![ \t])/).filter((line) => line && !OURS.test(line.split(':')[0].trim()));
    const whole = Buffer.concat([Buffer.from([...top, ...head].join('\r\n') + '\r\n\r\n', 'latin1'), cut < 0 ? Buffer.alloc(0) : raw.subarray(cut + 4)]);
    if (whole.length <= this.limits.outSize) return whole;
    const names = mail.attachments.map((each) => each.filename).filter(Boolean).join(', ').slice(0, 500);
    const small = nodemailer.createTransport({ streamTransport: true, buffer: true, newline: 'windows' });
    return (await small.sendMail({ from: { name: name + ' via ATSHack', address: this.from }, to: mail.to?.text, replyTo: answer, subject: mail.subject, messageId: mail.messageId, headers: { [MARK]: '1' }, text: `This mail was too big to pass on whole. Left out: ${names || 'pictures'}. Ask ${answer} to send them to you directly.\n\n${(mail.text || '').slice(0, 200000)}` })).message;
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
