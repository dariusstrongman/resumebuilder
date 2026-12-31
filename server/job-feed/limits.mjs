// limits.mjs (12-30): how often one address or one person may ask. In memory: a restart starts the minute again, and nothing about anybody is kept.
export function limiter(perMinute, { now = Date.now, most = 50000, per = 60000 } = {}) {      // per: another time than a minute, in milliseconds
  const seen = new Map();
  return (key, look = false) => {      // look: is there anything left? Takes nothing
    const t = now(), b = seen.get(key) || { left: perMinute, t }; b.left = Math.min(perMinute, b.left + (t - b.t) * perMinute / per); b.t = t;
    const good = b.left >= 1; if (good && !look) b.left--;
    seen.delete(key); seen.set(key, b); if (seen.size > most) seen.delete(seen.keys().next().value);   // the one not heard from for the longest goes first
    return good;
  };
}
/** So many at once for the whole server; the next few wait in line for a moment, in their order. enter() -> the way out, or null: full, or waited too long. Nobody gets half an answer. */
export function slots({ atOnce, line = 8, ms = 1000 }) {
  let busy = 0; const waiting = [], out = () => { let left = false; return () => { if (left) return; left = true; const next = waiting.shift(); if (next) next(); else busy--; }; };
  return { enter: () => new Promise((yes) => { if (busy < atOnce) { busy++; return yes(out()); } if (waiting.length >= line) return yes(null);
    const go = () => { clearTimeout(t); yes(out()); }, t = setTimeout(() => { waiting.splice(waiting.indexOf(go), 1); yes(null); }, ms); waiting.push(go); }), get busy() { return busy; }, get waiting() { return waiting.length; } };
}
/** One home on IPv6 owns a whole /64: it counts as one address. */
export function address(ip) {
  const v = String(ip || '').trim().toLowerCase().replace(/^::ffff:(?=\d+\.)/, ''); if (!v.includes(':')) return v || 'none';
  const [a, b] = v.split('%')[0].split('::'), head = a ? a.split(':') : [], tail = b ? b.split(':') : []; const all = b === undefined ? head : [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail];
  return all.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, '')).join(':') + '::/64';
}
