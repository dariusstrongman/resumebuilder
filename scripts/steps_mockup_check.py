#!/usr/bin/env python3
"""Check the home step previews against the tailor, delivery email, and sample data."""

import json
from html.parser import HTMLParser
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
VOID = set("area base br col embed hr img input link meta param source track wbr".split())
COPY_ATTRIBUTES = {"alt", "placeholder", "title"}
SAMPLE_ID = "junior-data-analyst"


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


def sample_from(path):
    data = json.loads((ROOT / path).read_text(encoding="utf-8"))
    return next(sample for sample in data["samples"] if sample["id"] == SAMPLE_ID)


def tailor_region(attrs):
    panel_classes = {"resume-pane", "posting-pane", "action-card"}
    return next(iter(panel_classes.intersection(attrs.get("class", "").split())), None)


def main():
    examples = PreviewCopy("index.html", lambda attrs: attrs.get("data-step-preview")).labels
    product = PreviewCopy("tailor/index.html", tailor_region, source=True).labels
    expected_previews = {"workspace", "checkout", "inbox"}
    if set(examples) != expected_previews or set(product) != {"resume-pane", "posting-pane", "action-card"}:
        print("FAIL: Expected the three home previews and their three tailor source panels.")
        return 1

    sample = sample_from("scripts/sample_facts.json")
    person = sample_from("scripts/sample_originals.json")
    word_count = len(sample["posting"].split())
    count = len(sample["matched"])
    filename = f"{SAMPLE_ID}.pdf"
    upload = {filename, sample["posting"]}
    if "0 words" in product["posting-pane"]:
        suffix = "word" if word_count == 1 else "words"
        upload.add(f"{word_count} {suffix}")
    attachments = {f"{person['name'].replace(' ', '-')}-tailored.{ext}" for ext in ("pdf", "docx")}
    delivery = attachments | set(sample["matched"]) | {f"{count} of {count}"}
    email_path = "email-templates/tailored-resume-reference.txt"
    email_copy = {line for line in (ROOT / email_path).read_text(encoding="utf-8").splitlines()
                  if line and not line.startswith("#")}
    checks = (
        ("workspace", "tailor/index.html and the Junior Data Analyst sample",
         product["resume-pane"] | product["posting-pane"] | upload, upload),
        ("checkout", "tailor/index.html", product["action-card"], set()),
        ("inbox", f"{email_path} and the Junior Data Analyst sample", email_copy | delivery,
         email_copy | delivery),
    )

    passed = True
    for name, path, allowed, required in checks:
        labels = examples[name]
        for label in sorted(labels - allowed):
            print(f"FAIL {name}: {label!r} is absent from {path}")
            passed = False
        for label in sorted(required - labels):
            print(f"FAIL {name}: {label!r} is missing from the preview")
            passed = False
        if not labels:
            print(f"FAIL {name}: No preview labels found")
            passed = False
    if passed:
        print("All three previews match the tailor copy, delivery email reference, and sample facts.")
    return 0 if passed else 1


if __name__ == "__main__":
    raise SystemExit(main())
