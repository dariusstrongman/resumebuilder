// How our scripts on an application page talk to the program around them. In Chrome that is the extension's worker. The server runner
// (apply-runner/) puts its own bridge in first, and then every other script is the very same file. hasOwn: an element on the page with this name is not ours.
if (!Object.hasOwn(globalThis, 'applyBridge')) globalThis.applyBridge = {
  say: (message) => chrome.runtime.sendMessage(message),
  hear: (work) => chrome.runtime.onMessage.addListener(work)
};
