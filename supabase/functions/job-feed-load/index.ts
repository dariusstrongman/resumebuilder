// job-feed-load (12-30): the one door for the daily load (scripts/job_feed/3_send.mjs). NOT DEPLOYED. It can touch the job list and nothing else,
// so the machine that loads never holds a key to the whole database. The load has no signed-in person: supabase/config.toml turns the sign-in check
// off for this one function, and only a caller with JOB_FEED_LOAD_SECRET (24 characters or more) gets in.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const secret = Deno.env.get('JOB_FEED_LOAD_SECRET') || '';
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });
const MAY: Record<string, (b: Record<string, unknown>) => [string, Record<string, unknown>]> = {
  marks: (b) => ['job_feed_marks', { p_after: Number(b.after) || 0, p_max: 20000 }],
  put: (b) => ['job_feed_put', { p: b.jobs }],
  drop: (b) => ['job_feed_drop', { p_ids: b.ids }],
  done: () => ['job_feed_loaded', {}]
};
async function same(a: string, b: string) {
  const h = async (s: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))), [x, y] = [await h(a), await h(b)];
  return x.reduce((n, v, i) => n | (v ^ y[i]), 0) === 0;
}
Deno.serve(async (req: Request) => {
  if (req.method !== 'POST' || secret.length < 24 || !(await same(req.headers.get('x-load-secret') || '', secret))) return new Response('no', { status: 403 });
  try {
    const b = await req.json(), call = Object.hasOwn(MAY, b.do) && MAY[b.do](b); if (!call) return new Response('what?', { status: 400 });
    const { data, error } = await db.rpc(...call); if (error) throw new Error(call[0] + ' ' + error.code);
    return Response.json({ ok: true, data });
  } catch (e) { console.error('job-feed-load', (e as Error).message); return new Response('failed', { status: 500 }); }
});
