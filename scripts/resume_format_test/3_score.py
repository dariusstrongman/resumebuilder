"""Step 3. Compare what each reader gave back with what the resume says.

  python 3_score.py OUT        writes OUT/scores.csv (one row per file and reader), OUT/parser.csv (OpenResume) and OUT/summary.json

Before comparing, both sides are lowercased and put in one Unicode form (NFKC, so a joined "fi" equals "fi"), and all dashes and
curly quotes are made plain. Accents are kept: "Munoz" does not match "Muñoz".

  lost     words of the resume that are missing from the output. Words the reader repeats do not count against it.
  whole    jobs that come out in one piece: title, employer and bullets all there, bullets in order, nothing from elsewhere between.
  dated    jobs whose own dates are the nearest date range to the title, at most 12 words away. Date ranges are found by pattern only.
  contact  email and phone found by pattern, website found as typed. name = full name with its accents.
  heads    section headings that start a line and are on a list of usual names.
  sects    the same, and the next words are that section's own first words.
"""
import csv, json, re, sys, unicodedata
from collections import Counter, defaultdict
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from people import LAYOUTS, PEOPLE, dates, headings, lines

BY_ID = {p["id"]: p for p in PEOPLE}
USUAL_NAMES = ["SUMMARY", "PROFESSIONAL SUMMARY", "PROFILE", "OBJECTIVE", "ABOUT ME", "WORK EXPERIENCE", "PROFESSIONAL EXPERIENCE", "EXPERIENCE", "EMPLOYMENT HISTORY",
               "EMPLOYMENT", "WORK HISTORY", "EDUCATION", "SKILLS", "TECHNICAL SKILLS", "LICENSES", "CERTIFICATIONS", "LICENSES AND CERTIFICATIONS"]
MON = r"(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)"
ONE = rf"(?:{MON}\.?\s+(?:'\d\d|\d{{4}})|(?:spring|summer|fall|winter)\s+\d{{4}}|\d{{1,2}}/\d{{4}}|\d\d\.\d{{4}}|\d{{4}}-\d\d|\d{{4}})"
RANGE = re.compile(rf"(?<![\w$/.-]){ONE}\s*(?:-|\bto\b)\s*(?:{ONE}|present|current|now)(?![\w/])")
EMAIL = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")
PHONE = re.compile(r"(?<![\w.])(?:\+?1[ .-]?)?\(?\d{3}\)?[ .-]?\d{3}[ .-]?\d{4}(?!\w)")


def norm(s, form="NFKC"):
    s = unicodedata.normalize(form, s).replace("\u00ad", "").replace("\ufeff", "").lower()
    return re.sub("[\u2018\u2019\u02bc]", "'", re.sub("[\u2010-\u2015\u2212]", "-", s))


def words(s): return re.findall(r"[^\W_]+", s)


def find(line, out, short_miss=0):
    """Places where a line's words sit in the output: windows of the same length that share at least 80% of the words.
    Lines under five words must match in full, unless short_miss lets lines of three or four words miss one."""
    n, need = len(line), Counter(line)
    if not n or len(out) < n: return []
    floor = 0.8 * n if n >= 5 else n - (short_miss if n >= 3 else 0)
    hits, have = [], Counter(out[:n])
    for i in range(len(out) - n + 1):
        if i:
            have[out[i - 1]] -= 1; have[out[i + n - 1]] += 1
        s = sum(min(c, have[w]) for w, c in need.items())
        if s >= floor and (n >= 5 or s < n or out[i:i + n] == line): hits.append((s, i))
    best = []
    for s, i in sorted(hits, key=lambda x: (-x[0], x[1])):
        if all(abs(i - j) >= n for j in best): best.append(i)
    return sorted(best)


def score(text, person, layout):
    truth = lines(person, layout)
    t, tw = norm(text), []
    spans = [(m.group(), m.start(), m.end()) for m in re.finditer(r"[^\W_]+", t)]
    out = [s[0] for s in spans]
    for _, s in truth: tw += words(norm(s))
    miss = Counter(tw) - Counter(out)
    strict = Counter(tw) - Counter(words(norm(text, "NFC")))
    r = dict(words=len(tw), lost=sum(miss.values()), lost_strict=sum(strict.values()))

    # jobs kept in one piece
    place = [(b, words(norm(s))) for b, s in truth]
    at = {i: find(w, out) for i, (b, w) in enumerate(place)}
    near = {i: find(w, out, 1) for i, (b, w) in enumerate(place)}
    whole = 0
    for k, j in enumerate(person["jobs"]):
        own = [i for i, (b, w) in enumerate(place) if b == f"job{k}"]
        title, bullets = own[0], own[4:]
        ok = False
        for a in near[title]:
            pos = [a]
            for i in (own[2],) + tuple(bullets):
                later = [x for x in near[i] if x > a]
                if not later: break
                pos.append(min(later))
            else:
                lo, hi = a, max(pos)
                # the same employer and city can be printed for two jobs, so a line shared with this job is not foreign
                same = {tuple(place[i][1]) for i in own}
                mine = {q for i, x in zip([title, own[2]] + bullets, pos) for q in range(x, x + len(place[i][1]))}
                other = [x for i, (b, w) in enumerate(place) if i not in own and len(w) >= 2 and tuple(w) not in same for x in at[i] if lo < x < hi and x not in mine]
                ok = pos[1:] == sorted(pos[1:]) and not other and hi - lo < 1.5 * sum(len(place[i][1]) for i in own) + 6
            if ok: break
        whole += ok

    # jobs with the right dates
    index = {s[1]: n for n, s in enumerate(spans)}
    ends = {s[2]: n for n, s in enumerate(spans)}
    ranges = []
    for m in RANGE.finditer(t):
        a = next((n for n, s in enumerate(spans) if s[1] >= m.start()), None)
        b = max(n for n, s in enumerate(spans) if s[2] <= m.end())
        ranges.append((a, b, re.sub(r"\s+", "", m.group())))
    dated = 0
    for k, j in enumerate(person["jobs"]):
        w, want = words(norm(j[0])), re.sub(r"\s+", "", norm(dates(person, j)))
        good = False
        for a in find(w, out):
            close = sorted((d, a2, g) for a2, b2, g in ranges for d in [a2 - (a + len(w)) if a2 >= a else a - b2 - 1] if 0 <= d <= 12)
            good |= bool(close) and close[0][2] == want
        dated += good
    r.update(jobs=len(person["jobs"]), whole=whole, dated=dated)

    # contact details
    e, ph = EMAIL.findall(t), PHONE.findall(t)
    digits = lambda s: re.sub(r"\D", "", s)[-10:]
    r["email"] = int(bool(e) and e[0] == person["email"])
    r["phone"] = int(bool(ph) and digits(ph[0]) == digits(person["phone"]))
    r["web"] = int(person["web"] in t)
    r["name"] = int(bool(find(words(norm(person["name"])), out)))
    r["contact_twice"] = int(e.count(person["email"]) > 1)

    # sections
    h, first = headings(layout), {}
    for b, s in truth:
        key = "jobs" if b == "job0" else b
        if key in h and key not in first: first[key] = [words(norm(s))]
    if layout == "skill-bars": first["skills"] = [words(norm(person["skills"][0][0]))]
    first["jobs"].append(words(norm(dates(person, person["jobs"][0]))))
    heads = sects = 0
    raw_lines = [re.sub(r"^\W+", "", unicodedata.normalize("NFKC", x)) for x in text.splitlines()]
    raw_lines = [x for x in raw_lines if x.strip()]
    for key, name in h.items():
        if name not in USUAL_NAMES: continue
        nw = words(name.lower())
        for i, ln in enumerate(raw_lines):
            joined = words(" ".join(raw_lines[i:i + 6]))
            if ln.startswith(name.split()[0]) and [x.lower() for x in joined[:len(nw)]] == nw and all(x.isupper() for x in joined[:len(nw)]):
                nxt = words(norm(" ".join(raw_lines[i:i + 6])))[len(nw):]
                heads += 1
                sects += any(sum(a == b for a, b in zip(nxt, f[:3])) >= min(2, len(f[:3])) for f in first[key])
                break
    r.update(sections=5, heads=heads, sects=sects)
    return r


def work(f):
    reader, kind, stem = f.parts[-3], f.parts[-2], f.stem
    pid, layout = stem.split("-", 1)
    return dict(reader=reader, kind=kind, layout=layout, person=pid, **score(f.read_text(encoding="utf-8"), BY_ID[pid], "one-column" if layout == "scan" else layout))


def parser_row(f):
    """OpenResume fills in a form, so its own boxes are scored: a job counts when one entry holds the title and that job's dates."""
    pid, layout = f.stem.split("-", 1)
    p, r = BY_ID[pid], json.loads(f.read_text())
    sq = lambda s: re.sub(r"\s+", "", norm(s))
    pr, got = r["profile"], r["workExperiences"]
    ok = title = 0
    for j in p["jobs"]:
        hit = [x for x in got if sq(j[0]) in (sq(x["jobTitle"]), sq(x["company"])) and sq(x["date"]) == sq(dates(p, j))]
        ok += bool(hit); title += any(sq(x["jobTitle"]) == sq(j[0]) for x in hit)
    edu = " ".join(json.dumps(x, ensure_ascii=False) for x in r["educations"])
    sk = json.dumps(r["skills"], ensure_ascii=False)
    return dict(reader="OpenResume", kind=f.parent.name, layout=layout, person=pid, jobs=len(p["jobs"]), entries=sum(bool(x["company"] or x["jobTitle"] or x["date"]) for x in got),
                job_and_dates=ok, title_box_right=title, name=int(sq(pr["name"]) == sq(p["name"])), email=int(sq(pr["email"]) == p["email"]),
                phone=int(re.sub(r"\D", "", pr["phone"])[-10:] == re.sub(r"\D", "", p["phone"])[-10:]),
                education=int(sq(p["edu"][0][0]) in sq(edu)), skills=int(all(sq(n) in sq(sk) for n, _ in p["skills"])))


def main(root):
    root = Path(root)
    files = sorted(f for f in (root / "raw").glob("*/*/*.txt"))
    with ProcessPoolExecutor(4) as ex: rows = list(ex.map(work, files, chunksize=20))
    prs = [parser_row(f) for f in sorted((root / "raw" / "OpenResume").glob("*/*.json"))]
    for name, rr in (("scores.csv", rows), ("parser.csv", prs)):
        with open(root / name, "w", newline="", encoding="utf-8") as fh:
            w = csv.DictWriter(fh, rr[0].keys(), lineterminator="\n"); w.writeheader(); w.writerows(rr)
    num = [k for k in rows[0] if isinstance(rows[0][k], int)]
    groups = defaultdict(lambda: Counter())
    for r in rows:
        for g in ((r["layout"], r["kind"], "all"), (r["layout"], r["kind"], r["reader"]), (r["layout"], "every", "all")):
            groups[g].update({k: r[k] for k in num}); groups[g]["n"] += 1
    pg = defaultdict(lambda: Counter())
    for r in prs:
        for g in ((r["layout"], r["kind"]), (r["layout"], "every")):
            pg[g].update({k: v for k, v in r.items() if isinstance(v, int)}); pg[g]["n"] += 1
    summary = dict(readings=len(rows) + len(prs), files=len({(r["kind"], r["layout"], r["person"]) for r in rows}),
                   text=[dict(layout=a, kind=b, reader=c, **v) for (a, b, c), v in groups.items()],
                   parser=[dict(layout=a, kind=b, **v) for (a, b), v in pg.items()])
    (root / "summary.json").write_text(json.dumps(summary, indent=0))
    pc = lambda a, b: f"{100 * a / b:6.1f}"
    print(f"{summary['files']} files, {len(rows)} text readings, {len(prs)} parser readings")
    for sel in ("layout", "reader"):
        print(f"\n{'':44}{'lost%':>7}{'whole':>7}{'dated':>7}{'email':>7}{'phone':>7}{'web':>7}{'name':>7}{'heads':>7}{'sects':>7}")
        for (a, b, c), g in groups.items():
            if (sel == "layout") != (c == "all"): continue
            if sel == "reader" and not (g["lost"] / g["words"] > .01 or g["whole"] < g["jobs"] or g["dated"] < g["jobs"] or g["email"] < g["n"]): continue
            print(f"{a:15}{b:13}{c:14}", pc(g["lost"], g["words"]), pc(g["whole"], g["jobs"]), pc(g["dated"], g["jobs"]), *(pc(g[k], g["n"]) for k in ("email", "phone", "web", "name")), pc(g["heads"], g["sections"]), pc(g["sects"], g["sections"]))
    print("\nOpenResume")
    for (a, b), g in pg.items(): print(f"{a:15}{b:13} jobs+dates {g['job_and_dates']}/{g['jobs']} title box {g['title_box_right']} name {g['name']} email {g['email']} phone {g['phone']} edu {g['education']} skills {g['skills']} of {g['n']}")


if __name__ == "__main__":
    main(sys.argv[1])
