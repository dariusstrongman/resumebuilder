#!/bin/sh
# What a page that breaks out of Chromium would find in the browser container: nothing of ours, no network, no room to grow.
#   sh apply-runner/test/walls.sh      uses the launcher's own options (deploy/launcher.py), needs Docker and the image apply-browser
cd "$(dirname "$0")/../.." || exit 1
RUN=${APPLY_RUN:-/tmp/apply-run}
OPTIONS=$(APPLY_RUN="$RUN" python3 - <<'P'
import re, shlex
text = open('apply-runner/deploy/launcher.py').read()
scope = {'HERE': __import__('os').path.abspath('apply-runner/deploy'), 'HOME': __import__('os').environ['APPLY_RUN']}
fixed = re.search(r"^FIXED = \[.*?\]$", text, re.S | re.M).group(0)
exec(fixed, scope); print(' '.join(shlex.quote(each) for each in scope['FIXED'][2:]))
P
) || exit 1
good=0; bad=0
box() { eval "timeout 60 docker run $OPTIONS -e JOB=x --entrypoint sh apply-browser -c \"\$1\"" </dev/null 2>&1; }
ok() { if [ "$2" = "$3" ]; then good=$((good+1)); echo "  ok   $1"; else bad=$((bad+1)); echo "  FAIL $1: $2"; fi; }
ok "one network device, and it is the machine itself" "$(box 'ls /sys/class/net | tr -d "\n"')" lo
ok "no way out: not the internet, not the host, not the address clouds keep their keys at" "$(box 'node -e "
  const net=require(\"net\");let left=6,open=0;for(const [h,p] of [[\"1.1.1.1\",443],[\"172.17.0.1\",22],[\"172.17.0.1\",80],[\"169.254.169.254\",80],[\"10.0.0.1\",443],[\"192.168.0.1\",80]]){const s=net.connect(p,h);const end=(v)=>{open+=v;s.destroy();if(!--left)console.log(\"open \"+open)};s.once(\"connect\",()=>end(1));s.once(\"error\",()=>end(0));s.setTimeout(4000,()=>end(0))}"')" "open 0"
ok "no name can be looked up" "$(box 'getent hosts example.com >/dev/null && echo found || echo none')" none
ok "a normal user, no rights, and none to get" "$(box 'id -u; grep -h "^CapEff\|^CapBnd\|^NoNewPrivs" /proc/self/status | tr -d "\n\t "' | tr -d '\n')" "1000CapEff:0000000000000000CapBnd:0000000000000000NoNewPrivs:1"
ok "nothing of ours in it: no runner, no key, no database, no Docker" "$(box 'env | grep -ci "key\|secret\|token\|runner"; ls -d /app /launch /mail /var/run/docker.sock /run/docker.sock 2>/dev/null | wc -l; find / -xdev \( -name "*.db" -o -name "resume*" -o -name "apply-*" \) -not -path "/proc/*" -not -path "/usr/*" 2>/dev/null | wc -l' | tr '\n' ' ')" "0 0 0 "
ok "the disk can't be written, only 256 MB of memory-disk" "$(box 'touch /x /opt/box/x /company/x 2>/dev/null; ls /x /opt/box/x /company/x 2>/dev/null | wc -l; head -c 400000000 /dev/zero > /tmp/big 2>/dev/null; [ $(stat -c %s /tmp/big) -le 268435456 ] && echo full' | tr '\n' ' ')" "0 full "
ok "no more than 256 processes" "$(box 'node -e "
  const {spawn}=require(\"child_process\");let up=0,no=0;for(let i=0;i<400;i++){const c=spawn(\"sleep\",[\"5\"]);c.once(\"spawn\",()=>up++);c.once(\"error\",()=>no++)}setTimeout(()=>{console.log(up<256&&no>0?\"held\":up);process.exit()},3000)"')" held
ok "no more than 700 MB" "$(box 'node -e "const a=[];for(let i=0;i<30;i++)a.push(Buffer.alloc(5e7,1));console.log(\"got it all\")" >/tmp/o 2>&1; echo $?')" 137
ok "it can't see what else runs here" "$(box 'ls /proc | grep -c "^[0-9]"' | awk '{print ($1<8)?"few":"many"}')" few
ok "the only door is the folder with the fake company's sockets" "$(box 'grep -c " /company " /proc/mounts; mount | grep -v "^\(overlay\|proc\|tmpfs\|sysfs\|devpts\|mqueue\|shm\|cgroup\)" | grep -v " /company \| /etc/\(hosts\|hostname\|resolv.conf\) " | wc -l' | tr '\n' ' ')" "1 0 "
echo "walls: $good good, $bad bad"; exit $bad
