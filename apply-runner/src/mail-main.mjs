// The mailbox as a program of its own, apart from the runner: it is the only part that strangers talk to, and it holds no resume and no answer.
//   MAIL_KEY=<64 hex, not the runner's> MAIL_DB=file MAIL_DOMAIN=apply.atshack.com MAIL_OUT_PORT=2526 MAIL_SOCKET=/mail/mail.sock node src/mail-main.mjs
import fs from 'node:fs';
import path from 'node:path';
import { Box } from './box.mjs';
import { Mailbox } from './mailbox.mjs';
const env = process.env, box = new Box(env.MAIL_KEY);
delete env.MAIL_KEY;
const systems = JSON.parse(fs.readFileSync(env.MAIL_SYSTEMS || path.join(import.meta.dirname, '../mail-systems.json')));
const mailbox = new Mailbox({ file: env.MAIL_DB, box, domain: env.MAIL_DOMAIN, stopFile: env.MAIL_STOP || '', systems, tls: env.MAIL_TLS_KEY ? { key: fs.readFileSync(env.MAIL_TLS_KEY), cert: fs.readFileSync(env.MAIL_TLS_CERT) } : { hideSTARTTLS: true }, out: { host: '127.0.0.1', port: +env.MAIL_OUT_PORT, secure: false }, tell: (person, id, what) => console.log(JSON.stringify({ mail: id, what })) });
mailbox.trouble = (error) => console.log(JSON.stringify({ trouble: 'mail service', code: error.responseCode || error.code || '' }));   // no words of the mail and no address
const port = await mailbox.listen(+(env.MAIL_PORT || 2525));
await mailbox.serve(env.MAIL_SOCKET);
console.log(JSON.stringify({ ready: 'mailbox', port }));
for (const name of ['SIGTERM', 'SIGINT']) process.on(name, async () => { await mailbox.stop(); process.exit(0); });
