// The calls of AUTOPILOT-CALLS.md. dashboard.mjs gives them here after it knows who is asking; the door has let them through only for chosen members.
export const AUTOPILOT_CALLS = [['GET', '/autopilot', 0], ['PUT', '/autopilot', 8e6], ['POST', '/autopilot/(fits|first|start|pause|resume|withdraw|yes|no)', 60000], ['GET', '/autopilot/(log)', 0]];
export async function autopilotCall(pilot, { method, part, person, read, before = 0 }) {   // -> [status, value]
  if (!pilot) return [404, { ok: false, reason: 'off' }];
  const ok = (value) => [value.reason === 'often' ? 429 : 200, value];
  if (method === 'GET' && !part) return ok(pilot.state(person));
  if (method === 'GET' && part === 'log') return ok(await pilot.log(person, Number.isSafeInteger(before) ? before : 0));
  if (method === 'POST' && part === 'pause') return ok(await pilot.pause(person));       // these two always work, whatever is switched off
  if (method === 'POST' && part === 'withdraw') return ok(await pilot.withdraw(person));
  if (method === 'POST' && part === 'no') return ok(pilot.no(person, await read(60000)));
  if (!pilot.on(person)) return [200, { ok: false, reason: 'off' }];
  const said = await read(method === 'PUT' ? 8e6 : 60000);
  try {
    if (method === 'PUT' && !part) return ok(await pilot.put(person, said));
    if (method === 'POST' && part === 'fits') return ok(await pilot.fits(person, said.rules));
    if (method === 'POST' && part === 'first') return ok(await pilot.first(person, said));
  } catch (error) { if (error.message === 'search') return [200, { ok: false, reason: 'search', ...(error.why ? { why: error.why } : {}) }]; throw error; }
  if (method === 'POST' && part === 'yes') return ok(pilot.yes(person, said));
  if (method === 'POST' && part === 'start') return ok(pilot.start(person, said));
  if (method === 'POST' && part === 'resume') return ok(pilot.resume(person));
  return [404, {}];
}
