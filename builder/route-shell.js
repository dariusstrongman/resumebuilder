// Runs before first paint: tells the CSS which prerendered block (landing or editor grid) matches the address.
document.documentElement.setAttribute(
  "data-route",
  /^#\/(r\/|start|import)/.test(location.hash) ? "editor" : "landing",
);
