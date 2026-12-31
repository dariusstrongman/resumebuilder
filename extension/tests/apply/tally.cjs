// t(good, what, detail) and t.end(), for tests that need no extension
module.exports = (name) => {
  let good = 0, bad = 0;
  const t = (pass, what, detail) => { pass ? good++ : bad++; if (!pass) console.log('  FAIL', what, JSON.stringify(detail)?.slice(0, 500) ?? ''); };
  t.end = () => { console.log(`${name}: ${good} passed, ${bad} failed`); process.exitCode = bad ? 1 : 0; };
  return t;
};
