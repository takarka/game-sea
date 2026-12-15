(async () => {
// Renders the style-test scene headlessly and saves screenshots.
const { chromium } = require('playwright');
const base = process.argv[2] ?? 'http://localhost:5173/';
const out = process.argv[3] ?? './shots';
const shots = (process.argv[4] ?? 'morning:wide,sunset:wide,night:wide,morning:close').split(',');
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.text()); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
for (const s of shots) {
  const [preset, shot, boat] = s.split(':');
  const t0 = Date.now();
  await page.goto(`${base}?preset=${preset}&shot=${shot}${boat ? '&boat=' + boat : ''}&static&w=1280&h=720&pr=1.5`);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 240000 });
  await page.screenshot({ path: `${out}/${preset}-${shot}${boat ? '-' + boat : ''}.png` });
  console.log('saved', preset, shot, (Date.now() - t0) / 1000 + 's');
}
await browser.close();
})();
