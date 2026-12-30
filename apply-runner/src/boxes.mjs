import { createRequire } from 'node:module';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';

// The same launch() as Playwright's chromium, but every browser runs in a container of its own (deploy/launcher.py starts it).
// One connection to the launcher is one container: when it closes, for whatever reason, the container is gone.
const join = (a, b) => { a.pipe(b).pipe(a); for (const end of [a, b]) { end.on('error', () => {}); end.on('close', () => { a.destroy(); b.destroy(); }); } };

export function boxes({ launcher, companies }) {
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
  return {
    async launch({ args = [], timeout = 60000 } = {}) {
      const port = +args.join(' ').match(/MAP \* 127\.0\.0\.1:(\d+)/)?.[1];
      if (!port) throw new Error('A browser container only opens the fake company server');
      const token = randomBytes(24).toString('hex'), company = await door(port);
      const far = net.connect(launcher);
      far.write(JSON.stringify({ port, company, token, args }) + '\n');
      const near = net.createServer((from) => { near.close(); join(from, far); });
      await new Promise((done) => near.listen(0, '127.0.0.1', done));
      far.on('error', () => {}); far.on('close', () => near.close());
      try {
        const browser = await playwright.chromium.connect(`ws://127.0.0.1:${near.address().port}/${token}`, { timeout });
        const close = browser.close.bind(browser);
        browser.close = async () => { try { await Promise.race([close(), new Promise((done) => setTimeout(done, 3000))]); } finally { far.destroy(); } };
        browser.kill = () => far.destroy();
        return browser;
      } catch (error) { far.destroy(); near.close(); throw error; }
    }
  };
}
export const browsers = (env = process.env) => env.RUNNER_LAUNCHER ? boxes({ launcher: env.RUNNER_LAUNCHER, companies: env.RUNNER_COMPANIES }) : null;
