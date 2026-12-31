// "Did they get back to you?" One question per application, answered with one tap, for what our server saw confirmed as sent or the person marked as applied.
// Nothing is guessed: no answer stays no answer, however long it lasts. Their own answer always beats what a mail said.
const DAY = 86400000;
// first question 7 days after it was sent, then 10 and 14 days after "Nothing yet". Three questions at most, each one goes away by itself after 14 days
export const FIRST = 7 * DAY, AGAIN = [10 * DAY, 14 * DAY], OPEN = 14 * DAY, KEEP = 365 * DAY, MOST = 300;
export const STATUS = ['interview', 'offer', 'question', 'no', 'nothing'], WHO = ['person', 'server', 'mail'];
const text = (value, most) => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, most) : '';

// Everything but whose it is stands in one locked piece (box.mjs): title, company, place, the dates and what they answered. So counting and clearing out means opening them, which is fine for this many
export class Replies {
  constructor(store) {
    this.store = store;
    store.db.exec('create table if not exists applied (id text not null, person text not null, what blob not null, primary key (person, id));');
  }
  open({ id, person, what }) { const { box } = this.store; return { ...box.open(box.key('person', person), 'applied|' + id, what), id, person }; }
  save({ id, person, ...what }) { const { box } = this.store; this.store.run('insert into applied values (?, ?, ?) on conflict (person, id) do update set what = excluded.what', id, person, box.seal(box.key('person', person), 'applied|' + id, what)); }
  row(person, id) { const row = this.store.get('select * from applied where person = ? and id = ?', person, id); try { return row && this.open(row); } catch (_) { return undefined; } }
  rows(person) { return (person ? this.store.all('select * from applied where person = ?', person) : this.store.all('select * from applied')).flatMap((row) => { try { return [this.open(row)]; } catch (_) { return []; } }); }   // one that can't be read is passed over
  // by: 'server' = we read the company's confirmation, 'person' = they told us
  add(person, { id, title, company, place = '', sentAt }, by) {
    const now = this.store.now(), at = Math.min(now, Number.isFinite(sentAt) && sentAt > now - KEEP ? Math.round(sentAt) : now), what = { title: text(title, 200), company: text(company, 200), place: text(place, 100) }, old = this.row(person, id);
    if (old) return { ok: true, job: this.card(old) };   // two open tabs
    if (!what.company && !what.title) return { ok: false, reason: 'fields' };
    if (this.store.get('select count(*) n from applied where person = ?', person).n >= MOST) return { ok: false, reason: 'limit' };
    const row = { id, person, ...what, by, sent_at: at, status: '', status_by: '', status_at: 0, ask_at: at + FIRST, asked: 0, before: [], reason: '' };
    this.save(row); return { ok: true, job: this.card(row) };
  }
  due(row, now = this.store.now()) { return (row.status === '' || row.status === 'nothing') && row.asked <= AGAIN.length && row.ask_at <= now && now < row.ask_at + OPEN; }
  later(row, now = this.store.now()) { return (row.status === '' || row.status === 'nothing') && row.asked <= AGAIN.length && row.ask_at > now; }   // another question is still to come
  card(row) {
    return { id: row.id, title: row.title, company: row.company, place: row.place, sentAt: row.sent_at, by: row.by, status: row.status, statusBy: row.status_by, statusAt: row.status_at, reason: row.reason, ask: this.due(row), again: this.later(row), undo: row.before.length > 0 };
  }
  // the ones to ask about come first, the longest waiting on top
  list(person) { const all = this.rows(person).sort((a, b) => a.sent_at - b.sent_at).map((row) => this.card(row)); return [...all.filter(({ ask }) => ask), ...all.filter(({ ask }) => !ask).reverse()]; }
  // who says it. A mail never changes what the person said themselves
  set(person, id, status, by = 'person', reason = '') {
    const row = this.row(person, id), now = this.store.now();
    if (!row) return { ok: false, reason: 'gone' };
    if (!STATUS.includes(status) || !WHO.includes(by)) return { ok: false, reason: 'fields' };
    if (by !== 'person' && (status === 'nothing' || row.status_by === 'person' && row.status !== 'nothing')) return { ok: false, reason: 'theirs' };
    if (row.status === status && !(status === 'nothing' && this.due(row))) return { ok: true, job: this.card(row) };
    const before = [...row.before, [row.status, row.status_by, row.status_at, row.ask_at, row.asked, row.reason]].slice(-10), again = status === 'nothing' && this.due(row), asked = again ? row.asked + 1 : row.asked;
    // "Nothing yet" to a question: the next one comes later. Said before they were asked, it moves nothing
    const next = { ...row, status, status_by: by, status_at: now, ask_at: again ? now + (AGAIN[row.asked] ?? 0) : row.ask_at, asked, before, reason: text(reason, 60) };
    this.save(next); return { ok: true, job: this.card(next) };
  }
  undo(person, id) {
    const row = this.row(person, id), before = row ? [...row.before] : [], last = before.pop();
    if (!last) return { ok: false, reason: row ? 'nothing' : 'gone' };
    const [status, status_by, status_at, ask_at, asked, reason] = last, next = { ...row, status, status_by, status_at, ask_at, asked, reason, before };
    this.save(next); return { ok: true, job: this.card(next) };
  }
  remove(person, id) { const row = this.row(person, id); if (row) this.fold([row]); return !!row || this.store.run('delete from applied where person = ? and id = ?', person, id).changes > 0; }
  forget(person) { this.fold(this.rows(person)); this.store.run('delete from applied where person = ?', person); }   // also what can't be read
  old(now = this.store.now()) { this.fold(this.rows().filter((row) => row.sent_at < now - KEEP)); }
  // what goes leaves a bare count, like the records in track.mjs
  fold(rows) {
    for (const { id, person, status, status_by: by } of rows) {
      if (status) this.store.run("insert into tallies values ('', 'replies', ?, ?, 1) on conflict (day, system, ended, why) do update set n = n + 1", status, by);
      this.store.run('delete from applied where person = ? and id = ?', person, id);
    }
    return rows.length > 0;
  }
  // { interview: { person: 2, mail: 1 }, ... }
  counts() {
    const out = {}, add = (status, by, n) => { (out[status] ||= {})[by] = (out[status][by] || 0) + n; };
    for (const { status, status_by: by } of this.rows()) if (status) add(status, by, 1);
    for (const { status, by, n } of this.store.all("select ended as status, why as by, n from tallies where system = 'replies'")) add(status, by, n);
    return out;
  }
}
