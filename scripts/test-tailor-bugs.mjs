// test-tailor-bugs.mjs (12-24, tailor-fix): class rules for the Tailor page. Nothing is sent; time is faked.
//  1 error wording per kind: a run (code/Pro) never says "not charged"; a server 5xx never says "check your connection"; cleanup never says "tailor"
//  2 one tool_start per visit: every call sits in one helper
//  3 no native form submit: the Tailor form has no action/method and an inline guard that runs before any script loads
//  4 no double checkout: every button that leaves for Stripe keeps a "leaving" flag so the finally block does not re-enable it
//  5 downloads: Word files are .docx with the openxml type, nowhere .doc / application/msword
// Run: node scripts/test-tailor-bugs.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const rd = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
let bad = 0;
const ok = (c, m, seen) => { if (!c) bad++; console.log(c ? 'pass' : 'FAIL', m, c ? '' : JSON.stringify(seen)); };

// 1 wording
const ctx = { globalThis: {} }; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(rd('assets/friendly-error.js'), ctx);
const fe = ctx.ATSFriendlyError;
const server = Object.assign(new Error('server error'), { name: 'ServerError', status: 502 });
const net = new Error('network error');
const timeout = Object.assign(new Error('x'), { name: 'TimeoutError' });
for (const [label, err] of [['server 5xx', server], ['network', net], ['timeout', timeout]]) {
  const run = fe(err, 'tailorRun'); const pay = fe(err, 'tailor');
  ok(!/not charged/i.test(run), `${label}, code/Pro run: never claims "not charged"`, run);
  ok(/email/i.test(run), `${label}, code/Pro run: tells the customer to check email`, run);
  ok(/not charged/i.test(pay), `${label}, pay-first order: says nothing was charged (only a checkout was opened)`, pay);
}
ok(!/connection/i.test(fe(server, 'tailorRun')) && !/connection/i.test(fe(server, 'tailor')), 'server 5xx: not blamed on the customer connection', fe(server, 'tailor'));
ok(/connection/i.test(fe(net, 'tailor')), 'network: asks to check the connection', fe(net, 'tailor'));
ok(!/tailor/i.test(fe('x', 'tailorRun', 'cleanup')) && !/tailor/i.test(fe(server, 'tailor', 'cleanup')), 'cleanup runs never say "tailor"', fe('x', 'tailorRun', 'cleanup'));
ok(!/raw|stack|undefined/i.test(fe(new Error('TypeError: x is undefined'), 'tailorRun')), 'unreviewed error text never reaches the page', fe(new Error('TypeError: x is undefined'), 'tailorRun'));

// 2 one tool_start
const ws = rd('assets/tailor-workspace.js');
const starts = ws.match(/toolStart\(/g) || [];
ok(starts.length === 1, 'tailor-workspace.js calls toolStart in exactly one place (startTool)', starts.length);
ok(/function openEditor[\s\S]{0,400}?\n\}/.exec(ws)?.[0].includes('toolStart') === false, 'openEditor does not fire tool_start', '');

ok(/function startTool\(always = true\)/.test(ws) && (ws.match(/startTool\(false\)/g) || []).length === 2, 'a resume read or save counts as a start only after a mode is picked (Clean up is never counted as Tailor)', '');

// 3 no native submit
const page = rd('tailor/index.html');
const form = /<form id="generate"[^>]*>/.exec(page)?.[0] || '';
ok(!/\saction=/.test(form) && !/method=/i.test(form), 'Tailor form has no action or method (a native submit can never put the email in the address)', form);
ok(/onsubmit="[^"]*preventDefault/.test(form), 'Tailor form has an inline submit guard before the script loads', form);

ok(!/form\.action/.test(ws), 'the workspace never reads form.action (the form has none, so it would point at /tailor/ itself)', '');
ok(/if \(answer\?\.payment_url\) \{\s+leaving = true;\s+releaseLater\(\);\s+goToCheckout\(answer\.payment_url, order/.test(ws) && !/from-home/.test(ws), 'a pay-first order goes straight to Stripe from the Tailor page (one press, no second page of ours)', '');

// 4 no double checkout
const flow = rd('assets/tailor-flow.js'), app = rd('app.js');
for (const [name, src] of [['tailor-flow.js', flow], ['tailor-workspace.js', ws], ['app.js', app]]) {
  ok(/let leaving = false|var leaving = false/.test(src) && /if \(!leaving\)/.test(src), `${name}: the button stays off once the page is leaving for checkout`, '');
}

// 5 downloads
for (const f of ['success.html', 'assets/tailor-progress.js']) {
  const s = rd(f);
  ok(!/application\/msword/.test(s) && !/resume\.doc['"]/.test(s) && !/cover_letter\.doc['"]/.test(s), `${f}: Word files are .docx, not .doc`, '');
}
// 6 timing wording is one number everywhere
for (const f of ['success.html', 'tailor/index.html', 'index.html']) ok(!/about 30 seconds|Allow a few minutes for delivery/.test(rd(f)), `${f}: no stale delivery time`, '');

// 7 (12-24, money review) a customer who leaves the slow dialog keeps the order; the page says "email" only when there is one
const prog = rd('assets/tailor-progress.js');
ok(/if \(!dialog\.isConnected && !result\?\.pending && text\) \{[\s\S]{0,420}return restoreWorkspaceResult\(\)/.test(prog), 'done() keeps a late answer after the dialog was left (saved and offered again)', '');
ok(/email \? 'Close and check my email' : 'Close'/.test(prog), 'the close button mentions email only when there is one', '');
ok(/atshack:tailor-left', \{ detail: \{ email: !!email \}/.test(prog) && /Keep this page open/.test(ws), 'the left-the-page message has a no-email wording', '');
// 8 strip-pay-ids: only a fresh visit drops the saved order id; reload, back and unknown navigation types (old Safari) keep it
function stripRun(navType, stored, url = 'https://x.test/success.html') {
  const store = new Map(stored ? [['atshack.paysid:/success.html', stored]] : []);
  const win = {};
  const loc = new URL(url);
  const context = { window: win, URL, location: loc, history: { state: null, replaceState() {} },
    sessionStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) },
    performance: { getEntriesByType: () => (navType === undefined ? [] : [{ type: navType }]) } };
  vm.runInNewContext(rd('assets/strip-pay-ids.js'), context);
  return win.__atshackSid;
}
ok(stripRun('reload', 'cs_a') === 'cs_a', 'reload keeps the order id', stripRun('reload', 'cs_a'));
ok(stripRun('back_forward', 'cs_a') === 'cs_a', 'back keeps the order id', stripRun('back_forward', 'cs_a'));
ok(stripRun(undefined, 'cs_a') === 'cs_a', 'no navigation timing (old Safari) keeps the order id', stripRun(undefined, 'cs_a'));
ok(stripRun('navigate', 'cs_a') === null, 'a fresh visit never reuses an old order id', stripRun('navigate', 'cs_a'));
ok(stripRun('navigate', null, 'https://x.test/success.html?session_id=cs_new') === 'cs_new', 'a new order id in the address is used', '');
process.exit(bad ? 1 : 0);
