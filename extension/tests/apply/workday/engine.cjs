// The shared engine is not changed on this branch. What Workday needs from it is in engine.patch; the tests run against a copy with that patch.
const { execFileSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const EXT = path.join(__dirname, '../../..');
module.exports = function patched() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'engine-'));
  fs.cpSync(EXT, path.join(dir, 'extension'), { recursive: true, filter: (from) => !/[\\/](tests|node_modules)([\\/]|$)/.test(from.slice(EXT.length)) });
  execFileSync('git', ['apply', '--whitespace=nowarn', path.join(__dirname, 'engine.patch')], { cwd: dir, env: { ...process.env, GIT_CEILING_DIRECTORIES: path.dirname(dir) } });
  process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true }));
  return path.join(dir, 'extension');
};
