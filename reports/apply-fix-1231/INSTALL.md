# Apply: install and undo

Only with the owner's go. Every command as it is typed. The server blocks were run in this order on an empty test machine (`apply-runner/test/install-steps.mjs`), with stand-ins for Docker and systemd. **They were not run on the real server.**

Fill in three things first: `COMMIT` (the commit to install), `KEY` and `SERVER` (never in this repo), and `USER_ID`: the account id of the one person who may try it (Supabase, Authentication, Users, "User UID"). His account also needs the `apply` mark and an active Pro.

## Install

**1. Send the new code, beside the old one.** Nothing changes yet. On our own computer, in the repo:

```sh own
git -c core.autocrlf=false -c core.eol=lf archive COMMIT extension apply-runner | ssh -i KEY SERVER 'sudo rm -rf /opt/apply-dash.new && sudo install -d -o "$(id -un)" -g "$(id -gn)" /opt/apply-dash.new && tar x -C /opt/apply-dash.new'
```

**2. Halt.** On the server, from here on:

```sh server
sh /opt/apply-dash.new/apply-runner/deploy/dash.sh halt
sh /opt/apply-dash.new/apply-runner/deploy/dash.sh status
```

Repeat `status` until running, waiting for a code and page open are all 0 (at most 15 minutes). Nobody types an emailed code after the halt: the old version would still send it. "Free memory: NOT MEASURED" is normal here, step 6 fixes it.

**3. Close the door and look once more.**

```sh server
sudo systemctl stop apply-door
sh /opt/apply-dash.new/apply-runner/deploy/dash.sh status
```

The last line has to be `EMPTY`. If it says `NOT EMPTY`, somebody's application is in the line. Do not go on: `sudo systemctl start apply-door`, `sh /opt/apply-dash.new/apply-runner/deploy/dash.sh go`, wait 10 minutes, start again at step 2. One that is kept for tomorrow goes out tomorrow.

**4. Keep the old version.**

```sh server
test ! -e /opt/apply-dash.before && sudo cp -a /opt/apply-dash /opt/apply-dash.before
sudo cp -a /etc/systemd/system/apply-door.service /opt/apply-dash.before/apply-door.service
docker tag apply-dash apply-dash:before
```

If the first line fails, a copy from an earlier install is there. Look at it and move it away first.

**5. Put the new code in its place.**

```sh server
cd /opt/apply-dash && rm -rf extension apply-runner && mv /opt/apply-dash.new/extension /opt/apply-dash.new/apply-runner .
```

**6. The launcher.** It runs from `/opt/apply-runner`, so it needs its own step. It has to end with `The launcher runs`. If the new one does not work, the old one is put back by itself.

```sh server
sh /opt/apply-dash/apply-runner/deploy/dash.sh launcher
```

**7. Name the one person, then install.** It starts closed: only he gets in, and everything goes to our own practice form. Everybody else reads that the server does not answer, and can still stop, take out and delete.

```sh server
sh /opt/apply-dash/apply-runner/deploy/dash.sh testers USER_ID
sh /opt/apply-dash/apply-runner/deploy/dash.sh install
```

It has to show `APPLY_REAL=no`, `APPLY_FOR=named`, `"ok":true,"real":false`, `Named people: 1`, `HALTED`, `Free memory: measured`, `EMPTY`.

**8. The page.** Merge the branch into main (GitHub Pages) and wait until the site shows it. Before that the page does not know the word "Test".

**9. Try it closed.**

```sh server
sh /opt/apply-dash/apply-runner/deploy/dash.sh go
```

With his account on the real page: one application with a look and Send; one with the box ticked; "Ask me before you send it"; "for all my jobs" on and off. Each has to end with "Test, nothing was sent". "For all my jobs" works only here, it stays off for real jobs.

## Real sending, for this one person, Greenhouse only

One job. Everybody else stays out. What he did in practice is deleted.

```sh server
sh /opt/apply-dash/apply-runner/deploy/dash.sh halt
sh /opt/apply-dash/apply-runner/deploy/dash.sh real https://job-boards.greenhouse.io/BOARD/jobs/NUMBER
```

It has to show `APPLY_REAL=yes`, `APPLY_ONLY=` with this one address, `APPLY_FOR=named`, `Named people: 1`, `EMPTY`. Then:

```sh server
sh /opt/apply-dash/apply-runner/deploy/dash.sh go
```

- He reads every answer before he presses Send. From this Send on it is a real application.
- **Every Greenhouse job, still only for him:** the same with `real any`.
- **Closed again:** `dash.sh fake`. **Stop everything at once:** `dash.sh halt`.
- `real any everyone` opens it for every member with the mark and Pro. That is its own decision, and not part of this.
- Autopilot, sending without asking for real jobs, and other systems stay off. No command here turns them on.

## Undo

It ends with applying switched off for everybody. Nothing is lost, nothing is sent.

**1. Halt**, and repeat `status` until running, code and page open are 0. Then close the door.

```sh server
sh /opt/apply-dash/apply-runner/deploy/dash.sh halt
sh /opt/apply-dash/apply-runner/deploy/dash.sh status
sudo systemctl stop apply-door
```

**2. The launcher, then everything off.** Before the folders, because the old `dash.sh` does not know this step.

```sh server
sh /opt/apply-dash/apply-runner/deploy/dash.sh launcher undo
sh /opt/apply-dash/apply-runner/deploy/dash.sh stop
```

**3. The old version back in its place.**

```sh server
cd /opt/apply-dash && mv extension apply-runner /opt/apply-dash.new/ && cp -a /opt/apply-dash.before/extension /opt/apply-dash.before/apply-runner .
docker tag apply-dash:before apply-dash
sudo cp /opt/apply-dash.before/apply-door.service /etc/systemd/system/apply-door.service && sudo systemctl daemon-reload
```

**4. The page:** revert the merge in main.

**5. Leave `/srv/apply-dash` as it is.** The old version reads it. A copy from before would forget what was sent since then, and the same job could go out twice.

**Opening the old version again** is its own decision. It knows no named people: it opens for every member with the mark. Never use its `fake`: that brings back fault 1, a stopped application goes out later. First look that nothing is in the line, then open:

```sh old
sh /opt/apply-dash.new/apply-runner/deploy/dash.sh status
sh /opt/apply-dash/apply-runner/deploy/dash.sh real https://job-boards.greenhouse.io/BOARD/jobs/NUMBER
sh /opt/apply-dash/apply-runner/deploy/dash.sh go
```
