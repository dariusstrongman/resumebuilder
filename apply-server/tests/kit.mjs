import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, rmSync, chmodSync } from 'node:fs';
import { tmpdir, userInfo } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

export const here = dirname(fileURLToPath(import.meta.url)), top = join(here, '..'), repo = join(top, '..');
const BIN = process.env.PGBIN || execFileSync('sh', ['-c', 'ls -d /usr/lib/postgresql/*/bin | sort -V | tail -1']).toString().trim();
const PORT = process.env.PGTESTPORT || String(20000 + process.pid % 20000);
// Postgres refuses to run as root, so root borrows the account "postgres"
const as = (cmd, args) => userInfo().uid === 0 ? ['runuser', ['-u', 'postgres', '--', cmd, ...args]] : [cmd, args];
let dir;
export function startPostgres() {
  dir = mkdtempSync(join(process.env.PGTESTDIR || tmpdir(), 'apply-pg-'));
  if (userInfo().uid === 0) execFileSync('chown', ['postgres', dir]); else chmodSync(dir, 0o700);
  execFileSync(...as(join(BIN, 'initdb'), ['-D', join(dir, 'd'), '-U', 'root_user', '-A', 'trust', '-E', 'UTF8', '--locale=C.UTF-8']), { stdio: 'ignore', cwd: '/' });
  execFileSync(...as(join(BIN, 'pg_ctl'), ['-D', join(dir, 'd'), '-w', '-l', join(dir, 'log'), '-o', `-p ${PORT} -k ${dir} -c listen_addresses= -c max_connections=100 -c timezone=UTC`, 'start']), { stdio: 'ignore', cwd: '/' });
  if (userInfo().uid === 0) chmodSync(dir, 0o755);
}
export function stopPostgres() {
  try { execFileSync(...as(join(BIN, 'pg_ctl'), ['-D', join(dir, 'd'), '-m', 'immediate', 'stop']), { stdio: 'ignore', cwd: '/' }); } catch (_) {}
  rmSync(dir, { recursive: true, force: true });
}
const where = (user, db) => ['-X', '-q', '-h', dir, '-p', PORT, '-U', user, '-d', db];
export const runFile = (file, user = 'installer', db = 'postgres') => execFileSync('psql', [...where(user, db), '-A', '-t', '-F', '|', '-v', 'ON_ERROR_STOP=1', '-f', file], { stdio: ['ignore', 'pipe', 'pipe'] }).toString();
export const bench = (args) => execFileSync(join(BIN, 'pgbench'), ['-h', dir, '-p', PORT, '-U', 'door', ...args, 'postgres'], { stdio: ['ignore', 'pipe', 'pipe'] }).toString();

// one real connection that stays open, so two of them can be in the middle of something at the same time
export class Session {
  constructor(user = 'root_user', db = 'postgres') {
    this.p = spawn('psql', [...where(user, db), '-A', '-t', '-F', '|', '-v', 'VERBOSITY=terse'], { stdio: ['pipe', 'pipe', 'pipe'] });
    this.line = Promise.resolve(); this.out = ''; this.err = '';
    this.p.stdout.on('data', (d) => { this.out += d; this.look?.(); });
    this.p.stderr.on('data', (d) => { this.err += d; });
  }
  sql(text) {
    const run = this.line.then(() => new Promise((done, fail) => {
      const end = 'END-' + randomUUID();
      this.out = ''; this.err = '';
      this.look = () => {
        const at = this.out.indexOf(end);
        if (at < 0) return;
        this.look = null;
        const bad = this.out.slice(at).startsWith(end + ' true') || /ERROR/.test(this.err);
        setTimeout(() => bad || /ERROR/.test(this.err) ? fail(new Error(this.err.trim())) : done(this.out.slice(0, at).trim()), 1);
      };
      this.p.stdin.write(`${text}\n;\n\\echo ${end} :ERROR\n`);
    }));
    this.line = run.catch(() => {});
    return run;
  }
  async json(text) { const said = await this.sql(text); return said ? JSON.parse(said) : null; }
  close() { this.p.stdin.end('\\q\n'); }
}
export const q = (value) => value === null || value === undefined ? 'null' : typeof value === 'number' || typeof value === 'boolean' ? String(value) : `'${(typeof value === 'object' ? JSON.stringify(value) : String(value)).replace(/'/g, "''")}'`;
export const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
