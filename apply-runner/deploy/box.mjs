// Runs alone in the browser container: one Chromium for one job. The container has no network at all. Its two ways out are
// stdin/stdout (the runner drives the browser through it) and one socket file, behind which the fake company server sits.
import { createRequire } from 'node:module';
import net from 'node:net';
const { chromium } = createRequire('/opt/box/')('playwright');
const { port, company, token, args } = JSON.parse(process.env.JOB);
delete process.env.JOB;
net.createServer((from) => { const to = net.connect(`/company/${company}`); from.pipe(to).pipe(from); for (const end of [from, to]) end.on('error', () => { from.destroy(); to.destroy(); }); }).listen(port, '127.0.0.1');
const server = await chromium.launchServer({ headless: true, chromiumSandbox: true, host: '127.0.0.1', wsPath: '/' + token, args });   // the token keeps a page from finding this door
const door = net.connect(+new URL(server.wsEndpoint()).port, '127.0.0.1'), over = () => process.exit(0);
process.stdin.pipe(door).pipe(process.stdout);
for (const end of [door, process.stdin, process.stdout]) { end.on('error', over); end.on('close', over); }
server.on('close', over);
