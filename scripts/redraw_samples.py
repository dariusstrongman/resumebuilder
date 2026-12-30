"""Draw the sample resumes again with the live resume engine. No AI call and no new words: 0 cents.

    py scripts/redraw_samples.py engine-1229 path/to/bundle_simple.js [ids]     then: py scripts/refresh_samples.py engine-1229

Run it whenever the live engine's look changes (spacing, page breaks, fonts): copy the newest engine folder's in.json to a
new engine-<MMDD>/ first (role.json and role/ too). in.json holds, per person, the resume and posting that were
sent, and "text", the words the engine returned. role.json holds the example resumes of the role and field guides. The bundle is the live one, _tools/n8n_v2/local-builds/<newest>/dist/bundle_simple.js (its READY.md
names the live sha). Runs in the WSL box atshack-render-1229 (node, LibreOffice, Liberation fonts, as on the server).
"""
import hashlib
import json
import os
import subprocess
import sys
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from private_samples import PRIV  # noqa: E402


def wsl(p):
    p = str(Path(p).resolve()).replace("\\", "/")
    return f"/mnt/{p[0].lower()}{p[2:]}"


if __name__ == "__main__":
    folder, bundle = PRIV / sys.argv[1], Path(sys.argv[2])
    (folder / "role").mkdir(exist_ok=True)
    subprocess.run(["wsl", "-d", os.environ.get("RENDER_BOX", "atshack-render-1229"), "--", "node",
                    wsl(Path(__file__).with_suffix(".mjs")), wsl(bundle), wsl(folder), *sys.argv[3:]], check=True)
    (folder / "engine.json").write_text(json.dumps(
        {"bundle_sha256": hashlib.sha256(bundle.read_bytes()).hexdigest(), "drawn": date.today().isoformat()}, indent=1) + "\n", encoding="utf-8")
