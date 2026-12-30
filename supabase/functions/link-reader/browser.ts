// link-reader/browser.ts: the place for a browser-based reader, for pages that show nothing until their scripts have run.
// Not used: nothing is started and nothing is called while this is null. To add one, set `browserReader` to a function that opens the
// address and returns the finished page's HTML. read.ts asks it last, only for a page that was allowed and opened normally but came back
// empty. Whatever does the opening must check addresses itself, as net.ts does, for every request the page makes.
export type BrowserReader = (url: URL, signal: AbortSignal) => Promise<string | null>;
export const browserReader: BrowserReader | null = null;
