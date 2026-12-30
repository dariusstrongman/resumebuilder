// Draws the icons from the site's own mark. Run: node extension/make-icons.cjs (needs Playwright)
const { chromium } = require('playwright');
const path = require('path');
const { mark: shape } = require('./brand.json');
// Small sizes get a heavier check and letter so they stay clear; 128 has the store's 16 px of clear space.
const mark = (check, gap, radius, scale = 0.2112) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="100%" height="100%" style="display:block"><rect width="32" height="32" rx="${radius}" fill="${shape.tile}"/><g transform="translate(${16 - 52.5 * scale} ${16 - 51 * scale}) scale(${scale})"><mask id="m" maskUnits="userSpaceOnUse" x="-10" y="-10" width="130" height="130"><rect x="-10" y="-10" width="130" height="130" fill="#fff"/><path d="${shape.check}" fill="none" stroke="#000" stroke-width="${gap}"/></mask><path d="${shape.letter}" fill="#fff" mask="url(#m)"/><path d="${shape.check}" fill="none" stroke="${shape.accent}" stroke-width="${check}"/></g></svg>`;
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const [size, inner, svg] of [[16, 16, mark(16, 26, 7, 0.255)], [32, 32, mark(14, 24, 7, 0.235)], [48, 48, mark(12, 22, 7)], [128, 96, mark(12, 22, 7)]]) {
    await page.setViewportSize({ width: size, height: size });
    // on a dark toolbar the navy tile needs a thin light edge
    await page.setContent(`<body style="margin:0;display:grid;place-items:center;height:${size}px;background:transparent"><div style="width:${inner}px;height:${inner}px;border-radius:${inner * 7 / 32}px;box-shadow:${size === 128 ? '0 0 6px rgba(255,255,255,.55)' : 'none'}">${svg}</div>`);
    await page.screenshot({ path: path.join(__dirname, `src/icons/icon${size}.png`), omitBackground: true });
  }
  await browser.close();
})();
