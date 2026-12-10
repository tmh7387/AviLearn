const { chromium } = require('playwright');
(async () => {
  const [url, out, ...ts] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  p.on('console', m => console.log('console:', m.text()));
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto(url + '?t=0', { waitUntil: 'networkidle' });
  await p.waitForSelector('body[data-ready]', { timeout: 90000 });
  for (const t of ts) {
    await p.evaluate(t => window.__at(t), +t);
    await p.screenshot({ path: `${out}/t${String(t).padStart(5, '0')}.png`, clip: { x: 0, y: 0, width: 1920, height: 1080 } });
  }
  console.log('END', await p.evaluate(() => JSON.stringify([window.__END, window.__KN.map(k=>k.map(Math.round))])));
  await b.close();
})();
