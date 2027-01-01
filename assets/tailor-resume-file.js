// The reader itself is file-reader.js, shared by every page that takes a file (12-31).
// It is asked for when a file is picked, never imported on top: a blocked or lost file-reader.js then stops this one file, not the whole page that imports us.
export async function resumeReader() {
  for (const again of ['', '&again=' + Date.now()]) {      // a browser may remember a script that failed, so the second try has an address of its own
    if (window.ATSReader) return window.ATSReader;
    await import('./file-reader.js?v=1231lines' + again).catch(() => {});
  }
  if (window.ATSReader) return window.ATSReader;
  const title = 'The file reader did not load.', line = 'Check your connection, or paste the text.';
  throw Object.assign(new Error(title + ' ' + line), { name: 'FileError', file: 'reader', title, line });
}
export const readResume = async (file) => (await resumeReader()).read(file);
