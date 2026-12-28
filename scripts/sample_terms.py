"""The one rule for "N of M posting terms on the page" on the sample resumes.

A posting term counts only when the page has
  1. the exact words, in order (capital letters do not matter), or
  2. the same words with the last one in its plain singular or plural form (KPIs / KPI, blueprints / Blueprint), or
  3. its spelled-out or abbreviated form from SAME_AS below (quarterly business reviews / QBRs).
Nothing else counts: not another form of the word (troubleshoot is not Troubleshooting, preceptor is not Precepting),
not a synonym (patient education is not Patient Teaching), not a near miss (annual audit is not 2025 audit).
SAME_AS holds only true abbreviations of the same words; a synonym never goes in it.
"""
import re

SAME_AS = [
    ("medical-surgical", "med/surg", "med-surg"),
    ("quarterly business review", "QBR"),
    ("key performance indicator", "KPI"),
    ("Advanced Cardiovascular Life Support", "ACLS"),
    ("National Electrical Code", "NEC"),
    ("electrical metallic tubing", "EMT"),
]


def _numbers(word):
    """word plus its plain singular / plural."""
    out = {word}
    low = word.lower()
    if low.endswith("ies") and len(word) > 4:
        out.add(word[:-3] + "y")
    elif re.search(r"(ss|x|ch|sh)es$", low):
        out.add(word[:-2])
    elif low.endswith("s") and not low.endswith("ss"):
        out.add(word[:-1])
    elif re.search(r"[^aeiou]y$", low):
        out.add(word[:-1] + "ies")
    elif re.search(r"(ss|x|ch|sh)$", low):
        out.add(word + "es")
    else:
        out.add(word + "s")
    return out


def forms(term):
    def spread(t):
        head, _, last = t.rpartition(" ")
        return {(head + " " + w).strip() for w in _numbers(last)}
    out = spread(term)
    low = {f.lower() for f in out}
    for group in SAME_AS:
        if any(g.lower() in low for g in group):
            for g in group:
                out |= spread(g)
    return out


def term_re(term):
    alts = sorted(forms(term), key=len, reverse=True)
    body = "|".join(r"\s+".join(re.escape(w) for w in a.split()) for a in alts)
    return re.compile(r"(?<![A-Za-z0-9])(?:%s)(?![A-Za-z0-9])" % body, re.I)


def on_page(terms, text):
    """The terms that are really on the page, in the posting's order."""
    return [t for t in terms if term_re(t).search(text)]
