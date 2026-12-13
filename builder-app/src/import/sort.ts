import { IMPORT_ENDPOINT, validateSource } from "./config";
import { parseResumeText } from "./fallback-parser";
import { reconcileImport } from "./reconcile";
import { parsedResumeSchema } from "./types";

export async function sortResumeText(
  text: string,
  options: {
    fetch?: typeof fetch;
    timeoutMs?: number;
    signal?: AbortSignal;
    // true = never send: parse in this browser only (home "Edit it myself" path and "Sort on this device only").
    local?: boolean;
  } = {},
) {
  validateSource(text);
  if (options.local)
    return { ...reconcileImport(text, parseResumeText(text)), onDevice: true };
  const controller = new AbortController();
  const cancel = () => controller.abort();
  options.signal?.addEventListener("abort", cancel, { once: true });
  if (options.signal?.aborted) controller.abort();
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let onDevice = false;
  let parsed;
  try {
    // Race also bounds non-cooperative fetch mocks and includes reading the response body.
    const expired = new Promise<never>((_, reject) => {
      timeout = setTimeout(() => {
        controller.abort();
        reject(new Error("timeout"));
      }, options.timeoutMs ?? 25_000);
      controller.signal.addEventListener(
        "abort",
        () => reject(new Error("cancelled")),
        { once: true },
      );
    });
    const request = async () => {
      const response = await (options.fetch ?? fetch)(IMPORT_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
        signal: controller.signal,
        credentials: "omit",
        referrerPolicy: "no-referrer",
      });
      if (!response.ok) throw new Error("response");
      const body = await response.json();
      if (body?.ok !== true) throw new Error("response");
      return parsedResumeSchema.parse(body.parsed);
    };
    parsed = await Promise.race([request(), expired]);
  } catch {
    parsed = parseResumeText(text);
    onDevice = true;
  } finally {
    clearTimeout(timeout);
    options.signal?.removeEventListener("abort", cancel);
  }
  return { ...reconcileImport(text, parsed), onDevice };
}
