// live_step.mjs (01-01): prints the code step of the separate workflow "ATSHack - Suggested answers". node server/suggest/live_step.mjs > OUT
// The module and the no-AI rule are the same text the tests and the page use. _tools/n8n_v2/suggest_live.py puts in who may use it, the keys, the meter and the two writers the resume workflow has.
import { readFileSync } from 'node:fs';
const at = (p) => readFileSync(new URL(p, import.meta.url), 'utf8').replace(/\r\n/g, '\n'), once = (t, a, b) => { if (t.split(a).length !== 2) throw new Error('not there once: ' + a); return t.replace(a, () => b); };
const words = once(at('../../assets/better-wording.js').replace(/^\/\*[\s\S]*?\*\/\n/, ''), 'globalThis.ATSBetterWording = { offer: offer, noAi: noAi };', 'return noAi;'), module = at('./suggest_answer.mjs').replace(/^export /gm, '');
process.stdout.write(`// Made by server/suggest/live_step.mjs and suggest_live.py, never edited here. Nothing a person sends is written down: no run is kept, no error carries their words.
const ALLOW = new Set(/*ALLOW*/[]), BUCKET = /*BUCKET*/'suggest', WRITER = /*WRITER*/undefined;
const LIMITS = { questions: 30, personCents: 100, dayCents: /*DAY_CENTS*/200 }, ROUND = 8;      // a day: questions and cents of one person, cents of everybody. ROUND: what one round can cost at most, set aside before it runs
/*WRITERS*/
const noAi = ${words.trim()}
${module}
const say = (x, status = 200) => [{ json: { status, body: x } }], str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : ''), list = (v, n) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object').slice(0, n) : []);
try {
    const who = await authUser(this); if (!who) return say({ ok: false, why: 'sign-in' }, 401); if (!ALLOW.has(who.id)) return say({ ok: false, why: 'not-yet' }, 403);
    const input = { ask: str(body.ask, 2000), posting: str(body.posting, 20000), form: str(body.form, 20000), company: str(body.company, 120), title: str(body.title, 160), max: Math.max(0, Math.min(5000, Number(body.max) || 0)) || undefined, required: body.required === true, options: [], person: who.id,
        resumes: list(body.resumes, 2).map((r, i) => ({ id: 'r' + (i + 1), text: str(r.text, 16000) })).filter((r) => r.text), earlier: list(body.earlier, 12).map((e) => ({ ask: str(e.ask, 300), text: str(e.text, 1500) })),
        taps: list(body.taps, 4).map((t) => ({ ask: str(t.ask, 200), answer: str(t.answer, 80), what: str(t.what, 60), skill: str(t.skill, 60) })), reader: 'gpt-6-luna', model: WRITER, picker: WRITER };
    const closed = gate(input, noAi); if (closed) return say({ ok: true, suggestions: [], why: closed });      // costs nothing and does not count
    // the count must work: no count, no writing. All rules have room or nothing is counted
    const take = async (rules) => { let r = null; try { r = await this.helpers.httpRequest({ method: 'POST', url: SUPABASE_URL + '/rest/v1/rpc/atshack_rate_take', headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY, 'Content-Type': 'application/json' }, body: { p_rules: rules }, json: true, timeout: 6000 }); if (typeof r === 'string') r = JSON.parse(r); } catch (_) { return 'later'; } return r && r.ok === true ? '' : r && r.ok === false ? 'limit' : 'later'; };
    const no = await take([{ bucket: BUCKET + ':person', key: who.id, limit: LIMITS.questions, window: 86400 }]); if (no) return say({ ok: false, why: no });
    // money: one row is one cent, once for the person and once for everybody. Set aside before a call, then the real cost stays and the rest is given back
    const pots = [[BUCKET + ':cents-of', who.id, LIMITS.personCents], [BUCKET + ':cents', 'all', LIMITS.dayCents]]; let aside = 0, spent = 0, full = ''; const open = new Set();
    // several questions can end together and pick the same rows: a delete says which rows it really took, and it goes on until n are gone
    const back = async (n) => { for (const [bucket, key] of pots) for (let left = n, turn = 0; left > 0 && turn < 25; turn++) {
        const at = SUPABASE_URL + '/rest/v1/atshack_rate_hits?', headers = { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY, Prefer: 'return=representation' }, read = (r) => { const l = typeof r === 'string' ? JSON.parse(r || '[]') : r; return Array.isArray(l) ? l : []; };
        const ids = read(await this.helpers.httpRequest({ method: 'GET', url: at + 'select=id&bucket=eq.' + bucket + '&key=eq.' + key + '&order=id.desc&limit=' + left, headers, json: true, timeout: 6000 })).map((r) => Number(r.id)).filter(Number.isInteger); if (!ids.length) break;
        left -= read(await this.helpers.httpRequest({ method: 'DELETE', url: at + 'select=id&id=in.(' + ids.join(',') + ')', headers, json: true, timeout: 6000 })).length; } };
    const put = async (n) => { for (let did = 0; did < n;) { const k = Math.min(3, n - did), why = await take(pots.flatMap(([bucket, key, limit]) => Array.from({ length: k }, () => ({ bucket, key, limit: limit - k + 1, window: 86400 })))); if (why) { try { await back(did); } catch (_) {} return why; } did += k; aside += k; if (did >= n) return ''; } return ''; };
    const room = async () => { const need = Math.ceil(spent - 1e-9) + ROUND - aside; if (need <= 0) return; const had = aside; full = await put(need); if (full) { aside = had; throw new Error(full); } };
    const priced = (model, inT, outT) => { const k = Object.keys(__AI_PRICES).filter((x) => String(model).startsWith(x)).sort((a, b) => b.length - a.length)[0], p = __AI_PRICES[k] || [5, 25]; return (inT * p[0] + outT * p[1]) / 1e4; };      // cents
    const until = Date.now() + 38000; let begun = null;
    const call = async ({ model, system, user, tokens, effort }) => {
        const most = priced(model, (system.length + user.length) / 3, tokens); let r = null;
        try {
            if (/^claude/.test(model)) r = await anthropicPost.call(this, { model, max_tokens: tokens, system, output_config: { effort }, messages: [{ role: 'user', content: user }] }, until, false);
            else r = await __aiMeter(this, this.helpers.httpRequest({ method: 'POST', url: 'https://api.openai.com/v1/chat/completions', headers: { Authorization: 'Bearer ' + KEYS.openai, 'Content-Type': 'application/json' }, json: true, timeout: Math.max(1, until - Date.now()),
                body: { model, max_completion_tokens: tokens, reasoning_effort: effort, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] } }));
        } finally { const u = r && r.usage; spent += u ? priced(model, Number(u.input_tokens || u.prompt_tokens || 0) + Number(u.cache_creation_input_tokens || 0) + Number(u.cache_read_input_tokens || 0), Number(u.output_tokens || u.completion_tokens || 0)) : most; }      // no answer: it may have been paid all the same
        return /^claude/.test(model) ? anthropicText(r) : String(r?.choices?.[0]?.message?.content || '');
    };
    const ai = async (x) => { if (until - Date.now() < 3000) throw new Error('late'); if (x.system === RULES || !begun) { begun = room(); } await begun; const p = call(x); open.add(p); try { return await p; } finally { open.delete(p); } };
    let told; try { told = await suggest(input, { ai, noAi }); } catch (_) { told = { ok: false, why: full || 'later' }; }
    await Promise.allSettled([...open]); try { await back(aside - Math.ceil(spent - 1e-9)); } catch (_) {}      // not given back: it stays counted, never the other way round
    return say(told);
} catch (_) { return say({ ok: false, why: 'later' }); }      // never the message: it can hold what a person typed
`);
