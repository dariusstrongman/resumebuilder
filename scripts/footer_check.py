"""footer_check.py (01-01): the copyright line carries no year, so it is right every year without a script. Exit 1 when a page or the builder has one."""
import re, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
files = [f for f in subprocess.check_output(["git", "ls-files", "-co", "--exclude-standard", "*.html", "*.tsx", "builder/assets/*.js"], cwd=ROOT, text=True).split("\n") if f and not f.startswith(("shots/", "reports/"))]
bad = [f for f in files if (ROOT / f).exists() and re.search(r"(?:©|&copy;|\\u00a9)\s*(?:20\d\d)[^<]{0,12}ATSHack", (ROOT / f).read_text("utf-8", "ignore"), re.I)]
for f in bad: print("FAIL", f, "has a year in the copyright line")
print(f"{'FAIL' if bad else 'PASS'}: {len(files)} files"); sys.exit(bool(bad))
