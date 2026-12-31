// posting-match.js is a page script and looks for its boxes on the page when it loads. On a server there is no page.
globalThis.document ??= { querySelectorAll: () => [] };
