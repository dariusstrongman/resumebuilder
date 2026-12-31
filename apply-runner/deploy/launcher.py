#!/usr/bin/env python3
"""Starts browser containers, and can do nothing else. The runner has no access to Docker; it only knows this socket.
One connection = one container with fixed limits. The caller picks four checked values, never an option of Docker's."""
import asyncio, fcntl, json, os, re, signal, subprocess, sys, time, urllib.request

HOME = os.environ.get('APPLY_RUN', '/run/apply-runner')
MOST = int(os.environ.get('APPLY_BOXES', '6'))
LONGEST = int(os.environ.get('APPLY_LONGEST', '2700'))   # 45 minutes, then a container goes, whatever it does
HERE = os.path.dirname(os.path.abspath(__file__))
ARG = re.compile(r'^--(no-proxy-server|disable-dev-shm-usage|renderer-process-limit=\d+|disk-cache-size=\d+|host-resolver-rules=MAP \* 127\.0\.0\.1:\d+)$')
FIXED = ['docker', 'run', '-i', '--rm', '--pull=never', '--label=apply-box', '--network=none', '--read-only', '--tmpfs=/tmp:rw,nosuid,nodev,size=256m,mode=1777',
         '--memory=700m', '--memory-swap=700m', '--cpus=1', '--pids-limit=256', '--cap-drop=ALL', '--security-opt=no-new-privileges',
         f'--security-opt=seccomp={HERE}/seccomp.json', '--log-driver=none', '--cgroup-parent=apply.slice', '--user=1000:1000', '-e', 'HOME=/tmp',
         '-v', f'{HOME}/company:/company:ro']
EXTRA = os.environ.get('APPLY_EXTRA', '').split()
room, count = asyncio.Semaphore(MOST), 0

async def copy(source, target):
    try:
        while data := await source.read(65536):
            target.write(data); await target.drain()
    except (ConnectionError, OSError): pass

async def serve(reader, writer):
    global count
    name = None
    try:
        job = json.loads(await asyncio.wait_for(reader.readline(), 10))
        if not (isinstance(job.get('port'), int) and re.fullmatch(r'[0-9a-f]{16}\.sock', job['company']) and re.fullmatch(r'[0-9a-f]{48}', job['token']) and all(ARG.fullmatch(a) for a in job['args'])):
            raise ValueError('not a job')
        async with room:
            count += 1; name = f'apply-box-{os.getpid()}-{count}'
            box = await asyncio.create_subprocess_exec(*FIXED, *EXTRA, '--name', name, '-e', 'JOB=' + json.dumps({k: job[k] for k in ('port', 'company', 'token', 'args')}), 'apply-browser',
                                                       stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=sys.stderr if os.environ.get('APPLY_DEBUG') else subprocess.DEVNULL)
            ways = [asyncio.create_task(copy(reader, box.stdin)), asyncio.create_task(copy(box.stdout, writer)), asyncio.create_task(box.wait())]
            try: await asyncio.wait(ways, timeout=LONGEST, return_when=asyncio.FIRST_COMPLETED)
            finally:
                for way in ways: way.cancel()
                try: await asyncio.wait_for(weigh(name, job['token']), 3)
                except Exception: pass   # a number less
                await quiet('docker', 'rm', '-f', name)
                if box.returncode is None:
                    try: await asyncio.wait_for(box.wait(), 5)
                    except asyncio.TimeoutError: box.kill()
    except (ValueError, KeyError, TypeError, asyncio.TimeoutError) as error: print('refused:', type(error).__name__, flush=True)
    finally: writer.close()

# what one browser took: processor seconds and the most memory it held. Named after its token, so only the runner that started it knows the file
async def weigh(name, token):
    ask = await asyncio.create_subprocess_exec('docker', 'inspect', '-f', '{{.Id}}', name, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    box = (await ask.communicate())[0].decode().strip(); at = f'/sys/fs/cgroup/apply.slice/docker-{box}.scope'
    if not re.fullmatch(r'[0-9a-f]{64}', box): return
    peak = int(open(at + '/memory.peak').read()); cpu = int(re.search(r'usage_usec (\d+)', open(at + '/cpu.stat').read())[1]); folder = f'{HOME}/launch/used'
    os.makedirs(folder, exist_ok=True)
    for old in os.scandir(folder):
        if old.stat().st_mtime < time.time() - 3600: os.remove(old.path)
    with open(f'{folder}/{token[:32]}.tmp', 'w') as file: json.dump({'cpu': round(cpu / 1e6, 2), 'mb': round(peak / 1048576)}, file)
    os.chmod(file.name, 0o644); os.rename(file.name, f'{folder}/{token[:32]}.json')

# Is there room? Every few seconds, for the runner to read: free memory, what all of us take together, and how fast the job list answers. Two slow answers in a row count as slow
FEED = os.environ.get('APPLY_NEIGHBOUR', 'https://api.atshack.com/job-feed/health')
def answers():
    start = time.monotonic()
    try: urllib.request.urlopen(FEED, timeout=5).read(100)
    except urllib.error.HTTPError: pass   # an answer all the same
    except Exception as error:
        if isinstance(error, TimeoutError) or isinstance(getattr(error, 'reason', None), TimeoutError): return 9999   # it hangs: that may be us
        return None   # nobody is there at all: that is not because of us
    return round((time.monotonic() - start) * 1000)
async def watch():
    before = 0
    while True:
        try:
            free = int(re.search(r'MemAvailable:\s+(\d+)', open('/proc/meminfo').read())[1]) // 1024
            try: ours = int(open('/sys/fs/cgroup/apply.slice/memory.current').read()) // 1048576
            except OSError: ours = 0
            feed = await asyncio.to_thread(answers); now = feed or 0
            with open(f'{HOME}/launch/room.tmp', 'w') as file: json.dump({'at': int(time.time()), 'free': free, 'ours': ours, 'feed': feed, 'slow': now > 800 and before > 800}, file)
            os.chmod(file.name, 0o644); os.rename(file.name, f'{HOME}/launch/room.json'); before = now
        except Exception as error: print('room:', type(error).__name__, flush=True)
        await asyncio.sleep(10)

async def quiet(*command):
    await (await asyncio.create_subprocess_exec(*command, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)).wait()

def leftovers():
    ids = subprocess.run(['docker', 'ps', '-aq', '--filter', 'label=apply-box'], capture_output=True, text=True).stdout.split()
    if ids: subprocess.run(['docker', 'rm', '-f', *ids], capture_output=True)

async def main():
    # One launcher at a time. A second one would throw away the first one's browsers and take its socket. The lock goes with the process, also after a kill
    alone = open(f'{HOME}/launcher.lock', 'w')
    try: fcntl.flock(alone, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError: sys.exit('Another launcher is running. This one does nothing.')
    leftovers()   # of a launcher that was killed
    path = f'{HOME}/launch/launch.sock'
    if os.path.exists(path): os.remove(path)
    server = await asyncio.start_unix_server(serve, path)
    os.chmod(path, 0o666)   # the folder is what keeps others out: only the runner's container gets it
    stop = asyncio.Event()
    for each in (signal.SIGTERM, signal.SIGINT): asyncio.get_running_loop().add_signal_handler(each, stop.set)
    print('ready', flush=True)
    keep = asyncio.create_task(watch())
    await stop.wait()
    server.close(); leftovers()
    os._exit(0)
asyncio.run(main())
