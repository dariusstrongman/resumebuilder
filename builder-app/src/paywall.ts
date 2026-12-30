import { downloadReadiness, EMPTY_RESUME_MESSAGE } from "./readiness";
import type { ResumeData } from "./vendor/schema/resume/data";

/** The $1 download. The browser never decides on its own that a resume is paid for: every unlock comes from the
 * pay workflow (n8n, sol@ "ATSHack v2 - Builder Pay"), which asks Stripe whether the Checkout session is paid and
 * unused, or asks Supabase whether the signed-in member has Pro. localStorage only remembers WHICH session to ask about. */
const ENDPOINT =
  (import.meta.env?.VITE_PAY_ENDPOINT as string | undefined) ||
  "https://n8n.stromation.com/webhook/builder-pay-v2";
export const DOWNLOAD_FORMAT = "PDF + Word";
export const PRICE_LABEL = `$1 · ${DOWNLOAD_FORMAT}`;
export const PRO_LABEL = "Included with Pro";
/** The same one-line trust note every pay button on atshack.com carries (site source: assets/trust-line.txt). */
export const TRUST_LINE =
  "Secure checkout by Stripe · Free fix or refund if it breaks · Questions? contact@atshack.com";
const PAID_PREFIX = "atshack.pay.";
/** A resume that came from the Tailor success page remembers WHICH paid Tailor session to ask about (12-12: no second $1). */
const TAILOR_PREFIX = "atshack.tailor.";

export type Access = {
  unlocked: boolean;
  via: "pro" | "paid" | null;
  /** How a "paid" unlock was made on the server: "tailor" (a Tailor order) or "pack" (a 10-pack credit spent on this resume). */
  source?: "tailor" | "pack";
};

async function call(body: Record<string, unknown>) {
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (res.status === 400 && json.error === "empty_resume")
    throw new Error(EMPTY_RESUME_MESSAGE);
  if (!res.ok || json.ok !== true)
    throw new Error(
      res.status === 429
        ? "Too many tries. Wait a minute and try again."
        : "We could not reach the payment service. Try again in a moment.",
    );
  return json;
}

export const paidSession = (resumeId: string): string =>
  localStorage.getItem(PAID_PREFIX + resumeId) || "";
export const rememberPaidSession = (resumeId: string, sessionId: string) =>
  localStorage.setItem(PAID_PREFIX + resumeId, sessionId);
export const forgetPaidSession = (resumeId: string) =>
  localStorage.removeItem(PAID_PREFIX + resumeId);

export const tailorSession = (resumeId: string): string =>
  localStorage.getItem(TAILOR_PREFIX + resumeId) || "";
export const rememberTailorSession = (resumeId: string, sessionId: string) =>
  localStorage.setItem(TAILOR_PREFIX + resumeId, sessionId);
export const forgetTailorSession = (resumeId: string) =>
  localStorage.removeItem(TAILOR_PREFIX + resumeId);
/** Which resumes the server called open last time. It only decides whether a price is SHOWN; every paid file still asks the server. */
const OPEN_PREFIX = "atshack.open.";
const rememberOpen = (resumeId: string, open: boolean) => {
  try {
    if (open) localStorage.setItem(OPEN_PREFIX + resumeId, "1");
    else localStorage.removeItem(OPEN_PREFIX + resumeId);
  } catch {
    /* no storage: the price shows, and the dialog still asks the server */
  }
};
export function looksCovered(resumeId: string): boolean {
  if (typeof localStorage === "undefined") return false;
  try {
    return Boolean(
      localStorage.getItem(OPEN_PREFIX + resumeId) ||
        paidSession(resumeId) ||
        tailorSession(resumeId) ||
        JSON.parse(localStorage.getItem("atsPlan") || "{}")?.pro === true,
    );
  } catch {
    return false;
  }
}
/** Reasons that mean the Tailor payment can never unlock this resume (a transient bind_failed is not one). */
const TAILOR_DEAD = new Set([
  "already_used",
  "refunded",
  "not_paid",
  "not_tailor",
  "bad_session",
  "unknown_session",
]);

/** Asks the server. Pro (signed in) wins; otherwise the remembered or given Checkout session is verified,
 * and a resume that came from a paid Tailor order sends that Tailor session too. */
export async function verifyAccess(
  resumeId: string,
  token?: string,
  sessionId?: string,
): Promise<Access> {
  const session = sessionId ?? paidSession(resumeId);
  const tailor = tailorSession(resumeId);
  // Always asks the server: with no session id it looks for a paid, unrefunded payment bound to this resume id.
  const json = await call({
    action: "verify_session",
    resume_id: resumeId,
    ...(token ? { access_token: token } : {}),
    ...(session ? { session_id: session } : {}),
    ...(tailor ? { tailor_session: tailor } : {}),
  });
  const via = json.via === "pro" || json.via === "paid" ? json.via : null;
  if (json.unlocked === true && via === "paid" && session)
    rememberPaidSession(resumeId, session);
  if (json.unlocked !== true && session && via === null && !token)
    forgetPaidSession(resumeId);
  if (
    json.unlocked !== true &&
    tailor &&
    !token &&
    typeof json.reason === "string" &&
    TAILOR_DEAD.has(json.reason)
  )
    forgetTailorSession(resumeId);
  const source =
    json.source === "tailor" || json.source === "pack"
      ? json.source
      : undefined;
  rememberOpen(resumeId, json.unlocked === true && via === "paid");
  return { unlocked: json.unlocked === true, via, source };
}

/** How many 10-pack credits the signed-in member has (0 when signed out or when the service is unreachable: the $1 button always stays). */
export async function packCredits(
  resumeId: string,
  token?: string,
): Promise<number> {
  if (!token) return 0;
  try {
    const json = await call({
      action: "pack_status",
      resume_id: resumeId,
      access_token: token,
    });
    return json.signed_in === true && typeof json.credits === "number"
      ? Math.max(0, Math.floor(json.credits))
      : 0;
  } catch {
    return 0;
  }
}

/** Spends exactly ONE pack credit on this resume (the server does it atomically and never twice for one resume, and never when
 * the resume is already unlocked). Returns the access plus whether a credit was spent. */
export async function usePackCredit(
  resumeId: string,
  data: ResumeData,
  token: string,
): Promise<
  Access & { spent: boolean; noCredit: boolean; creditsLeft?: number }
> {
  // Same rule as createCheckout: a credit is never spent on a resume that is not ready (the server refuses it too).
  const { ready, content } = downloadReadiness(data);
  if (!ready) throw new Error(EMPTY_RESUME_MESSAGE);
  const tailor = tailorSession(resumeId);
  const json = await call({
    action: "use_pack",
    content,
    resume_id: resumeId,
    access_token: token,
    ...(tailor ? { tailor_session: tailor } : {}),
  });
  const via = json.via === "pro" || json.via === "paid" ? json.via : null;
  const source =
    json.source === "tailor" || json.source === "pack"
      ? json.source
      : undefined;
  if (json.unlocked === true && via === "paid") rememberOpen(resumeId, true);
  return {
    unlocked: json.unlocked === true && via !== null,
    via,
    source,
    spent: json.spent === true,
    noCredit: json.reason === "no_credit",
    creditsLeft:
      typeof json.credits_left === "number" ? json.credits_left : undefined,
  };
}

/** What a 10-pack code box shows for a refused code (nothing is spent on any of these). */
export const CODE_REASON: Record<string, string> = {
  bad_code: "Use letters, numbers and dashes only.",
  unknown_code: "Code not found. Check it and try again.",
  used_up: "This code has no uses left.",
};
export const normalizeCode = (value: string) => value.replace(/\s/g, "").toUpperCase();

/** 12-21: a 10-pack code (the same code the Tailor's "Have a 10-pack code?" box takes) unlocks THIS resume, one use, once.
 * NO_CLIENT_ENTITLEMENT: only the server's answer unlocks; it spends atomically and never twice for one resume. */
export async function useCode(
  resumeId: string,
  data: ResumeData,
  code: string,
  token?: string,
): Promise<Access & { spent: boolean; reason?: string; usesLeft?: number }> {
  const { ready, content } = downloadReadiness(data);
  if (!ready) throw new Error(EMPTY_RESUME_MESSAGE);
  const tailor = tailorSession(resumeId);
  const json = await call({
    action: "use_code",
    code: normalizeCode(code),
    content,
    resume_id: resumeId,
    ...(token ? { access_token: token } : {}),
    ...(tailor ? { tailor_session: tailor } : {}),
  });
  const via = json.via === "pro" || json.via === "paid" ? json.via : null;
  const source =
    json.source === "tailor" || json.source === "pack" ? json.source : undefined;
  if (json.unlocked === true && via === "paid") rememberOpen(resumeId, true);
  return {
    unlocked: json.unlocked === true && via !== null,
    via,
    source,
    spent: json.spent === true,
    reason: typeof json.reason === "string" ? json.reason : undefined,
    usesLeft: typeof json.uses_left === "number" ? json.uses_left : undefined,
  };
}

/** Creates the $1 Stripe Checkout and returns its URL, or null when this resume is already paid (no second checkout). */
export async function createCheckout(
  resumeId: string,
  data: ResumeData,
  token?: string,
): Promise<string | null> {
  const { ready, content } = downloadReadiness(data);
  if (!ready) throw new Error(EMPTY_RESUME_MESSAGE);
  const json = await call({
    action: "create_session",
    content,
    resume_id: resumeId,
    return_origin: location.origin,
    ...(token ? { access_token: token } : {}),
    ...(tailorSession(resumeId)
      ? { tailor_session: tailorSession(resumeId) }
      : {}),
  });
  if (json.already_paid === true) return null;
  if (typeof json.url !== "string" || !json.url.startsWith("https://"))
    throw new Error("Checkout did not start. Try again.");
  if (typeof json.session_id === "string")
    window.ATSAnalytics?.rememberCheckout(json.session_id, { resumeId });
  return json.url;
}

/** Stripe sends the buyer back to /builder/?pay_session=cs_...#/r/<id> (paid) or ?pay_cancel=1 (cancelled).
 * Read once at page load, then the query is removed so a refresh or a shared link never replays it. */
export type PayReturn = { session?: string; cancelled?: boolean };
let pending: PayReturn | undefined = (() => {
  if (typeof location === "undefined") return undefined; // build-time prerender has no address
  const q = new URLSearchParams(location.search);
  const session =
    window.__atshackPaySession || q.get("pay_session") || undefined;
  const cancelled = q.has("pay_cancel");
  return session || cancelled ? { session, cancelled } : undefined;
})();
export function takePayReturn(): PayReturn | undefined {
  const taken = pending;
  pending = undefined;
  if (taken) history.replaceState(null, "", location.pathname + location.hash);
  return taken;
}
