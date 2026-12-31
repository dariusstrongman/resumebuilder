#!/bin/sh
# The Jobs page to click through, on this computer only, with invented people and jobs. Needs Node 22. The first time it fetches one free part (PGlite, a small Postgres) into .job-feed/
cd "$(dirname "$0")/.." || exit 1
[ -d .job-feed/node_modules/@electric-sql/pglite ] || npm i --silent --no-fund --no-audit --prefix .job-feed @electric-sql/pglite || exit 1
exec node scripts/jobs_preview.mjs "$@"
