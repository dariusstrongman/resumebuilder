#!/usr/bin/env python3
"""Check the step pictures on the home page and How it works against the Tailor page, the order email and the sample data."""

import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from private_samples import PRIV  # noqa: E402


ROOT = Path(__file__).resolve().parents[1]
VOID = set("area base br col embed hr img input link meta param source track wbr".split())
COPY_ATTRIBUTES = {"alt", "placeholder", "title"}
PAGES = (("how-it-works.html", "assistant-store-manager"),)


def normalize(text):
    return " ".join(text.split())


class PreviewCopy(HTMLParser):
    """Collect labels within selected panels, including copy split by inline tags."""

    def __init__(self, path, region, *, source=False):
        super().__init__()
        self.region = region
        self.source = source
        self.labels = {}
        self.stack = []
        self.feed((ROOT / path).read_text(encoding="utf-8"))
        self.close()

    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        if not self.stack:
            name = self.region(attrs)
            if name is None:
                return
            if name in self.labels:
                raise ValueError(f"Duplicate copy region: {name}")
            self.labels[name] = set()
            self.current = self.labels[name]

        hidden = "hidden" in attrs or tag in {"script", "style", "template"}
        if self.stack:
            hidden = hidden or self.stack[-1][1]
        if not hidden:
            self.current.update(normalize(attrs[key]) for key in COPY_ATTRIBUTES & attrs.keys()
                                if attrs[key] and normalize(attrs[key]))
        if tag not in VOID:
            self.stack.append((tag, hidden, [], []))

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in VOID:
            self.handle_endtag(tag)

    def handle_data(self, data):
        if self.stack and not self.stack[-1][1]:
            _, _, text, direct = self.stack[-1]
            text.append(data)
            direct.append(data)

    def handle_endtag(self, tag):
        if not self.stack or self.stack[-1][0] != tag:
            return
        _, hidden, parts, direct = self.stack.pop()
        if hidden:
            return
        text = "".join(parts)
        label = normalize(text)
        if label and (self.source or normalize("".join(direct))):
            self.current.add(label)
        if self.stack:
            self.stack[-1][2].append(text)


def tailor_region(attrs):
    panel_classes = {"resume-pane", "posting-pane", "action-card"}
    return next(iter(panel_classes.intersection(attrs.get("class", "").split())), None)


def check(page, sample_id, product):
    """The three pictures on one page say only what the Tailor page, the order email and the sample say."""
    sample = next(s for s in json.loads((PRIV / "sample_facts.json").read_text(encoding="utf-8"))["samples"] if s["id"] == sample_id)
    name = next(s["name"] for s in json.loads((PRIV / "sample_originals.json").read_text(encoding="utf-8"))["samples"] if s["id"] == sample_id)
    examples = PreviewCopy(page, lambda attrs: attrs.get("data-step-preview")).labels
    if set(examples) != {"workspace", "checkout", "inbox"}:
        print(f"FAIL {page}: expected the three step pictures, found {sorted(examples)}")
        return False
    posting = normalize(sample["posting"]).replace("'", "\u2019")
    who = {f"{name}\u2019s old resume, one plain page"}
    workspace = product["resume-pane"] | product["posting-pane"] | who | set(sample["matched"]) | {
        t[0].upper() + t[1:] for t in sample["matched"]} | {posting, f"{len(posting.split())} words", f"{name.replace(' ', '-')}-resume.pdf"}
    email = {line.format(first=name.split()[0], role=sample["role"]) for line in
             (ROOT / "email-templates/tailored-resume-reference.txt").read_text(encoding="utf-8").splitlines() if line and not line.startswith("#")}
    passed = True
    for region, allowed, required in (
            ("workspace", workspace, {posting}),
            ("checkout", product["action-card"] | {t.removesuffix(" +$0.50") for t in product["action-card"]}, {"Add a matching cover letter", "+$0.50", "Tailor my resume \u00b7 $1.00"}),
            ("inbox", email , {f"{name.split()[0]}, your resume is ready", "Download your files"})):
        labels = {t for t in examples[region] if not re.search(r"one-page resume: " + re.escape(name), t, re.I)}
        for label in sorted(labels - allowed):
            print(f"FAIL {page} {region}: {label!r} is not in the product, the email or the sample")
            passed = False
        for label in sorted(required - labels):
            print(f"FAIL {page} {region}: {label!r} is missing from the picture")
            passed = False
    return passed


def check_home(product):
    """The home page's three drawings: the names, the prices and the subject line are the real ones."""
    first = next(s["name"] for s in json.loads((PRIV / "sample_originals.json").read_text(encoding="utf-8"))["samples"]
                 if s["id"] == "junior-data-analyst").split()[0]
    got = PreviewCopy("index.html", lambda attrs: attrs.get("data-step-preview")).labels
    want = {"workspace": {"Your resume", "The job posting"}, "checkout": {"$1", "+ $0.50 cover letter"},
            "inbox": {f"{first}, your resume is ready", "PDF", "Word", "9:41"}}
    passed = True
    for region, words in want.items():
        found = {t for t in got.get(region, ()) if "+" not in t or "$" in t}
        if found != words:
            print(f"FAIL index.html {region}: shows {sorted(found)}, expected {sorted(words)}")
            passed = False
    if not {"Your resume", "The job posting"} <= product["resume-pane"] | product["posting-pane"] or "+$0.50" not in product["action-card"] \
            or not any("$1.00" in t for t in product["action-card"]):
        print("FAIL index.html: a name or a price on the Tailor page has changed")
        passed = False
    return passed


def main():
    product = PreviewCopy("tailor/index.html", tailor_region, source=True).labels
    replace = PreviewCopy("tailor/index.html", lambda attrs: "replace" if "data-replace" in attrs else None, source=True).labels
    product["resume-pane"] |= replace.get("replace", set())
    results = [check(page, sample, product) for page, sample in PAGES] + [check_home(product)]
    if all(results):
        print("The step pictures on both pages match the Tailor page, the order email and the sample facts.")
    return 0 if all(results) else 1


if __name__ == "__main__":
    raise SystemExit(main())
