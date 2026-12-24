const readers = new Map();

function loadReader(isPDF) {
  const name = isPDF ? 'pdfjsLib' : 'mammoth';
  if (!readers.has(name)) {
    const script = document.createElement('script');
    script.src = isPDF
      ? 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js'
      : 'https://unpkg.com/mammoth@1.8.0/mammoth.browser.min.js';
    const load = new Promise((resolve, reject) => {
      script.onload = () => window[name] ? resolve(window[name]) : reject(Object.assign(new Error('Reader unavailable'), { readerUnavailable: true }));
      script.onerror = () => reject(Object.assign(new Error('Reader unavailable'), { readerUnavailable: true }));
      document.head.append(script);
    }).catch((reason) => {
      readers.delete(name);
      script.remove();
      throw reason;
    });
    readers.set(name, load);
  }
  return readers.get(name);
}

export async function readResume(file) {
  const isPDF = /\.pdf$/i.test(file.name);
  const reader = await loadReader(isPDF);
  if (!isPDF) {
    const text = (await window.extractTextFromFile(file)).trim();
    return { text, display: text };
  }

  const task = reader.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const pdf = await task.promise;
    const payload = [];
    const preview = [];
    for (let page = 1; page <= pdf.numPages; page++) {
      const content = await (await pdf.getPage(page)).getTextContent();
      const items = content.items.filter((item) => 'str' in item);
      // 12-15 (stupid-proof #1): the engine needs the resume's line breaks. A flat
      // ' '-joined payload failed every coded upload ("could not be verified").
      // The payload is the line-preserving text; the flat join is only a fallback.
      payload.push(items.map((item) => item.str).join(' '));
      preview.push(pdfPageText(items));
    }
    const text = payload.join('\n\n').trim();
    const display = preview.join('\n\n').trim();
    // Letter-spaced headings alone do not make the body unreadable.
    const body = display.split('\n').filter((line) => !/^(?:\p{Lu}\s+){3,}\p{Lu}$/u.test(line))
      .join(' ').replace(/\s+/g, ' ').trim();
    if (window.looksLikeBrokenExtraction(body)) {
      throw Object.assign(new Error('Unreadable PDF text'), { resumeText: display });
    }
    // Send the line-preserving text (RESUME_TEXT_HAS_LINES). Flat text only if no lines came out.
    return { text: display.includes('\n') ? display : text, display };
  } finally {
    await task.destroy();
  }
}

export function pdfPageText(items) {
  const lines = [];
  let line = '';
  let prior;
  for (const item of items) {
    if (!item.str.trim() && !item.hasEOL) continue;
    const height = Math.abs(item.height) || 10;
    const [x, y] = item.transform.slice(4);
    if (prior && Math.abs(y - prior.y) > Math.min(2.5, height * .22)) {
      lines.push(line.trim());
      line = '';
    }
    if (line && prior && x - prior.end > height * .08 && !/\s$/.test(line) && !/^\s/.test(item.str)) {
      line += ' ';
    }
    line += item.str;
    prior = { y, end: x + item.width };
    if (item.hasEOL) {
      lines.push(line.trim());
      line = '';
      prior = null;
    }
  }
  if (line.trim()) lines.push(line.trim());
  return lines.join('\n').trim();
}
