import { IMPORT_ENDPOINT, validateSource } from "./config";
import { parseResumeText } from "./fallback-parser";
import { reconcileImport } from "./reconcile";
import { parsedResumeSchema } from "./types";

type SortOptions = {
  fetch?: typeof fetch;
  timeoutMs?: number;
  signal?: AbortSignal;
  retryDelaysMs?: readonly number[];
  // The person explicitly chose to keep their text in the browser.
  local?: boolean;
};

const retryableStatus = new Set([500, 502, 503, 504]);

function waitForRetry(delay: number, signal?: AbortSignal) {
  signal?.throwIfAborted();
  return new Promise<void>((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", abort);
      resolve();
    }, delay);
    signal?.addEventListener("abort", abort, { once: true });
  });
}

async function serverAttempt(text: string, options: SortOptions) {
  const controller = new AbortController();
  // Forward the caller's cancel by hand (AbortSignal.any is missing on older Safari).
  const signal = controller.signal;
  const forward = () => controller.abort(options.signal?.reason);
  options.signal?.throwIfAborted();
  options.signal?.addEventListener("abort", forward, { once: true });

  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 25_000);
  let abort: (() => void) | undefined;
  const interrupted = new Promise<never>((_, reject) => {
    abort = () => reject(signal.reason);
    signal.addEventListener("abort", abort, { once: true });
  });
  const request = async () => {
    const response = await (options.fetch ?? fetch)(IMPORT_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
      signal,
      credentials: "omit",
      referrerPolicy: "no-referrer",
    });
    if (!response.ok) return { retry: retryableStatus.has(response.status) };
    try {
      const body = await response.json();
      const parsed = body?.ok === true && parsedResumeSchema.safeParse(body.parsed);
      if (parsed && parsed.success) return { parsed: parsed.data };
    } catch (error) {
      // Invalid JSON is final. An interrupted body read or a network error can be retried.
      if (!(error instanceof SyntaxError)) throw error;
    }
    return { retry: false };
  };
  try {
    // Bound the body read and fetch implementations that ignore the signal.
    return await Promise.race([interrupted, request()]);
  } catch {
    options.signal?.throwIfAborted();
    return { retry: true };
  } finally {
    clearTimeout(timeout);
    if (abort) signal.removeEventListener("abort", abort);
    options.signal?.removeEventListener("abort", forward);
  }
}

export async function sortResumeText(text: string, options: SortOptions = {}) {
  validateSource(text);
  options.signal?.throwIfAborted();
  if (!options.local) {
    const delays = options.retryDelaysMs ?? [1500, 3000];
    for (let attempt = 0; ; attempt++) {
      const result = await serverAttempt(text, options);
      options.signal?.throwIfAborted();
      if (result.parsed) return { ...reconcileImport(text, result.parsed), onDevice: false };
      if (!result.retry || attempt >= Math.min(delays.length, 2)) break;
      await waitForRetry(delays[attempt], options.signal);
    }
  }
  return { ...reconcileImport(text, parseResumeText(text)), onDevice: true };
}
