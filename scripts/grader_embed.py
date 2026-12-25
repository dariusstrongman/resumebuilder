"""One source for the free grader form, written into the pages as static HTML.

The markup lives in assets/grader-embed.js (TEMPLATE). Pages that should show the form without
running a script (search engines, slow phones, no layout shift) carry a copy between
<!--grader:start--> and <!--grader:end--> inside their data-grader-mount element. This writes
that copy and checks that it still matches.

  py scripts/grader_embed.py --write     refresh the copy in every page that has the two markers
  py scripts/grader_embed.py --check     exit 1 if a copy is stale or the form is on a page twice

A mount without the markers still works: grader-embed.js fills it in the browser.
"""
import argparse
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "assets/grader-embed.js"
SKIP = {"builder-app", "node_modules", "shots", ".git"}
BLOCK = re.compile(r"(<!--grader:start-->).*?(<!--grader:end-->)", re.S)


def read(path):
    with open(path, encoding="utf-8", newline="") as handle:
        return handle.read()


def template():
    match = re.search(r"var TEMPLATE = `(.*?)`;", read(SOURCE).replace("\r\n", "\n"), re.S)
    if not match or "${" in match[1]:
        raise SystemExit("grader_embed: TEMPLATE not found, or it is no longer plain HTML")
    return match[1]


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--write", action="store_true")
    mode.add_argument("--check", action="store_true")
    args = parser.parse_args()
    form, errors, pages = template(), [], 0
    for path in sorted(ROOT.rglob("*.html")):
        relative = path.relative_to(ROOT)
        if SKIP.intersection(relative.parts):
            continue
        source = read(path)
        if "data-grader-mount" not in source:
            continue
        pages += 1
        name = relative.as_posix()
        if not BLOCK.search(source):
            print(f"{name}: filled in the browser (no static copy)")
            continue
        newline = "\r\n" if "\r\n" in source else "\n"
        fresh = BLOCK.sub(lambda m: m[1] + form.replace("\n", newline) + m[2], source)
        if fresh.count('id="graderInput"') != 1:
            errors.append(f"{name}: the form must be on the page exactly once")
        if fresh == source:
            print(f"{name}: current")
        elif args.write:
            with open(path, "w", encoding="utf-8", newline="") as handle:
                handle.write(fresh)
            print(f"{name}: written")
        else:
            errors.append(f"{name}: stale copy, run py scripts/grader_embed.py --write")
    for error in errors:
        print("FAIL", error)
    print(f"GRADER FORM {'FAILED' if errors else 'OK'}: {pages} pages")
    return int(bool(errors))


if __name__ == "__main__":
    sys.exit(main())
