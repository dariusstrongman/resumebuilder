#!/bin/sh
# Runs a command on a network of its own that has only this machine in it. The tests use the real names of job sites, so nothing may be able to leave.
#   sh no-way-out.sh node test/steps.test.mjs
command -v unshare >/dev/null || { echo "unshare is missing. The tests do not run without it."; exit 1; }
for name in $(env | cut -d= -f1 | grep -i proxy); do unset "$name"; done
exec unshare --map-root-user --net sh -c '
  python3 - <<"P" || { echo "The loopback address could not be started"; exit 1; }
import fcntl, socket, struct
s = socket.socket(); name = b"lo"
flags = struct.unpack("16sh", fcntl.ioctl(s, 0x8913, struct.pack("16sh", name, 0)))[1]
fcntl.ioctl(s, 0x8914, struct.pack("16sh", name, flags | 1))
P
  [ "$(cat /proc/net/route | wc -l)" = 1 ] || { echo "There is a way out. Stopped."; exit 1; }
  exec "$@"' sh "$@"
