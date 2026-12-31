// Runs before first paint: tells the CSS which prerendered block (landing or editor grid) matches the address.
document.documentElement.setAttribute(
  "data-route",
  /^#\/(r\/|start|import)/.test(location.hash) ? "editor" : "landing",
);
// A saved resume gets its "Continue" line on the first page; its room is kept from the first frame, so nothing moves when it arrives.
try {
  for (var draft = 0; draft < localStorage.length; draft++) {
    var draftKey = localStorage.key(draft) || "";
    if (draftKey.indexOf("atshack.builder.") === 0 && (localStorage.getItem(draftKey) || "").indexOf('"hasSavedChanges":true') > 0)
      document.documentElement.setAttribute("data-drafts", "");
  }
} catch (error) {
  /* storage is off: there is nothing to continue */
}

// B-010 (12-24): on a slow connection the app script can take many seconds. Until it mounts, a tap on a builder link
// shows a busy state on that link instead of looking dead. The app replaces the page when it mounts.
document.addEventListener("click", function (event) {
  var link = event.target && event.target.closest && event.target.closest('a[href^="#/"]');
  if (!link || document.documentElement.hasAttribute("data-app-ready")) return;
  link.setAttribute("aria-busy", "true");
  link.setAttribute("data-busy-label", "Opening the builder...");
});
