// NO_LOST_INPUT: Keep tailoring drafts and results in the current tab.
window.ATSTailorSession = {
  get(key) {
    try { return JSON.parse(sessionStorage.getItem(key)); } catch (_) { return null; }
  },
  set(key, value) {
    try { sessionStorage.setItem(key, JSON.stringify(value)); } catch (_) {}
  },
  // ONE_DRAFT: a draft is only newer when the person changed something, not when a page merely opened and saved it again.
  setDraft(key, draft, fields) {
    const last = this.get(key);
    const same = last && fields.every((name) => (last[name] || '') === (draft[name] || ''));
    this.set(key, { ...draft, at: same ? last.at || 0 : Date.now() });
  },
  remove(key) {
    try { sessionStorage.removeItem(key); } catch (_) {}
  }
};
