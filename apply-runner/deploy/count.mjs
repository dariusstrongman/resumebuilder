// What is open right now, for dash.sh status: only counts, nobody's name, no key needed. Reads the old version's files too.
//   node --input-type=module - <folder with queue.db and practice.db> < count.mjs
// Ends with 0: nothing is open. 4: something only stands in the line. 3: something is being worked on, or its page is open. 2: it can't tell
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
const folder = process.argv.at(-1); let open = 0, line = 0;
for (const [name, file] of [['real', 'queue.db'], ['practice', 'practice.db']]) {
  if (!fs.existsSync(path.join(folder, file))) { console.log(`${name}: no file`); if (name === 'real') process.exitCode = 2; continue; }
  const db = new DatabaseSync(path.join(folder, file), { readOnly: true }), n = { running: 0, line: 0, code: 0, page: 0, card: 0 }, people = new Set(); let sent = 0;
  for (const { person, step, wait, live, code, go } of db.prepare("select person, step, wait, live, code, go is not null as go from jobs where step in ('queued', 'opening', 'filling', 'SUBMITTING') or live != ''").all()) {
    const what = step === 'SUBMITTING' && code === 'code' ? 'code' : live ? 'page' : step === 'queued' ? 'line' : wait === 'review' && !go ? 'card' : 'running';
    n[what]++; people.add(person); if (go && step !== 'SUBMITTING') sent++;
  }
  db.close(); open += n.running + n.code + n.page; line += n.line;
  console.log(`${name}: running ${n.running}, in the line ${n.line} (Send pressed: ${sent}), waiting for a code ${n.code}, page open for the person ${n.page}. Ready to look at: ${n.card}. People: ${people.size}`);
}
if (!process.exitCode) { console.log(open || line ? `NOT EMPTY: ${open} open, ${line} in the line` : 'EMPTY: nothing is running, in the line or waiting for a code'); process.exitCode = open ? 3 : line ? 4 : 0; }
