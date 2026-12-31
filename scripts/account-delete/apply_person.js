// Runs inside the apply server's own container (account_delete.py sends it in): count, or delete and count, everything of one person. Prints counts only.
const person = "@PERSON@", gone = "@DELETE@";
(async () => {
  const http = require('node:http'), fs = require('node:fs'), { DatabaseSync } = require('node:sqlite'), env = process.env;
  const { Box } = await import((env.APPLY_HOME || 'file:///app/apply-runner') + '/src/box.mjs'), box = new Box(fs.readFileSync(env.RUNNER_KEY_FILE, 'utf8').trim());
  if (gone) {   // the server's own way: it closes the person's open application first
    const status = await new Promise((yes, no) => http.request({ socketPath: env.RUNNER_SOCKET, method: 'DELETE', path: '/me', timeout: 60000, headers: { 'x-door': fs.readFileSync(env.RUNNER_SECRET, 'utf8').trim(), 'x-person': person } }, (r) => { r.resume(); r.on('end', () => yes(r.statusCode)); }).on('timeout', function () { this.destroy(new Error('slow')); }).on('error', no).end());
    if (status !== 200) process.exit(4);
  }
  // the queue in use and the one beside it (queue.db for real jobs, practice.db for practice). "Delete me" empties both since the server that brought the table
  // "applied"; an older one leaves the second, and that is reported. Any other database, the mailbox for one, stops this
  // Autopilot keeps its rules, consents and record in a file of its own, one for real jobs and one for practice; its server empties both
  const auto = { 'autopilot.db': 'autopilot ', 'autopilot-practice.db': 'autopilot practice ' }, AUTO = { riders: 'person', kits: 'person', consents: 'person', picks: 'person', outs: 'person', accounts: 'person', orders: 'person', rests: '' };
  const path = require('node:path'), dir = path.dirname(env.RUNNER_DB), live = path.basename(env.RUNNER_DB), files = fs.readdirSync(dir).filter((f) => /\.(db|sqlite)$/.test(f)), out = {}, now = { sending: 0, page: 0, others: 0, both: false };
  if (!files.includes(live) || files.some((f) => f !== live && f !== 'practice.db' && f !== 'queue.db' && !(f in auto))) process.exit(5);
  const QUEUE = { people: 'id', jobs: 'person', claims: 'person', presses: 'person', kept: 'person', applied: 'person', efforts: 'person', shots: '', switches: '', events: '', tallies: '' };
  for (const file of files) {
    const known = file in auto ? AUTO : QUEUE, db = new DatabaseSync(path.join(dir, file), { readOnly: true }), count = (sql, ...ids) => db.prepare(sql).get(...ids).n, as = (name) => (file === live ? '' : auto[file] || 'beside ') + name;
    const there = db.prepare("select name from sqlite_master where type = 'table' and name not like 'sqlite_%'").all().map((t) => t.name);
    if (there.some((name) => !(name in known))) process.exit(5);   // a new table: decide first whether there is a person in it
    for (const name of there) if (known[name]) out[as(name)] = count(`select count(*) n from ${name} where ${known[name]} = ?`, name === 'efforts' ? box.mark(person, 'effort') : person);
    if (there.includes('shots')) out[as('shots')] = count('select count(*) n from shots where job in (select id from jobs where person = ?)', person);
    if (file !== live) continue;
    now.both = there.includes('applied');
    now.sending = count("select count(*) n from jobs where person = ? and step = 'SUBMITTING'", person);
    now.page = count("select count(*) n from jobs where person = ? and (live != '' or wait = 'live')", person);
    now.others = count("select count(*) n from jobs where person != ? and (step in ('opening', 'filling', 'SUBMITTING') or live != '')", person);
  }
  console.log(JSON.stringify({ ...out, now }));
})().catch(() => process.exit(3));
