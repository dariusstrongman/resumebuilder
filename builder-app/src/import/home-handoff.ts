// The home page tool's "Edit it myself" path (index.html + /assets/handoff.js putBuilder, 12-12).
// The home page stores {resumeText, file, fileName, at} in this browser's IndexedDB under key "builder";
// this reads it ONCE, deletes it, and returns it. Nothing is sent anywhere. Older than 30 minutes = ignored.
// tailorSession (12-12): the paid Tailor Checkout session id the tailor success page sends with "Open in the builder", so a resume
// already paid through the Tailor downloads here with no second $1. It is only a claim: the pay workflow asks Stripe.
export type HomeHandoff = { text: string; file?: File; tailorSession?: string };
const TAILOR_SESSION = /^cs_(test|live)_[A-Za-z0-9]{10,250}$/;

const DB = "atshack-handoff";
const STORE = "h";
const KEY = "builder";
const MAX_AGE = 30 * 60 * 1000;

export function takeHomeHandoff(): Promise<HomeHandoff | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === "undefined") return resolve(null);
    let req: IDBOpenDBRequest;
    try {
      req = indexedDB.open(DB, 1);
    } catch {
      return resolve(null);
    }
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onerror = () => resolve(null);
    req.onsuccess = () => {
      const db = req.result;
      let value: unknown = null;
      try {
        const tx = db.transaction(STORE, "readwrite");
        const store = tx.objectStore(STORE);
        const get = store.get(KEY);
        get.onsuccess = () => {
          value = get.result ?? null;
          store.delete(KEY);
        };
        tx.oncomplete = () => {
          db.close();
          resolve(parse(value));
        };
        tx.onerror = () => {
          db.close();
          resolve(null);
        };
      } catch {
        db.close();
        resolve(null);
      }
    };
  });
}

function parse(v: unknown): HomeHandoff | null {
  if (!v || typeof v !== "object") return null;
  const r = v as {
    resumeText?: unknown;
    file?: unknown;
    fileName?: unknown;
    tailorSession?: unknown;
    at?: unknown;
  };
  if (typeof r.at !== "number" || Date.now() - r.at > MAX_AGE) return null;
  const tailorSession =
    typeof r.tailorSession === "string" && TAILOR_SESSION.test(r.tailorSession)
      ? r.tailorSession
      : undefined;
  if (r.file instanceof Blob) {
    const name =
      typeof r.fileName === "string" && r.fileName ? r.fileName : "resume";
    const file =
      r.file instanceof File
        ? r.file
        : new File([r.file], name, { type: r.file.type });
    return { text: "", file, tailorSession };
  }
  if (typeof r.resumeText === "string" && r.resumeText.trim())
    return { text: r.resumeText, tailorSession };
  return null;
}
