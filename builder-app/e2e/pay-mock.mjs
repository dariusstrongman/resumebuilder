// Existing browser checks are not about payment: they stand in for the pay workflow so the download button opens.
// The REAL flow (Stripe test checkout, server verify, Pro, cancel, refresh) is proven by _tools/atshack_builder_pay_check.py.
const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "content-type",
  "access-control-allow-methods": "POST, OPTIONS",
};
export async function mockPay(target, state = { unlocked: true, via: "paid" }) {
  await target.route("**/webhook/builder-pay-v2", async (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS")
      return route.fulfill({ status: 204, headers: cors });
    const body = JSON.parse(req.postData() || "{}");
    const json =
      body.action === "create_session"
        ? {
            ok: true,
            url: "https://checkout.stripe.com/c/pay/cs_test_mock",
            session_id: "cs_test_mock",
          }
        : { ok: true, ...state };
    await route.fulfill({
      status: 200,
      headers: { ...cors, "content-type": "application/json" },
      body: JSON.stringify(json),
    });
  });
  return target;
}
