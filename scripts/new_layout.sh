#!/bin/sh
# The new Resumes page and the new order of the Jobs page, on this computer only, with invented people. Needs Node 22. The first time it fetches one free part (PGlite, a small Postgres) into .job-feed/
cd "$(dirname "$0")/.." || exit 1
[ -d .job-feed/node_modules/@electric-sql/pglite ] || npm i --silent --no-fund --no-audit --prefix .job-feed @electric-sql/pglite || exit 1
exec node scripts/new_layout.mjs "$@"
