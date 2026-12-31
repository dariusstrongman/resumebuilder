/* ATSHack pay-button trust line. ONE source of truth: the text is assets/trust-line.txt (same string, kept equal by atshack_cleanup_checks.py 12c).
   It matches terms.html: Stripe is the payment processor; "if something breaks on our end ... we will regenerate it for free or refund the charge
   regardless of your plan"; contact@atshack.com. Every pay control carries data-pay; this script puts the line right after it (after the last of
   a run of data-pay siblings). The builder dialog reuses the same string. */
(function () {
  var LINE = "Secure checkout by Stripe \u00b7 Free fix or refund if it breaks \u00b7 Questions? contact@atshack.com";
  var MAIL = "contact@atshack.com";
  if (!document.getElementById("trust-line-css")) {
    var st = document.createElement("style");
    st.id = "trust-line-css";
    st.textContent = ".trust-line{display:block;flex:0 0 100%;grid-column:1/-1;width:100%;box-sizing:border-box;margin:8px 0 0;font-size:13px;line-height:1.45;" +
      "font-weight:500;color:var(--trust-line-ink,inherit);text-align:inherit}.trust-wrap>.btn,.trust-wrap>button{width:100%}.trust-line a{color:inherit!important;text-decoration:underline;text-underline-offset:2px}" +
      "[data-free-tailoring] .trust-line,[data-free-tailoring] [data-tailor-payment-note]{display:none}";
    document.head.appendChild(st);
  }
  // What happens after the payment, said first (12-30): only Pro renews. The Tailor page says it above its own button.
  function renews(btn) {
    var form = btn.closest("form");
    if (form && form.querySelector(".buy__row")) return "";
    var pro = /pro_(monthly|yearly)/.test((btn.getAttribute("data-plan") || "") + (btn.getAttribute("href") || "")) || btn.id === "planContinue";
    return pro ? "Pro renews until you cancel, any time." : "Pay once. Nothing renews.";
  }
  function add(btn) {
    var last = btn;
    while (last.nextElementSibling && last.nextElementSibling.hasAttribute("data-pay") && last.nextElementSibling.getAttribute("data-pay") !== "covered") last = last.nextElementSibling;
    var anchor = last, par = last.parentNode;
    // a pay button sitting in a row/grid next to other things: the line goes under the whole row, not between its items
    // (data-pay="inside" keeps it inside the container, e.g. a plan picker that is hidden until opened)
    if (btn.getAttribute("data-pay") !== "inside" && par && par !== document.body) {
      var cs = window.getComputedStyle(par);
      var multi = cs.display.indexOf("flex") === 0 && cs.flexDirection.indexOf("row") === 0;
      var others = Array.prototype.some.call(par.children, function (c) { return !c.hasAttribute("data-pay") && !c.classList.contains("trust-line"); });
      if (multi && others) anchor = par;
    }
    var nx = anchor.nextElementSibling;
    if (nx && nx.classList.contains("trust-line")) return;
    var p = document.createElement("p");
    p.className = "trust-line";
    var first = renews(btn);
    if (first) { var b = document.createElement("strong"); b.textContent = first; p.appendChild(b); p.appendChild(document.createTextNode(" ")); }
    var i = LINE.indexOf(MAIL);
    p.appendChild(document.createTextNode(LINE.slice(0, i)));
    var a = document.createElement("a");
    a.href = "mailto:" + MAIL;
    a.textContent = MAIL;
    p.appendChild(a);
    p.appendChild(document.createTextNode(LINE.slice(i + MAIL.length)));
    var gp = anchor.parentNode, gcs = window.getComputedStyle(gp);
    if (anchor === last && gcs.display === "grid" && btn.getAttribute("data-pay") !== "inside") {
      // a grid parent (e.g. the home plan cards, rows fixed by a subgrid): a new child would shift every row, so the button and its line
      // share the one grid slot the button had
      var wrap = document.createElement("div");
      wrap.className = "trust-wrap";
      gp.insertBefore(wrap, btn);
      var run = [];
      for (var n = btn; ; n = n.nextElementSibling) { run.push(n); if (n === last) break; }
      run.forEach(function (n) { wrap.appendChild(n); });
      wrap.appendChild(p);
      return;
    }
    anchor.parentNode.insertBefore(p, anchor.nextSibling);
    if (anchor === last) {
      var pc = window.getComputedStyle(last.parentNode);
      if (pc.display.indexOf("flex") === 0 && pc.flexDirection.indexOf("row") === 0) last.parentNode.style.flexWrap = "wrap";
    }
  }
  // data-pay="covered": a second pay link inside a card that already carries the line (e.g. "Go Pro, annual" under "Go Pro, monthly")
  function run() { Array.prototype.forEach.call(document.querySelectorAll("[data-pay]:not([data-pay=covered])"), add); }
  run();   // the script stands after the pay buttons, before the first frame (12-29); a late one finds its line there and adds nothing
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run);
  window.ATSHACK_TRUST_LINE = LINE;
})();
