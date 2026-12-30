// Turns the job on screen into the text that goes in the posting box on the Tailor page.
export const MAX = 20000;   // the most the Tailor page takes
export const MIN = 50;      // the least it takes

const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function compose({ title = '', company = '', place = '', text = '' }) {
  const lines = text.trim().split('\n');
  while (lines.length && (!lines[0].trim() || [title, company, place].some((part) => part && same(part, lines[0])))) lines.shift();
  const head = [title, company, place].map((part) => part.trim()).filter(Boolean).join('\n');
  const full = [head, lines.join('\n').trim()].filter(Boolean).join('\n\n');
  if (full.length <= MAX) return { full, cut: false };
  const part = full.slice(0, MAX);
  const end = Math.max(part.lastIndexOf('\n'), part.lastIndexOf('. ') + 1);
  return { full: part.slice(0, end > MAX * 0.8 ? end : MAX).trim(), cut: true };
}

// The first lines a person can check the posting by, without repeating the title and company.
export function excerpt({ title = '', company = '', place = '', text = '' }) {
  const lines = text.split('\n').map((line) => line.trim()).filter(Boolean);
  while (lines.length > 1 && [title, company, place].some((part) => part && same(part, lines[0]))) lines.shift();
  return lines.slice(0, 5).join('\n').replace(/^- /gm, '\u2022 ').slice(0, 420);
}

export function wordCount(text) {
  const spaced = text.match(/[^\s\u3040-\u30ff\u3400-\u9fff]+/g)?.length || 0;
  const unspaced = text.match(/[\u3040-\u30ff\u3400-\u9fff]/g)?.length || 0;   // Japanese and Chinese have no spaces between words
  return unspaced > spaced ? { count: text.replace(/\s/g, '').length, unit: 'characters' } : { count: spaced, unit: spaced === 1 ? 'word' : 'words' };
}
