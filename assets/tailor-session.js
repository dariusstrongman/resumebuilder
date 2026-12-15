// NO_LOST_INPUT: Keep tailoring drafts and results in the current tab.
window.ATSTailorSession = {
  get(key) {
    try { return JSON.parse(sessionStorage.getItem(key)); } catch (_) { return null; }
  },
  set(key, value) {
    try { sessionStorage.setItem(key, JSON.stringify(value)); } catch (_) {}
  },
  remove(key) {
    try { sessionStorage.removeItem(key); } catch (_) {}
  }
};
