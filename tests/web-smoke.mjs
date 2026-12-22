// Browser end-to-end test: node tests/web-smoke.mjs <url> <chromium|firefox|webkit> [device name]
import { chromium, firefox, webkit, devices } from 'playwright';
import path from 'node:path';
const [url, engine = 'chromium', device] = process.argv.slice(2);
const video = path.resolve('tests/fixture.mp4');
const t0 = Date.now(), T = () => ((Date.now() - t0) / 1000).toFixed(1) + 's';
const browser = await { chromium, firefox, webkit }[engine].launch(engine === 'chromium' ? { args: ['--autoplay-policy=no-user-gesture-required'] } : {});
const ctx = await browser.newContext(device ? { ...devices[device] } : { viewport: { width: 1400, height: 900 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
let ok = false, why = '';
try {
  await page.goto(url, { waitUntil: 'load' });
  console.log(T(), 'loaded', await page.title());
  if (await page.$('#len')) await page.selectOption('#len', 'auto').catch(() => {});
  await page.setInputFiles('#file', video);
  await page.click('#goBtn');
  await page.waitForFunction(() => !document.getElementById('results').hidden && document.querySelectorAll('.clip').length > 0, null, { timeout: 15 * 60e3, polling: 1000 });
  console.log(T(), 'clips:', await page.$$eval('.clip', (c) => c.length));
  await page.click('.clip .thumb');
  await page.waitForSelector('#eExport', { state: 'visible', timeout: 30e3 });
  await page.waitForTimeout(2000);
  await page.click('#eExport');
  await page.waitForFunction(() => { const o = document.getElementById('eOut'); return o && !o.hidden && /Done/.test(document.getElementById('eExpTxt').textContent); }, null, { timeout: 5 * 60e3, polling: 1000 });
  why = await page.textContent('#eExpTxt');
  console.log(T(), 'export:', why);
  ok = parseFloat((why.match(/([\d.]+) MB/) || [])[1] || '0') > 0.05;
} catch (e) { why = String(e.message || e).split('\n')[0]; }
await page.screenshot({ path: `shot-${engine}${device ? '-' + device.replace(/\W+/g, '_') : ''}.png` }).catch(() => {});
console.log(ok ? 'PASS' : 'FAIL', engine, device || 'desktop', '-', why);
if (errors.length) console.log('page errors:', errors.slice(0, 5));
await browser.close();
process.exit(ok ? 0 : 1);
