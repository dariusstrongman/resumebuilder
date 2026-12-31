// Three yes-or-no facts about people who are away: is the plan paid, is the account locked, is the apply mark there. This server holds no key that opens anybody's row:
// it asks one function in the database (migrations/autopilot_accounts.sql), with a secret that opens only this one question.
export const accountsOf = ({ url, key, secret, get = fetch }) => async (ids) => {
  const reply = await get(`${url}/rest/v1/rpc/autopilot_accounts`, { method: 'POST', headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_secret: secret, p_ids: ids }), signal: AbortSignal.timeout(8000), redirect: 'error' });
  if (!reply.ok) { await reply.body?.cancel(); throw new Error('supabase ' + reply.status); }
  const rows = await reply.json(); if (!Array.isArray(rows)) throw new Error('supabase answer');
  const known = new Map(); for (const row of rows) { const id = String(row.id).toLowerCase(), old = known.get(id); known.set(id, old ? { id, plan: old.plan === true && row.plan, locked: old.locked !== false || row.locked, mark: old.mark === true && row.mark } : row); }   // twice, and they disagree: the stricter one counts
  // an account that is not there any more is a locked one
  return Object.fromEntries(ids.map((id) => { const row = known.get(id); return [id, row ? { plan: row.plan === true, locked: row.locked !== false, mark: row.mark === true } : { plan: false, locked: true, mark: false }]; }));
};
