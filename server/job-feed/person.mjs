// person.mjs (12-30): who is asking, read from Supabase with the visitor's OWN sign-in and the public key. This server holds no key that opens anybody
// else's row: Supabase's row rules ("own rows only") decide. Resume text lives in memory for one request: never stored, never logged.
import { createHash } from 'node:crypto';
const md5 = (t) => createHash('md5').update(t, 'utf8').digest('hex'), left = (t, n) => (t.length <= n ? t : [...t].slice(0, n).join(''));
const trimmed = (t) => [...String(t ?? '').replace(/^ +| +$/g, '')].length >= 50;   // the same test as length(trim(...)) >= 50 in SQL

/** What the person told us they have done (migrations/did_this.sql), beside the resume and never in it. The stamp changes with it, so the kept numbers are counted again. */
export const withSaid = (resumes, said) => (said.length ? resumes.map((r) => ({ ...r, said, stamp: md5(r.stamp + '\n' + said.join('\n')) })) : resumes);

const BYTES = 3e6;
export function supabase(url, key, { get = fetch, ms = 8000 } = {}) {
  async function ask(path, token, most) {
    let r; try { r = await get(url + path, { headers: { apikey: key, Authorization: 'Bearer ' + token, Accept: 'application/json' }, signal: AbortSignal.timeout(ms), redirect: 'error' }); } catch { throw Object.assign(new Error('supabase'), { code: 'supabase-away' }); }
    if (r.status === 401 || r.status === 403) { await r.body?.cancel(); throw Object.assign(new Error('supabase'), { code: 'sign-in' }); }
    if (!r.ok) { await r.body?.cancel(); throw Object.assign(new Error('supabase'), { code: 'supabase-' + r.status }); }
    if (!most) return r.json();
    const parts = []; let size = 0;      // a person can write long rows into their own table: over the limit only their own list fails, and the server's memory is safe
    for await (const p of r.body) { size += p.length; if (size > most) throw Object.assign(new Error('supabase'), { code: 'too-much' }); parts.push(p); }      // leaving the loop closes the answer
    return JSON.parse(Buffer.concat(parts).toString('utf8'));
  }
  return {
    /** { id, chosen }, or null when the sign-in is not good (any more). chosen: the account has the mark job_feed in app_metadata, which only our service key can write, never the person */
    async user(token) { try { const u = await ask('/auth/v1/user', token); return /^[\da-f-]{36}$/i.test(u?.id || '') ? { id: u.id, chosen: u.app_metadata?.job_feed === true } : null; } catch (e) { if (e.code === 'sign-in') return null; throw e; } },
    // the newest row decides, exactly as job_feed_person does in migrations/job_feed.sql
    async pro(user, token) { const [s] = await ask(`/rest/v1/subscriptions?select=plan,status&user_id=eq.${user}&order=created_at.desc&limit=1`, token); return !!s && ['pro_monthly', 'pro_yearly'].includes(s.plan) && s.status === 'active'; },
    async start(user, token) { const [p] = await ask(`/rest/v1/profiles?select=target_role,target_location,target_salary_min&id=eq.${user}`, token); return p ? { title: p.target_role, place: p.target_location, pay: p.target_salary_min } : null; },
    /** the one they brought along themselves (migrations/own_resumes.sql), in the same shape; null without one. 404: the table is not there (yet), the same as none */
    async own(user, token, id) {
      try { const [r] = await ask(`/rest/v1/own_resumes?select=id,body&user_id=eq.${user}${id ? '&id=eq.' + encodeURIComponent(id) : ''}&limit=1`, token); return r && trimmed(r.body) ? { id: r.id, text: left(r.body, 50000), stamp: md5(r.body) } : null; } catch (e) { if (e.code === 'supabase-404') return null; throw e; }
    },
    /** the table is not there (yet): the same as nothing said */
    async said(user, token) { try { return (await ask(`/rest/v1/did_this?select=thing&user_id=eq.${user}&order=created_at.desc&limit=200`, token)).map((r) => String(r.thing).slice(0, 120)).sort(); } catch (e) { if (e.code === 'supabase-404') return []; throw e; } },
    // their own stands first and always counts, then the newest we made
    async resumes(user, token, want) {
      const mine = this.own(user, token), said = this.said(user, token); mine.catch(() => {}); said.catch(() => {}); const good = [];
      for (let from = 0; good.length < want && from < 200; from += 10) {
        const part = await ask(`/rest/v1/resumes?select=id,tailored_resume_text&user_id=eq.${user}&tailored_resume_text=not.is.null&order=created_at.desc&limit=10&offset=${from}`, token);
        for (const r of part) if (good.length < want && trimmed(r.tailored_resume_text)) good.push({ id: r.id, text: left(r.tailored_resume_text, 50000), stamp: md5(r.tailored_resume_text) });
        if (part.length < 10) break;
      }
      const own = await mine; return withSaid((own ? [own, ...good] : good).slice(0, want), await said);
    },
    /** The person's own applications, newest first: read for one request, never stored, never logged. Not the notes, they can hold whole postings: Supabase only says which rows have our line "Stage: Saved". */
    async applications(user, token) {
      const cut = (t, n) => (typeof t === 'string' ? t.slice(0, n) : ''), mine = `user_id=eq.${user}&order=created_at.desc&limit=1000`;
      const [rows, saved] = await Promise.all([ask(`/rest/v1/applications?select=id,company,role,source_url,status&${mine}`, token, BYTES), ask(`/rest/v1/applications?select=id&status=eq.applied&notes=like.${encodeURIComponent('*[Job details kept by ATSHack]*\nStage: Saved*')}&${mine}`, token, BYTES)]), kept = new Set(saved.map((r) => r.id));
      return rows.map((r) => ({ company: cut(r.company, 300), role: cut(r.role, 300), source_url: cut(r.source_url, 1500), status: r.status, saved: kept.has(r.id) }));
    },
    async resume(user, token, id) { const [r] = await ask(`/rest/v1/resumes?select=id,tailored_resume_text&user_id=eq.${user}&id=eq.${encodeURIComponent(id)}&limit=1`, token); const x = r && trimmed(r.tailored_resume_text) ? { id: r.id, text: left(r.tailored_resume_text, 50000), stamp: md5(r.tailored_resume_text) } : r ? null : await this.own(user, token, id); return x && withSaid([x], await this.said(user, token))[0]; }
  };
}
