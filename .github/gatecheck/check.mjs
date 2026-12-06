// Sign-in screen check: on a fresh iPhone, nothing of the app is reachable until someone signs in.
import { webkit, devices } from 'playwright';
import { writeFileSync, mkdirSync } from 'fs';
const BASE = 'http://127.0.0.1:8080/';
const OUT = process.env.OUT || 'gatecheck-out'; mkdirSync(OUT, { recursive: true });
const log = []; let failed = 0;
const ok = (c, m) => { log.push(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) failed++; };
const browser = await webkit.launch();
async function phone(accountsOff) {
  const ctx = await browser.newContext({ ...devices['iPhone 15 Pro Max'] });
  if (accountsOff) await ctx.route('**/firebase-config.js', (r) => r.fulfill({ contentType: 'application/javascript', body: 'window.TOMESTEAD_FIREBASE = null; window.TOMESTEAD_BOOKS = {};' }));
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  return { ctx, page, errs };
}
// 1. a brand-new install: the sign-in screen and nothing else
{
  const { ctx, page, errs } = await phone(false);
  // the very first paint, before any of the app's scripts run
  await page.goto(BASE, { waitUntil: 'commit' });
  await page.waitForSelector('#addBtn', { state: 'attached' });
  ok(!(await page.isVisible('#addBtn')), 'first paint: Add is not shown before sign-in is ready');
  await page.waitForSelector('#gate .gate-form', { timeout: 60000 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}/1-signin.png` });
  ok(await page.isVisible('#gate'), 'sign-in screen is up');
  for (const sel of ['#addBtn', '.topbar', '#stage', '#room3d']) ok(!(await page.isVisible(sel).catch(() => false)), `${sel} is not shown`);
  const m = await page.evaluate(() => ({ sh: document.scrollingElement.scrollHeight, ih: innerHeight, kids: [...document.body.children].filter((e) => e.id !== 'gate' && getComputedStyle(e).display !== 'none').map((e) => e.id || e.className || e.tagName) }));
  ok(m.sh <= m.ih + 1, `the page behind can't scroll (height ${m.sh} vs ${m.ih})`);
  ok(m.kids.filter((k) => k !== 'SCRIPT').length === 0, `nothing but the sign-in screen is drawn (${m.kids.join(', ') || 'none'})`);
  // scroll every way, with the keyboard up, then see what's under the top of the screen
  await page.focus('#gEmail'); await page.keyboard.type('a');
  for (const y of [-2000, 2000, -5000]) { await page.evaluate((y) => { scrollBy(0, y); document.scrollingElement.scrollTop += y; const g = document.getElementById('gate'); if (g) g.scrollTop += y; }, y); await page.waitForTimeout(300); }
  const hits = await page.evaluate(() => [[20, 20], [innerWidth - 30, 60], [innerWidth / 2, 10], [innerWidth / 2, innerHeight - 20]].map(([x, y]) => { const e = document.elementFromPoint(x, y); return !e || e.closest('#gate') || e === document.body || e === document.documentElement ? 'gate' : (e.id || e.className || e.tagName); }));
  ok(hits.every((h) => h === 'gate'), `only the sign-in screen is under a tap anywhere (${hits.join(', ')})`);
  const add = await page.locator('#addBtn').click({ timeout: 2000, force: true }).then(() => 'clicked').catch(() => 'blocked');
  ok(add === 'blocked', 'Add can\'t be pressed');
  const dlg = await page.evaluate(() => [...document.querySelectorAll('dialog[open], .modal:not([hidden])')].filter((e) => getComputedStyle(e).display !== 'none').length);
  ok(dlg === 0, 'no add-a-book form opened');
  await page.screenshot({ path: `${OUT}/2-signin-after-scroll.png` });
  ok(errs.length === 0, `no page errors (${errs.join(' | ')})`);
  await ctx.close();
}
// 2. accounts switched off: the app opens as it always did
{
  const { ctx, page, errs } = await phone(true);
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForTimeout(4000);
  ok(!(await page.evaluate(() => document.documentElement.classList.contains('auth-gate'))), 'accounts off: no sign-in screen');
  ok(await page.evaluate(() => !!document.querySelector('#addBtn') && getComputedStyle(document.querySelector('.topbar')).display !== 'none'), 'accounts off: the app is drawn');
  ok(errs.length === 0, `accounts off: no page errors (${errs.join(' | ')})`);
  await ctx.close();
}
await browser.close();
writeFileSync(`${OUT}/log.txt`, log.join('\n') + '\n');
console.log(log.join('\n'));
process.exit(failed ? 1 : 0);
