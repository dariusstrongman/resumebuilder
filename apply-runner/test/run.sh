#!/bin/sh
# Every runner test, side by side, on a network with no way out. First: npm ci here and in extension/tests (esbuild and React for the rebuilt forms), and Playwright with its Chromium.
#   sh run.sh            all of it, about 4 minutes
#   sh run.sh 1|2|3|4|5|6|7|8  one part of it
cd "$(dirname "$0")/.." || exit 1
out=$(mktemp -d); bad=0; part=${1:-12345678}
go() { name=$1; shift; { sh test/no-way-out.sh timeout -s KILL 280 node --no-warnings "$@" >"$out/$name" 2>&1; echo $? >"$out/$name.code"; } & }
python3 ../extension/build.py --apply --tests >/dev/null || exit 1
case $part in *1*) go steps test/steps.test.mjs; go data test/data.test.mjs; go phone test/phone.test.mjs "question,check before,check after"; go crash test/crash.test.mjs killed; wait ;; esac
case $part in *2*) go phone2 test/phone.test.mjs "sign-in,consent,code,nobody comes"; go crash2 test/crash.test.mjs "two runners,frozen,crashes"; go mailbox test/mailbox.test.mjs; go mailbox-hard test/mailbox-hard.test.mjs; wait ;; esac
case $part in *3*) go modes test/modes.test.mjs "locks,review,everything on one card,changed words,folded text"; go modes2 test/modes.test.mjs "hybrid,auto,after a check"; go modes3 test/modes.test.mjs "stop file,many cards"; go check test/check.test.mjs; go autopilot test/autopilot.test.mjs; go autopilot-web test/autopilot-web.test.mjs; go autopilot-needs test/autopilot-needs.test.mjs; go autopilot-break test/autopilot-break.test.mjs; go autopilot-break-line test/autopilot-break-line.test.mjs; go apply test/apply-sends.test.mjs "words,sends,off,no press,the form,two devices"; wait ;; esac
case $part in *4*)
  go every-step test/bad-days.test.mjs steps; go launchers test/bad-days.test.mjs launchers; go apply2 test/apply-sends.test.mjs "check and sign-in,after they answered,closed or changed,stop"; go apply3 test/apply-sends.test.mjs "a Next that sends"
  if [ "$(id -u)" = 0 ] && mkdir "$out/small" && mount -t tmpfs -o size=60m tmpfs "$out/small"; then export FULL_DISK="$out/small"; go full-disk test/bad-days.test.mjs disk; else echo "full disk: left out, it needs root for a small disk of its own"; fi
  wait; [ -z "$FULL_DISK" ] || umount "$out/small" ;; esac
case $part in *5*) go systems-a-paylocity test/systems-a.test.mjs paylocity; go systems-a-apploi test/systems-a.test.mjs apploi; wait ;; esac
case $part in *6*) for id in jazzhr ukg adp; do go systems-b-$id test/systems-b.test.mjs $id; done; wait ;; esac
case $part in *7*) for id in ashby workable smartrecruiters dayforce; do go systems-c-$id test/systems-c.test.mjs $id; done; wait ;; esac   # whole practice applications of four systems
case $part in *8*) for id in sent look no window stop; do go letter-$id test/autopilot-letter.test.mjs $id; done; wait ;; esac   # the look at the form and the cover letter, in real browsers
for file in "$out"/*.code; do name=$(basename "$file" .code); grep "FAIL\|good," "$out/$name" | cut -c1-1500; [ "$(cat "$file")" = 0 ] || { bad=1; echo "$name did not pass: $out/$name"; }; done
[ $bad = 0 ] && echo "ALL GREEN"; exit $bad
