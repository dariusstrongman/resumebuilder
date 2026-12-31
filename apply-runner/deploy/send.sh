#!/bin/sh
# From our own computer: the last commit goes to the server, exactly as committed (no Windows line ends).
#   sh apply-runner/deploy/send.sh USER@SERVER_ADDRESS KEY_FILE      (neither of them belongs into this public repo)
cd "$(git rev-parse --show-toplevel)" || exit 1
git -c core.autocrlf=false -c core.eol=lf archive HEAD extension apply-runner | ssh -i "$2" "$1" 'sudo mkdir -p /opt/apply-runner && sudo chown ubuntu: /opt/apply-runner && cd /opt/apply-runner && rm -rf extension apply-runner && tar x'
