// Runs inside the apply server's own container (account_delete.py sends it in): count, or delete and count, everything of one person. Prints counts only.
const person = "@PERSON@", gone = "@DELETE@";
(async () => {
  const http = require('node:http'), fs = require('node:fs'), { DatabaseSync } = require('node:sqlite'), env = process.env;
  const { Box } = await import((env.APPLY_HOME || 'file:///app/apply-runner') + '/src/box.mjs'), box = new Box(fs.readFileSync(env.RUNNER_KEY_FILE, 'utf8').trim());
  if (gone) {   // the server's own way: it closes the person's open application first
    const status = await new Promise((yes, no) => http.request({ socketPath: env.RUNNER_SOCKET, method: 'DELETE', path: '/me', timeout: 60000, headers: { 'x-door': fs.readFileSync(env.RUNNER_SECRET, 'utf8').trim(), 'x-person': person } }, (r) => { r.resume(); r.on('end', () => yes(r.statusCode)); }).on('timeout', function () { this.destroy(new Error('slow')); }).on('error', no).end());
    if (status !== 200) process.exit(4);
  }
  const db = new DatabaseSync(env.RUNNER_DB, { readOnly: true }), count = (sql, id) => db.prepare(sql).get(id).n, out = {};
  const known = { people: 'id', jobs: 'person', claims: 'person', presses: 'person', kept: 'person', efforts: 'person', shots: '', switches: '', events: '' };
  for (const { name } of db.prepare("select name from sqlite_master where type = 'table' and name not like 'sqlite_%'").all()) {
    if (!(name in known)) process.exit(5);   // a new table: decide first whether there is a person in it
    if (known[name]) out[name] = count(`select count(*) n from ${name} where ${known[name]} = ?`, name === 'efforts' ? box.mark(person, 'effort') : person);
  }
  out.shots = count('select count(*) n from shots where job in (select id from jobs where person = ?)', person);
  out['being sent now'] = count("select count(*) n from jobs where person = ? and step = 'SUBMITTING'", person);
  console.log(JSON.stringify(out));
})().catch(() => process.exit(3));
