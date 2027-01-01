// grader-relay (12-15): the site posts the grader email report here; this function adds the shared token
// (secret GRADER_RELAY_SECRET, never in the browser) and the visitor IP, then forwards to the n8n lead workflow.
// Deploy: py _tools/n8n_v2/grader_relay_deploy.py (verify_jwt off: the site is public, n8n checks the token).
const UPSTREAM = "https://n8n.stromation.com/webhook/grader-email-report";
const ORIGINS = ["https://atshack.com", "https://www.atshack.com"];

function cors(origin: string | null) {
  const allow = origin && ORIGINS.includes(origin) ? origin : ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type",
    "Vary": "Origin",
  };
}
const json = (status: number, body: unknown, origin: string | null) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors(origin), "Content-Type": "application/json" },
  });

// Match FT_CLEAN in n8n_v2/first_touch_patch.py.
function cleanFirstTouch(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const ft = value as Record<string, unknown>;
  try {
    const tag = (v: unknown, n: number) => {
      const s = String(v == null ? "" : v).trim().toLowerCase().slice(0, n);
      return /^[a-z0-9][a-z0-9_.+-]*$/.test(s) ? s : "";
    };
    const url = (v: unknown, n: number) => {
      const s = String(v == null ? "" : v).trim().slice(0, n);
      return /^[\x21-\x7e]+$/.test(s) && !/[?#]/.test(s) ? s : "";
    };
    const ref = url(ft.ref, 200);
    const land = url(ft.land, 120);
    const fields = {
      src: tag(ft.src, 40), med: tag(ft.med, 40), camp: tag(ft.camp, 60),
      ref: /^https?:\/\//.test(ref) ? ref : "", land: land.startsWith("/") ? land : "",
    };
    const entries = Object.entries(fields).filter(([, v]) => v);
    return entries.length ? Object.fromEntries(entries) : null;
  } catch (_) {
    return null;
  }
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return json(405, { ok: false, error: "method" }, origin);
  const secret = Deno.env.get("GRADER_RELAY_SECRET");
  if (!secret) return json(503, { ok: false, error: "temporary" }, origin);

  const raw = await req.text();
  if (raw.length > 200_000) return json(413, { ok: false, error: "too_large" }, origin);
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(raw);
  } catch (_) {
    return json(400, { ok: false, error: "bad_json" }, origin);
  }
  if (!body || typeof body !== "object" || Array.isArray(body) ||
      body.mode !== "grade-email" || typeof body.email !== "string" || body.email.length > 200 ||
      typeof body.resume !== "string" || !body.grade || typeof body.grade !== "object") {
    return json(400, { ok: false, error: "bad_request" }, origin);
  }
  // Visitor IP as Cloudflare/Supabase saw it (last hop appended by the edge, not the visitor-supplied first entries).
  const forwarded = (req.headers.get("x-forwarded-for") || "").split(",").map((v) => v.trim()).filter(Boolean);
  const ip = (req.headers.get("cf-connecting-ip") || forwarded[0] || "").trim();
  const ft = cleanFirstTouch(body.ft);

  try {
    const up = await fetch(UPSTREAM, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-atshack-secret": secret,
        ...(ip ? { "x-atshack-client-ip": ip } : {}),
      },
      body: JSON.stringify({ mode: body.mode, email: body.email, grade: body.grade, resume: body.resume,
        ...(ft ? { ft } : {}),
        // the box for tips (01-01): false = only the report. Left out = a page opened before the box existed.
        ...(typeof body.tips === "boolean" ? { tips: body.tips } : {}),
        ...(body.test_run ? { test_run: body.test_run } : {}) }),
      signal: AbortSignal.timeout(58_000),
    });
    const text = await up.text();
    return new Response(text, {
      status: up.status,
      headers: { ...cors(origin), "Content-Type": up.headers.get("content-type") || "application/json" },
    });
  } catch (_) {
    return json(503, { ok: false, error: "temporary", message: "Something went wrong, please try again." }, origin);
  }
});
