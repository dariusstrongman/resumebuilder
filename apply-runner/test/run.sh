#!/bin/sh
# Every runner test, side by side, on a network with no way out. First: cd extension/tests && npm ci   (esbuild and React for the rebuilt forms), and Playwright with its Chromium.
cd "$(dirname "$0")/.." || exit 1
out=$(mktemp -d); bad=0
go() { name=$1; shift; { sh test/no-way-out.sh timeout -s KILL 170 node "$@" >"$out/$name" 2>&1; echo $? >"$out/$name.code"; } & }
python3 ../extension/build.py --apply --tests >/dev/null || exit 1
go steps test/steps.test.mjs; go data test/data.test.mjs; go phone test/phone.test.mjs "question,check before,check after"; wait
go check test/check.test.mjs; go phone2 test/phone.test.mjs "sign-in,consent,code,nobody comes"; go crash test/crash.test.mjs killed; go crash2 test/crash.test.mjs "two runners,frozen,crashes"; wait
for name in steps data check phone phone2 crash crash2; do grep "FAIL\|good," "$out/$name"; [ "$(cat "$out/$name.code")" = 0 ] || { bad=1; echo "$name did not pass: $out/$name"; }; done
[ $bad = 0 ] && echo "ALL GREEN"; exit $bad
