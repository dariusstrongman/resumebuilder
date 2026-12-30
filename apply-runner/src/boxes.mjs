import { createRequire } from 'node:module';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';

// The same launch() as Playwright's chromium, but every browser runs in a container of its own (deploy/launcher.py starts it).
// One connection to the launcher is one container: when it closes, for whatever reason, the container is gone.
const join = (a, b) => { a.pipe(b).pipe(a); for (const end of [a, b]) { end.on('error', () => {}); end.on('close', () => { a.destroy(); b.destroy(); }); } };

export function boxes({ launcher, companies, log = (why) => console.error(JSON.stringify({ waiting: why })) }) {
  const playwright = createRequire(import.meta.url)('/opt/box/node_modules/playwright');   // the same version as in the browser container
  const doors = new Map();   // port of a fake company server -> socket file the containers can see
  const door = (port) => {
    if (!doors.has(port)) doors.set(port, new Promise((done, fail) => {
      const name = `${randomBytes(8).toString('hex')}.sock`, file = path.join(companies, name);
      const server = net.createServer((from) => join(from, net.connect(port, '127.0.0.1')));
      server.on('error', fail); server.unref();
      server.listen(file, () => { fs.chmodSync(file, 0o666); process.on('exit', () => fs.rmSync(file, { force: true })); done(name); });
    }));
    return doors.get(port);
  };
  const once = async (job, timeout) => {
    const token = randomBytes(24).toString('hex'), far = net.connect(launcher);
    far.write(JSON.stringify({ ...job, token }) + '\n');
    const near = net.createServer((from) => { near.close(); join(from, far); });
    await new Promise((done) => near.listen(0, '127.0.0.1', done));
    const gone = new Promise((_, fail) => { far.on('error', () => {}); far.on('close', () => { near.close(); fail(new Error('No browser container')); }); });
    gone.catch(() => {});
    try {
      const browser = await Promise.race([playwright.chromium.connect(`ws://127.0.0.1:${near.address().port}/${token}`, { timeout }), gone]);
      const close = browser.close.bind(browser);
      browser.close = async () => { try { await Promise.race([close(), new Promise((done) => setTimeout(done, 3000))]); } finally { far.destroy(); } };
      // what this browser took: the launcher writes it down when the container goes. No file, no number
      browser.used = async () => { const file = path.join(path.dirname(launcher), 'used', token.slice(0, 32) + '.json'); for (let i = 0; i < 20; i++) { try { const { cpu, mb } = JSON.parse(fs.readFileSync(file, 'utf8')); return { cpu, mb }; } catch (_) { await new Promise((done) => setTimeout(done, 250)); } } return null; };
      return browser;
    } catch (error) { far.destroy(); near.close(); throw error; }
  };
  return {
    async launch({ args = [], timeout = 60000, company = '' } = {}) {
      const port = +args.join(' ').match(/MAP \* 127\.0\.0\.1:(\d+)/)?.[1];
      if (!port) throw new Error('A browser container only opens the fake company server');
      const job = { port, company: company || await door(port), args };
      // No launcher is our problem, not the job's: no page was opened. The job waits, and with it the line. Otherwise one restart hands the whole line to the people
      for (let turn = 0; ; turn++) {
        try { return await once(job, timeout); } catch (error) { if (turn % 20 === 0) log(String(error.message).split('\n')[0]); await new Promise((done) => setTimeout(done, Math.min(5000, 500 * (turn + 1)))); }
      }
    }
  };
}
export const browsers = (env = process.env) => env.RUNNER_LAUNCHER ? boxes({ launcher: env.RUNNER_LAUNCHER, companies: env.RUNNER_COMPANIES }) : null;
