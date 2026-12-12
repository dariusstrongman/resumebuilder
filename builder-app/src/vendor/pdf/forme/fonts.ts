import type { PdfFontRequest } from "../hooks/use-register-fonts";
import type { FormeFont } from "@formepdf/react";
import { prepareFontBytes } from "@reactive-resume/fonts/files";
const cache = new Map<string, Promise<Uint8Array>>();
export async function loadFonts(requests: readonly PdfFontRequest[], _webFontBaseUrl?: string, _fontMirrorUrl?: string): Promise<{ fonts: FormeFont[]; warnings: string[]; missing: string[] }> {
 const fonts = await Promise.all(requests.map(async request => {
   const url = new URL(request.src, globalThis.location.origin);
   if (url.origin !== globalThis.location.origin || !url.pathname.startsWith("/builder/fonts/")) throw new Error("Only bundled resume fonts are supported.");
   let bytes = cache.get(url.href);
   if (!bytes) { bytes = fetch(url, { redirect: "error" }).then(async response => { if (!response.ok) throw new Error(`Font failed: ${response.status}`); return prepareFontBytes(new Uint8Array(await response.arrayBuffer())); }); cache.set(url.href, bytes); bytes.catch(() => cache.delete(url.href)); }
   return { family: request.family, weight: request.weight, italic: request.italic, src: await bytes };
 }));
 return { fonts, warnings: [], missing: [] };
}
