"""No sample resume is cut off: the last line of text on every sample picture lies inside the frame the visitor sees.

    py scripts/sample_frame_check.py [--root DIR] [--list] [page ...]      390, 768, 1440 and 1920 px wide; --list prints every cut
                                                                            picture, also faded decoration

It reads the pictures themselves: rows with ink are text lines, and whatever clips the picture (overflow, max-height) decides what is
seen. So it needs no private files and catches a new picture that is taller than an old frame, which is how the home hero lost its
Education line on 12-29. One thing may run out of its frame: a small page used as decoration (at most 160 px wide, nobody can read it)
that has faded out completely before the frame ends.
"""
import argparse
import functools
import http.server
import subprocess
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

WIDTHS = ((390, 844), (768, 1024), (1440, 900), (1920, 1080))
MEASURE = r"""async () => {
  const lines = {}, out = [];
  // rows of the picture that hold ink, joined into text lines: [top, bottom] in 0..1 of the picture's height
  const read = img => {
    const key = img.currentSrc; if (lines[key]) return lines[key];
    const h = Math.min(1200, img.naturalHeight), w = Math.round(img.naturalWidth * h / img.naturalHeight), c = document.createElement('canvas');
    c.width = w; c.height = h; const x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(img, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h).data, rows = [];
    for (let y = 0; y < h; y++) { let ink = 0; for (let i = Math.round(w * .04); i < w * .96; i++) { const k = (y * w + i) * 4; if (d[k] + d[k + 1] + d[k + 2] < 480) ink++; } rows.push(ink > 1); }
    const L = []; let s = -1; for (let y = 0; y <= h; y++) { if (rows[y] && s < 0) s = y; if (!rows[y] && s >= 0) { if (y - s > 2) L.push([s / h, y / h]); s = -1; } }
    return lines[key] = L;
  };
  for (const img of document.querySelectorAll('img[src*="samples/"]')) {
    if (/hero\/person|samples\/(atshack|modern|executive|bold)\.png/.test(img.src)) continue;
    img.loading = 'eager'; try { await img.decode(); } catch (e) { continue; }
    const r = img.getBoundingClientRect(); if (r.width < 40 || !img.getClientRects().length) continue;
    let bottom = r.bottom, top = r.top, by = '';
    const own = [...getComputedStyle(img).maskImage.matchAll(/rgba\(0, 0, 0, 0\) ([\d.]+)%/g)].map(m => +m[1])[0] ?? 999;
    for (let e = img.parentElement; e && e !== document.body; e = e.parentElement) {
      const s = getComputedStyle(e), b = e.getBoundingClientRect();
      if (s.overflowY !== 'visible' && s.overflowY !== 'auto' && s.overflowY !== 'scroll') { if (b.bottom < bottom - .5) { bottom = b.bottom; by = e.className || e.tagName; } top = Math.max(top, b.top); }
    }
    const L = read(img); if (!L.length) continue;
    let seen = (bottom - r.top) / r.height, eps = .6 / r.height;
    const cs = getComputedStyle(img), whole = r.width * img.naturalHeight / img.naturalWidth;  // object-fit: cover cuts the picture inside its own box
    if (cs.objectFit === 'cover' && whole > r.height + 1) { const off = parseFloat(cs.objectPosition.split(' ')[1]) / 100 || 0; seen = ((whole - r.height) * off + Math.min(bottom, r.bottom) - r.top) / whole; eps = .6 / whole; by = by || 'object-fit'; }
    const lost = L.filter(l => l[1] > seen + eps).length, half = L.some(l => l[0] < seen - eps && l[1] > seen + eps);
    if (lost) out.push({src: img.currentSrc.replace(/.*samples/, 'samples').replace(/\?.*/, ''), by, lost, half, fine: img.offsetWidth <= 160 && own <= seen * 100 + .5, seen: Math.round(seen * 1000) / 10,
      last: Math.round(L[L.length - 1][1] * 1000) / 10});
  }
  return out;
}"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default=str(Path(__file__).resolve().parent.parent))
    ap.add_argument("--list", action="store_true")
    ap.add_argument("pages", nargs="*")
    a = ap.parse_args()
    root = Path(a.root)
    pages = a.pages or sorted(f.relative_to(root).as_posix() for f in root.rglob("*.html")
                              if f.relative_to(root).parts[0] not in ("shots", "builder-app", "node_modules", "email-templates") and b"samples/" in f.read_bytes())
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(root)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{srv.server_port}/"
    fails, meant = {}, {}
    with sync_playwright() as p:
        b = p.chromium.launch()
        for w, h in WIDTHS:
            ctx = b.new_context(viewport={"width": w, "height": h}, reduced_motion="reduce")
            ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith((base, "data:")) else r.abort())
            pg = ctx.new_page()
            for f in pages:
                pg.goto(base + f, wait_until="load")
                for x in pg.evaluate(MEASURE):
                    why = f"{x['src']} in .{x['by'].split(' ')[0]}: {x['lost']} lines hidden, frame ends at {x['seen']}%, text at {x['last']}%" + (", cut mid-line" if x["half"] else "")
                    (meant if x["fine"] else fails).setdefault(why, []).append(f"{f} {w}")
            ctx.close()
        b.close()
    if a.list:
        for k, v in meant.items():
            print(f"faded decoration: {k}  [{len(v)}x, {v[0]}]")
    for k, v in list(fails.items())[:60]:
        print(f"FAIL {k}  [{len(v)}x, {v[0]}]")
    print(f"sample_frame_check: {len(pages)} pages x {len(WIDTHS)} widths, {len(fails)} failures")
    raise SystemExit(1 if fails else 0)


if __name__ == "__main__":
    main()
