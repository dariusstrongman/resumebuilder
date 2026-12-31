#!/usr/bin/env python
"""atshack_dupe_check.py - class check for template filler repeated across ATSHack content pages (seo-notindexed-1225).

Why: Google crawled many role, skill, blog and specialty pages and left them out of its index because they read alike
(same sentences, same section skeleton). This reads only the page body (<main>), splits it into sentences and fails when:
  1. SENTENCE   a sentence of 8+ words appears word for word on 3 or more pages of the same family
  2. SKELETON   a page shares 2 or more H2 headings, word for word, with 2 or more other pages of its family
Family = the folder (skills/, resume-examples/, blog/) or the page group (specialty resume pages, sample pages).
Shared template text (CTA blocks that are the same by design) is listed in ALLOW.

  py scripts/atshack_dupe_check.py [--repo DIR] [--family NAME]
  py scripts/atshack_dupe_check.py --selftest
Exit 0 = clean, 1 = failures listed (family, rule, text, pages).
"""
import argparse, glob, html, os, re, sys, tempfile
from collections import defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FAMILIES = {
    "skills": ["skills/*.html"],
    "resume-examples": ["resume-examples/*.html"],
    "blog": ["blog/*.html"],
    "specialty": ["healthcare-resume.html", "nursing-resume.html", "teacher-resume.html", "trades-resume.html",
                  "sales-resume.html", "federal-resume.html", "military-to-civilian-resume.html"],
    "samples": ["sample-resume*.html"],
}
# Text that is shared on purpose (same CTA on every page of a family).
ALLOW = (
    "bring your experience and the posting", "rewritten from what you have actually done",
    "upload your resume. paste the job posting", "your next application deserves its own resume",
    "your resume, for this posting", "paste a job description and get the words it is scanning for",
    "paste your bullets and see which ones are weak", "$1 for a pdf and a word file", "tailor my resume", "get a tailored, ats-optimized pdf with matched keywords",
)
H2_CHROME = {"questions", "on this page", "your next application deserves its own resume.", "want yours rewritten like this?",
             "the resume she sent, and the one atshack wrote."}
SKIP_SENT = {"samples"}   # the sample pages show the same applicant's before/after sheets by design
MIN_WORDS = 8
SENT_PAGES = 3
H2_SAME = 2


def body_of(src):
    m = re.search(r"<main\b.*?</main>", src, re.S | re.I)
    s = m.group(0) if m else src
    s = re.sub(r'<p class="page-updated">.*?</p>', " ", s, flags=re.S)  # 12-29: the date line is the same by design
    return re.sub(r"<(script|style|dialog|template|nav|aside)\b.*?</\1>", " ", s, flags=re.S | re.I)


def norm(t):
    t = html.unescape(re.sub(r"<[^>]+>", " ", t))
    return re.sub(r"\s+", " ", t).strip().lower()


def sentences(body):
    text = re.sub(r"</(p|li|h\d|div|summary|td|th|tr)>", ". ", body, flags=re.I)
    for s in re.split(r"(?<=[.!?:])\s+", norm(text)):
        s = s.strip(" .!?:")
        if len(s.split()) >= MIN_WORDS and not any(a in s for a in ALLOW):
            yield s


def h2s(body):
    return {norm(h) for h in re.findall(r"<h2\b[^>]*>(.*?)</h2>", body, re.S | re.I) if norm(h) and norm(h) not in H2_CHROME}


def run(repo, only=None):
    fails = []
    for fam, pats in FAMILIES.items():
        if only and fam != only:
            continue
        pages = {}
        for pat in pats:
            for p in sorted(glob.glob(os.path.join(repo, pat))):
                rel = os.path.relpath(p, repo).replace(os.sep, "/")
                if rel.endswith("/index.html"):
                    continue
                with open(p, encoding="utf-8") as fh:
                    pages[rel] = body_of(fh.read())
        sent, heads = defaultdict(set), defaultdict(set)
        for rel, b in pages.items():
            for s in set(sentences(b)):
                sent[s].add(rel)
            for h in h2s(b):
                heads[h].add(rel)
        for s, ps in sent.items():
            if fam not in SKIP_SENT and len(ps) >= SENT_PAGES:
                fails.append((fam, "SENTENCE", s[:110], sorted(ps)))
        shared = defaultdict(list)
        for h, ps in heads.items():
            if len(ps) >= SENT_PAGES:
                for p in ps:
                    shared[p].append(h)
        for p, hs in shared.items():
            if len(hs) >= H2_SAME:
                fails.append((fam, "SKELETON", " | ".join(sorted(hs))[:140], [p]))
    return fails


def selftest():
    with tempfile.TemporaryDirectory() as d:
        os.makedirs(os.path.join(d, "skills"))
        line = "This exact filler sentence is repeated on every single page of the family."
        for i in range(3):
            with open(os.path.join(d, "skills", f"s{i}.html"), "w", encoding="utf-8") as fh:
                fh.write(f"<main><h2>Sample bullets</h2><h2>Adjacent keywords</h2><p>{line}</p><p>Unique text number {i} about a tool.</p></main>")
        got = {f[1] for f in run(d, "skills")}
        assert got == {"SENTENCE", "SKELETON"}, got
        for i in range(3):
            with open(os.path.join(d, "skills", f"s{i}.html"), "w", encoding="utf-8") as fh:
                fh.write(f"<main><h2>Heading {i}</h2><p>Unique sentence number {i} written for this page alone today.</p></main>")
        assert not run(d, "skills")
    print("SELFTEST OK")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--repo", default=ROOT)
    ap.add_argument("--family")
    ap.add_argument("--selftest", action="store_true")
    a = ap.parse_args()
    if a.selftest:
        selftest()
        sys.exit(0)
    f = run(a.repo, a.family)
    for fam, rule, text, pages in f:
        print(f"[{fam}] {rule}: {text}\n    {', '.join(pages)}")
    print(f"DUPE CHECK: {len(f)} failure(s)")
    sys.exit(1 if f else 0)
