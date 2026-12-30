// job-feed (12-30): the "Jobs for you" tab asks here. NOT DEPLOYED. Rules and limits: ../_shared/job-feed/core.mjs and migrations/job_feed.sql.
// Deploy:  node scripts/job_feed_engine.mjs && supabase functions deploy job-feed     (sign-in is checked below, by the Supabase account server)
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import '../_shared/job-feed/stub.mjs';
import '../_shared/job-feed/posting-match.js';
import { answer } from '../_shared/job-feed/core.mjs';
import { stillOpen } from '../_shared/job-feed/open.mjs';

// deno-lint-ignore no-explicit-any
delete (globalThis as any).document;   // only the check needed the stand-in page
const HOME = 'https://www.atshack.com';
const head = { 'Access-Control-Allow-Origin': HOME, 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST', Vary: 'Origin', 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
const say = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: head });
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });
const rpc = async (name: string, args: Record<string, unknown>) => { const { data, error } = await db.rpc(name, args); if (error) throw new Error(name + ': ' + error.code); return data; };

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: head });
  if (req.method !== 'POST') return say(405, { ok: false, why: 'method' });
  try {
    const token = (req.headers.get('Authorization') || '').replace(/^Bearer /, '');
    const { data, error } = await db.auth.getUser(token);
    if (error || !data.user) return say(401, { ok: false, why: 'sign-in' });
    const raw = await req.text(); if (raw.length > 16000) return say(413, { ok: false, why: 'size' });
    let body; try { body = JSON.parse(raw); } catch { return say(400, { ok: false, why: 'body' }); }
    // deno-lint-ignore no-explicit-any
    const r = await answer({ rpc, check: (globalThis as any).ATSPosting.check, stillOpen: (url: string, title: string) => stillOpen(url, title), clock: () => performance.now() }, data.user.id, body);
    return say(r.status, r.body);
  } catch (e) { console.error('job-feed', (e as Error).message); return say(500, { ok: false, why: 'server' }); }
});
