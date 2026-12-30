// "Did they get back to you?" One question per application, answered with one tap, for what our server saw confirmed as sent or the person marked as applied.
// Nothing is guessed: no answer stays no answer, however long it lasts. Their own answer always beats what a mail said.
const DAY = 86400000;
// first question 7 days after it was sent, then 10 and 14 days after "Nothing yet". Three questions at most, each one goes away by itself after 14 days
export const FIRST = 7 * DAY, AGAIN = [10 * DAY, 14 * DAY], OPEN = 14 * DAY, KEEP = 365 * DAY, MOST = 300;
export const STATUS = ['interview', 'offer', 'no', 'nothing'], WHO = ['person', 'server', 'mail'];
const text = (value, most) => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, most) : '';

export class Replies {
  constructor(store) {
    this.store = store;
    store.db.exec(`create table if not exists applied (id text not null, person text not null, what blob not null, by text not null, sent_at integer not null, status text not null default '', status_by text not null default '', status_at integer not null default 0,
      ask_at integer not null, asked integer not null default 0, before text not null default '[]', reason text not null default '', primary key (person, id));`);
  }
  seal(person, id, what) { const { box } = this.store; return box.seal(box.key('person', person), 'applied|' + id, what); }
  open(row) { const { box } = this.store; return box.open(box.key('person', row.person), 'applied|' + row.id, row.what); }
  row(person, id) { return this.store.get('select * from applied where person = ? and id = ?', person, id); }
  // by: 'server' = we read the company's confirmation, 'person' = they told us
  add(person, { id, title, company, place = '', sentAt }, by) {
    const now = this.store.now(), at = Math.min(now, Number.isFinite(sentAt) && sentAt > now - KEEP ? Math.round(sentAt) : now), what = { title: text(title, 200), company: text(company, 200), place: text(place, 100) };
    if (!what.company && !what.title) return { ok: false, reason: 'fields' };
    if (this.store.get('select count(*) n from applied where person = ?', person).n >= MOST && !this.row(person, id)) return { ok: false, reason: 'limit' };
    this.store.run('insert or ignore into applied (id, person, what, by, sent_at, ask_at) values (?, ?, ?, ?, ?, ?)', id, person, this.seal(person, id, what), by, at, at + FIRST);
    return { ok: true, job: this.card(this.row(person, id)) };
  }
  due(row, now = this.store.now()) { return (row.status === '' || row.status === 'nothing') && row.asked <= AGAIN.length && row.ask_at <= now && now < row.ask_at + OPEN; }
  later(row, now = this.store.now()) { return (row.status === '' || row.status === 'nothing') && row.asked <= AGAIN.length && row.ask_at > now; }   // another question is still to come
  card(row) {
    const { title, company, place } = this.open(row);
    return { id: row.id, title, company, place, sentAt: row.sent_at, by: row.by, status: row.status, statusBy: row.status_by, statusAt: row.status_at, reason: row.reason, ask: this.due(row), again: this.later(row), undo: JSON.parse(row.before).length > 0 };
  }
  // the ones to ask about come first, the longest waiting on top
  list(person) { const all = this.store.all('select * from applied where person = ? order by sent_at', person).map((row) => this.card(row)); return [...all.filter(({ ask }) => ask), ...all.filter(({ ask }) => !ask).reverse()]; }
  // who says it. A mail never changes what the person said themselves
  set(person, id, status, by = 'person', reason = '') {
    const row = this.row(person, id), now = this.store.now();
    if (!row) return { ok: false, reason: 'gone' };
    if (!STATUS.includes(status) || !WHO.includes(by)) return { ok: false, reason: 'fields' };
    if (by !== 'person' && (status === 'nothing' || row.status_by === 'person' && row.status !== 'nothing')) return { ok: false, reason: 'theirs' };
    if (row.status === status && !(status === 'nothing' && this.due(row))) return { ok: true, job: this.card(row) };
    const before = [...JSON.parse(row.before), [row.status, row.status_by, row.status_at, row.ask_at, row.asked, row.reason]].slice(-10), again = status === 'nothing' && this.due(row), asked = again ? row.asked + 1 : row.asked;
    // "Nothing yet" to a question: the next one comes later. Said before they were asked, it moves nothing
    this.store.run('update applied set status = ?, status_by = ?, status_at = ?, ask_at = ?, asked = ?, before = ?, reason = ? where person = ? and id = ?', status, by, now, again ? now + (AGAIN[row.asked] ?? 0) : row.ask_at, asked, JSON.stringify(before), text(reason, 60), person, id);
    return { ok: true, job: this.card(this.row(person, id)) };
  }
  undo(person, id) {
    const row = this.row(person, id), before = row ? JSON.parse(row.before) : [], last = before.pop();
    if (!last) return { ok: false, reason: row ? 'nothing' : 'gone' };
    this.store.run('update applied set status = ?, status_by = ?, status_at = ?, ask_at = ?, asked = ?, reason = ?, before = ? where person = ? and id = ?', ...last, JSON.stringify(before), person, id);
    return { ok: true, job: this.card(this.row(person, id)) };
  }
  remove(person, id) { return this.fold('person = ? and id = ?', person, id) > 0; }
  // what goes leaves a bare count, like the records in track.mjs
  fold(where, ...values) {
    for (const { status, status_by: by } of this.store.all('select status, status_by from applied where ' + where, ...values)) if (status) this.store.run("insert into tallies values ('', 'replies', ?, ?, 1) on conflict (day, system, ended, why) do update set n = n + 1", status, by);
    return this.store.run('delete from applied where ' + where, ...values).changes;
  }
  // { interview: { person: 2, mail: 1 }, ... }
  counts() {
    const out = {};
    for (const { status, by, n } of [...this.store.all("select status, status_by as by, count(*) n from applied where status != '' group by status, status_by"), ...this.store.all("select ended as status, why as by, n from tallies where system = 'replies'")]) (out[status] ||= {})[by] = (out[status][by] || 0) + n;
    return out;
  }
}
