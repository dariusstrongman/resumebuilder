"""Where the full sample resumes live: outside the site. Everything in this repo is served on the website, and visitors must not be
able to open or download a full sample, so the site holds pictures only. The PDFs, Word files, originals and the words
the engine returned are in a local folder next to the worktrees; ATSHACK_SAMPLES names another place."""
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PRIV = Path(os.environ.get("ATSHACK_SAMPLES") or ROOT.parents[1] / "_tools" / "atshack_samples")
HERE = (PRIV / "sample_facts.json").exists()
