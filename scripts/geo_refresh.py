#!/usr/bin/env python
"""One call after any words change: dates, date lines, schema, llms files, then the check (12-29).

  py scripts/geo_refresh.py [--pending a.html,b.html]
--pending leaves pages owned by another open branch untouched. After that branch merges, run it once with no flag.
"""
import subprocess
import sys

from gen_sitemaps import ROOT


def main():
    pending = sys.argv[sys.argv.index("--pending") + 1] if "--pending" in sys.argv else ""
    names = [name for name in pending.split(",") if name]
    before = {name: (ROOT / name).read_bytes() for name in names}
    skip = ["--skip", pending] if pending else []
    code = 0
    for step in (["grader_embed.py", "--write"], ["gen_sitemaps.py", "--write"], ["page_updated.py", "--write", *skip],
                 ["seo_schema.py", "--write"], ["gen_llms.py", "--write"]):
        code = subprocess.run([sys.executable, str(ROOT / "scripts" / step[0]), *step[1:]], stdout=subprocess.DEVNULL).returncode or code
        for name, data in before.items():
            (ROOT / name).write_bytes(data)
    check = subprocess.run([sys.executable, str(ROOT / "scripts/geo_check.py"), *(["--pending", pending] if pending else [])],
                           capture_output=True, text=True)
    print(check.stdout + check.stderr)  # printed here: an inherited stdout is lost under the Windows py launcher
    return check.returncode or code


if __name__ == "__main__":
    sys.exit(main())
