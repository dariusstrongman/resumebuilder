#!/bin/sh
# The runner's own tests, as in test/run.sh. There every test gets a network without a way out; here the whole container has none, and neither do the browsers.
cd "$(dirname "$0")/.." || exit 1
[ "$(cat /proc/net/route | wc -l)" = 1 ] || { echo "There is a way out. Stopped."; exit 1; }
out=$(mktemp -d); bad=0
go() { name=$1; shift; timeout -s KILL 240 node "$@" >"$out/$name" 2>&1; echo $? >"$out/$name.code"; }
python3 ../extension/build.py --apply --tests >/dev/null || exit 1
go steps test/steps.test.mjs; go data test/data.test.mjs; go phone test/phone.test.mjs "question,check before,check after"
go phone2 test/phone.test.mjs "sign-in,consent,code,nobody comes"; go crash test/crash.test.mjs killed; go crash2 test/crash.test.mjs "two runners,frozen,crashes"; go mailbox test/mailbox.test.mjs; go mailbox-hard test/mailbox-hard.test.mjs
go modes test/modes.test.mjs "locks,review,everything on one card,changed words,folded text"; go modes2 test/modes.test.mjs "hybrid,auto,after a check"; go modes3 test/modes.test.mjs "stop file,many cards"; go check test/check.test.mjs; go apply test/apply-sends.test.mjs "words,sends,off,no press,the form,two devices"; go apply2 test/apply-sends.test.mjs "check and sign-in,after they answered,closed or changed,stop"; go apply3 test/apply-sends.test.mjs "a Next that sends"
go every-step test/bad-days.test.mjs steps steps; go every-step2 test/bad-days.test.mjs steps greenhouse; go launchers test/bad-days.test.mjs launchers; [ -d /small ] && FULL_DISK=/small go full-disk test/bad-days.test.mjs disk
for file in "$out"/*.code; do name=$(basename "$file" .code); grep "FAIL\|good," "$out/$name"; [ "$(cat "$file")" = 0 ] || { bad=1; echo "$name did not pass"; tail -5 "$out/$name" | cut -c1-600; }; done
[ $bad = 0 ] && echo "ALL GREEN"; exit $bad
