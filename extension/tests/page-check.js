// A check to run in a real job page: is what the extension reads the same as what a person sees there, word by word?
// Build it with "py extension/build.py --page-check", paste extension-build/page-check.js once in the page's console, then call
// jobCheck() for each job you open. It clicks nothing and sends nothing. It needs jobReader and trim, which the build puts above it.
// jobCheck('css selector') names the job's panel by hand, if the panel it picked is wrong.
globalThis.jobCheck = (selector) => {
  const flat = (text) => String(text || '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  const words = (text) => String(text || '').normalize('NFKC').match(/[\p{L}\p{N}]+/gu) || [];
  const short = (text, most = 160) => { const line = text.replace(/\s+/g, ' ').trim(); return line.length > most ? line.slice(0, most) + '\u2026' : line; };
  const started = performance.now();
  const job = jobReader.read();
  const ms = Math.round(performance.now() - started);
  const raw = job.text || '';
  const after = trim(job);
  const inFlat = flat(raw);
  const spots = [0.08, 0.5, 0.88].map((at) => inFlat.slice(Math.floor(inFlat.length * at), Math.floor(inFlat.length * at) + 36));
  const holds = (el) => { const text = flat(el.textContent); return spots.filter((spot) => text.includes(spot)).length >= 2; };
  const jobLinks = (el) => new Set([...el.querySelectorAll('a[href]')].filter((a) => /job|clk|position|opening|vacan|career/i.test(a.pathname) && a.textContent.trim().length > 5).map((a) => a.pathname + a.search)).size;
  let block = null, pane = selector ? document.querySelector(selector) : null;
  if (raw.length > 100) {
    const home = pane || document.body;
    if (holds(home)) for (block = home; ;) { const next = [...block.children].find((child) => !/^(SCRIPT|STYLE)$/.test(child.tagName) && holds(child)); if (!next) break; block = next; }
  }
  if (!pane && block) for (pane = block; pane.parentElement && pane.parentElement !== document.body && jobLinks(pane.parentElement) <= 3;) pane = pane.parentElement;

  // the longest run of words both have in the same order; what is left on either side is missing or extra
  function compare(seen, read) {
    const a = seen.map((word) => word.toLowerCase()), b = read.map((word) => word.toLowerCase());
    let start = 0, endA = a.length, endB = b.length;
    while (start < endA && start < endB && a[start] === b[start]) start++;
    while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) { endA--; endB--; }
    const n = endA - start, m = endB - start, missing = [], extra = [];
    if (n * m > 4e7) return { tooLong: true, missing, extra, lost: 0, added: 0 };
    const row = m + 1, table = new Uint16Array((n + 1) * row);
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) table[i * row + j] = a[start + i] === b[start + j] ? table[(i + 1) * row + j + 1] + 1 : Math.max(table[(i + 1) * row + j], table[i * row + j + 1]);
    let lost = 0, added = 0, lastA = -9, lastB = -9;
    const put = (list, word, joined) => { if (joined) list[list.length - 1] += ' ' + word; else list.push(word); };
    for (let i = 0, j = 0; i < n || j < m;) {
      if (i < n && j < m && a[start + i] === b[start + j]) { i++; j++; }
      else if (j >= m || (i < n && table[(i + 1) * row + j] >= table[i * row + j + 1])) { put(missing, seen[start + i], lastA === i - 1); lastA = i++; lost++; }
      else { put(extra, read[start + j], lastB === j - 1); lastB = j++; added++; }
    }
    return { missing, extra, lost, added };
  }

  const visible = block?.innerText || '';
  const result = compare(words(visible), words(raw));
  const known = flat(visible) + ' ' + inFlat;
  const paneText = pane?.innerText || '';
  const shown = flat(paneText + ' ' + document.title);
  const around = [...new Set(paneText.split('\n').map((line) => line.trim()).filter((line) => line && !known.includes(flat(line))))];
  // the pay and shift lines often stand above the text: read right, only in another box of the same panel
  // the "Job details" block (pay, shift, benefits) is wanted too, so it never makes a LOOK by itself
  const details = [...document.querySelectorAll('[data-testid="structured-job-summary"]')].map((el) => flat(el.textContent)).join(' ');
  const everywhere = shown + ' ' + details + ' ' + flat(document.body.innerText);
  const rawLines = raw.split('\n').filter((line) => flat(line));
  const unseen = rawLines.filter((line) => !everywhere.includes(flat(line)));
  const elsewhere = result.extra.length > 0 && !unseen.length;
  result.extra = result.tooLong ? [] : result.extra.length ? unseen : [];
  const fields = { title: job.title || '', company: job.company || '', place: job.place || '' };
  const notShown = Object.entries(fields).filter(([, value]) => value && !flat(value).split(/;/).every((part) => shown.includes(part))).map(([name]) => name);
  const collapsed = !!pane && [...pane.querySelectorAll('button,a,[role="button"]')].some((el) => /^\W*(show|see|read|view) (more|full.{0,20})\W*$/i.test(el.textContent) && jobReader.seen(el));
  const total = words(visible).length;
  const good = job.state === 'found' && total > 0 && !result.tooLong && !result.missing.length && !result.extra.length && fields.title && fields.company && !notShown.length;
  const cap = (list, most) => list.length > most ? [...list.slice(0, most).map((line) => short(line)), `and ${list.length - most} more`] : list.map((line) => short(line));
  return JSON.stringify({
    verdict: good ? 'SAME' : 'LOOK', page: location.hostname + location.pathname.slice(0, 60), popup: job.state === 'found' ? 'shows the job' : job.state === 'check' ? 'asks to check: ' + job.why : 'no job', ms,
    ...fields, notShownOnPage: notShown, wordsOnPage: total, wordsRead: words(raw).length, wordsSent: words(after.text).length,
    missing: cap(result.missing, 15), extra: cap(result.extra, 15), cutOnPurpose: cap(after.cut.map((each) => each.why + ': ' + each.text), 12),
    alsoReadFromJobDetails: elsewhere, aroundTheText: cap(around, 25), moreHiddenBehindAButton: collapsed, ...(result.tooLong ? { note: 'too long to compare' } : {})
  }, null, 1);
};
