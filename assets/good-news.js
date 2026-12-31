/* assets/good-news.js (12-31): the fireworks for good news: small from the card for an interview, big over the page for an offer, none for a no.
 * One canvas in #newsHost, it takes no clicks, is gone after about 2 seconds, and is never there with less motion or on a page nobody looks at. Loaded by assets/jobs-page.js the first time there is good news.
 *   ATSGoodNews.play('interview' | 'offer', node) -> { stop() }, so Undo can stop it      ATSGoodNews.stop() */
(function (root) {
  'use strict';
  var doc = root.document, COL = ['#FFB53D', '#FFD27A', '#2F6FE4', '#1E9A58', '#FFFFFF'], LIFE = 900, canvas = null, raf = 0, wasHidden = true;
  function stop() { root.cancelAnimationFrame(raf); if (!canvas) return; var h = canvas.parentNode; canvas.remove(); canvas = null; if (h && h.id === 'newsHost') h.hidden = wasHidden; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function play(kind, node) {
    stop(); var big = kind === 'offer', none = { stop: function () {} }; if (!/^(interview|offer)$/.test(kind) || doc.hidden || root.matchMedia('(prefers-reduced-motion:reduce)').matches) return none;
    var host = doc.getElementById('newsHost') || doc.body, c = canvas = doc.createElement('canvas'), W = root.innerWidth, H = root.innerHeight, dp = Math.min(2, root.devicePixelRatio || 1), x = c.getContext('2d'); if (!x) { canvas = null; return none; }
    c.id = 'boom'; c.setAttribute('aria-hidden', 'true'); c.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9999'; wasHidden = host.hidden; if (host.id === 'newsHost') host.hidden = false; host.append(c); c.width = W * dp; c.height = H * dp; x.scale(dp, dp);
    var r = node && node.isConnected ? node.getBoundingClientRect() : { left: W / 2, top: H / 2, width: 0, height: 0 }, ox = Math.max(40, Math.min(W - 40, r.left + r.width / 2)), oy = Math.max(120, Math.min(H - 60, r.top + r.height / 2)), n = big ? 9 : 4, dots = big ? 46 : 30;
    var shells = Array.from({ length: n }, function (_, k) {
      var s = { t0: k * (big ? 150 : 130), x0: big ? rnd(W * .2, W * .8) : ox, y0: big ? H : oy - 10, up: big ? 430 : 300, col: COL[k % 3], tx: big ? rnd(W * .12, W * .88) : Math.max(50, Math.min(W - 50, ox + [-95, 80, -20, 130][k])), ty: big ? rnd(H * .12, H * .45) : Math.max(60, oy - [120, 165, 215, 95][k]) };
      s.p = Array.from({ length: dots }, function (_, j) { var a = j / dots * 6.283 + rnd(-.07, .07), v = rnd(.55, 1) * (big ? 165 : 105); return [Math.cos(a) * v, Math.sin(a) * v, rnd(.8, 1.15), Math.random() < .22 ? COL[4] : Math.random() < .3 ? COL[(k + 1) % 4] : '']; }); return s;
    }), END = shells[n - 1].t0 + shells[n - 1].up + LIFE, s0 = root.performance.now();
    function far(q) { q = Math.max(0, q) / LIFE; return [1 - Math.pow(1 - q, 3), q]; }
    function frame(t) {
      if (canvas !== c) return; var T = t - s0; x.clearRect(0, 0, W, H); x.lineCap = 'round';
      shells.forEach(function (s) {
        var u = T - s.t0; if (u < 0) return;
        if (u < s.up) { var e = 1 - Math.pow(1 - u / s.up, 2), e2 = 1 - Math.pow(1 - Math.max(0, u - 45) / s.up, 2); x.globalAlpha = .9; x.strokeStyle = s.col; x.lineWidth = 2; x.beginPath(); x.moveTo(s.x0 + (s.tx - s.x0) * e2, s.y0 + (s.ty - s.y0) * e2); x.lineTo(s.x0 + (s.tx - s.x0) * e, s.y0 + (s.ty - s.y0) * e); x.stroke(); return; }
        u -= s.up; if (u > LIFE) return; var d = far(u), d0 = far(u - 55)[0], q = d[1];
        s.p.forEach(function (p) { var a = 1 - q / p[2]; if (a <= 0) return; x.globalAlpha = Math.min(1, a * 1.5); x.strokeStyle = p[3] || s.col; x.lineWidth = a * 2.4 + .4; x.beginPath(); x.moveTo(s.tx + p[0] * d0, s.ty + p[1] * d0 + 46 * q * q); x.lineTo(s.tx + p[0] * d[0], s.ty + p[1] * d[0] + 52 * q * q + .6); x.stroke(); });
      });
      if (T < END) raf = root.requestAnimationFrame(frame); else stop();
    }
    raf = root.requestAnimationFrame(frame); setTimeout(function () { if (canvas === c) stop(); }, END + 400);      // also when the page went to the back meanwhile
    return { stop: function () { if (canvas === c) stop(); } };
  }
  root.ATSGoodNews = { play: play, stop: stop };
})(window);
