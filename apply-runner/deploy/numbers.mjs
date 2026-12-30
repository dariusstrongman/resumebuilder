// Day counts of the applications, for the owner's Control Center. A program of its own, started by a timer: when it fails or nobody listens at the other end, applying does not notice.
// It asks the runner over the socket on this machine and sends one signed message. No names, no jobs, no answers: src/track.mjs numbers() has none.
import { createHmac } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

export const sign = (token, time, body) => 'v1=' + createHmac('sha256', token).update(`v1\n${time}\n`).update(body).digest('hex');
export const ask = (socket, secret) => new Promise((done, no) => {
  const to = http.request({ socketPath: socket, path: '/numbers', headers: { 'x-door': secret }, timeout: 10000 }, async (reply) => { try { const all = []; for await (const part of reply) all.push(part); if (reply.statusCode !== 200) throw new Error('runner ' + reply.statusCode); done(JSON.parse(Buffer.concat(all))); } catch (error) { no(error); } });
  to.on('timeout', () => to.destroy(new Error('slow'))); to.on('error', no); to.end();
});
export async function send({ socket, secret, token, url, get = fetch, now = Date.now }) {
  const { real, rates, ...said } = await ask(socket, secret);
  if (!real) return 'practice: nothing is sent';
  const body = Buffer.from(JSON.stringify(said)), time = String(now());
  if (body.length > 8192) throw new Error('too long');
  const reply = await get(url, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000), headers: { 'Content-Type': 'application/json', 'X-CC-Time': time, 'X-CC-Signature': sign(token, time, body) }, body });
  if (!reply.ok) throw new Error('control center ' + reply.status);
  return 'sent';
}
if (process.argv[1] === import.meta.filename) {
  const read = (name) => fs.readFileSync(path.join(process.env.CREDENTIALS_DIRECTORY, name), 'utf8').trim();
  console.log(await send({ socket: process.env.RUNNER_SOCKET, secret: read('secret'), token: read('numbers-token'), url: process.env.NUMBERS_URL }).catch((error) => { process.exitCode = 1; return 'not sent: ' + String(error.message).slice(0, 60); }));
}
