// edit-link.js (12-10): the success page's "Edit this resume" link.
// Shown only to a signed-in buyer, and only once THIS order's saved row exists; it points at that exact row id.
(function (root) {
  function norm(t) { return String(t || '').replace(/\s+/g, ' ').trim(); }
  // Find the saved row for this order: same account, same tailored text. Newest match wins.
  async function findOrderResumeId(sb, userId, text) {
    if (!sb || !userId || !norm(text)) return '';
    try {
      var q = await sb.from('resumes').select('id, tailored_resume_text').eq('user_id', userId).order('created_at', { ascending: false }).limit(5);
      var rows = (q && q.data) || [];
      for (var i = 0; i < rows.length; i++) if (norm(rows[i].tailored_resume_text) === norm(text)) return rows[i].id;
    } catch (e) {}
    return '';
  }
  function editHref(id) { return '/dashboard/edit/?id=' + encodeURIComponent(id); }
  // Returns the href once the save confirms, or '' (guest, or not saved after the tries). Guests never query.
  async function resolveEditHref(sb, text, opts) {
    opts = opts || {};
    var tries = opts.tries == null ? 8 : opts.tries, wait = opts.wait == null ? 2000 : opts.wait;
    var u = null;
    try { var r = await sb.auth.getUser(); u = r && r.data && r.data.user; } catch (e) {}
    if (!u) return '';
    for (var i = 0; i < tries; i++) {
      var id = await findOrderResumeId(sb, u.id, text);
      if (id) return editHref(id);
      if (i < tries - 1) await new Promise(function (res) { setTimeout(res, wait); });
    }
    return '';
  }
  var api = { findOrderResumeId: findOrderResumeId, editHref: editHref, resolveEditHref: resolveEditHref };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.EditLink = api;
})(typeof window !== 'undefined' ? window : globalThis);
