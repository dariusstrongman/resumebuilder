// api_stub.mjs (12-31): a stand-in for the developers' API of the account page (assets/account-api.js), on this computer only. Invented key, no payment.
// apiStub({ key: false, free, credits, buy, blocked, revoked, held, recent, email, anyCode: any 8 digits are right, checkout: (pack) -> address }) -> S with S.answer(method, path, body), S.fail: a code to answer every write with, S.log
export function apiStub(o = {}) {
  const at = (h) => new Date(Date.now() - h * 36e5).toISOString();
  const S = { log: [], fail: '', code: '12345678', key: o.key === false ? null : { prefix: 'atk_live_', last4: '7f2c', created_at: '2026-12-28T18:00:00Z', active: !o.revoked, free_calls_left: o.free ?? 14, credits: o.credits ?? 40, credits_reserved: o.held || 0, paid_blocked: !!o.blocked, can_buy: o.buy !== false,
    recent: o.recent || [{ type: 'tailor', at: at(0), succeeded: true, free_call: true, credits: 0 }, { type: 'grade', at: at(.3), succeeded: true, free_call: false, credits: 1 }, { type: 'cover', at: '2026-12-29T18:00:00Z', succeeded: false, free_call: false, credits: 0 }] } };
  const account = () => ({ email: o.email || 'marisol.vega@example.com', key: S.key, packs: [{ pack: 'p10', usd_cents: 1000, credits: 40 }, { pack: 'p25', usd_cents: 2500, credits: 100 }, { pack: 'p50', usd_cents: 5000, credits: 200 }], credit_cost: { tailor: 2, grade: 1, cover: 1 } }), no = (code, status = 400) => ({ status, body: { error: { code } } });
  S.answer = async (method, path, body) => {
    S.log.push([method, path, body]); if (S.down) return no('down', 500); if (method !== 'GET' && S.fail) return no(S.fail);
    if (path === 'account/key' && method === 'GET') return { body: account() }; if (path === 'account/code') return { body: { ok: true } };
    if (path === 'account/key' || path === 'account/key/replace') { if (body.code !== S.code && !(o.anyCode && /^\d{8}$/.test(body.code))) return no('wrong_code'); if (!S.key) Object.assign(S.key = apiStub({ free: 20, credits: 0, recent: [] }).key, o.anyCode ? { created_at: new Date().toISOString() } : {}); S.key.last4 = '9b41'; return { body: { account: account(), api_key: 'atk_live_invented_only_for_this_test_9b41' } }; }
    if (path === 'account/checkout') return o.checkout ? { body: { checkout_url: o.checkout(body.pack) } } : no('billing_unavailable'); return no('none', 404);
  };
  S.credit = (n) => { if (S.key) S.key.credits += n; };
  return S;
}
