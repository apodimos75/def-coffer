// Reads the clan Coffer board and sends a snapshot to the Apps Script web app.
// Secrets (set in GitHub: Settings > Secrets and variables > Actions):
//   COFFER_PASSWORD  - the clan password of the Coffer page
//   APPS_SCRIPT_URL  - the web app URL (ends with /exec)
//   LIVE_KEY         - the same value as the Script Property LIVE_KEY
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';

const COFFER = process.env.COFFER_URL || 'https://nexusportal.voltron.me/def/coffer';
const PASS = process.env.COFFER_PASSWORD;
const HOOK = process.env.APPS_SCRIPT_URL;
const KEY = process.env.LIVE_KEY;
if (!PASS || !HOOK || !KEY) {
  console.error('Missing COFFER_PASSWORD, APPS_SCRIPT_URL or LIVE_KEY');
  process.exit(1);
}
const extractSrc = readFileSync(new URL('./extract.js', import.meta.url), 'utf8');

async function scrape() {
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1700, height: 1000 }, locale: 'en-US' });
    const page = await ctx.newPage();
    await page.goto(COFFER, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForSelector('table tbody tr, input[type="password"]', { timeout: 45000 });
    if (await page.locator('input[type="password"]').count()) {
      await page.locator('input[type="password"]').first().fill(PASS);
      await page.getByRole('button', { name: /unlock/i }).first().click();
      await page.waitForSelector('table tbody tr', { timeout: 45000 }).catch(() => {
        throw new Error('The board did not open after entering the password (wrong password or the page changed)');
      });
    }
    await page.waitForFunction(() => document.querySelectorAll('table tbody tr').length > 10, null, { timeout: 45000 });
    if (!(await page.locator('thead th.cf-leaf').count())) {
      await page.locator('thead th', { hasText: 'Epic Monsters' }).first().click();
      await page.waitForSelector('thead th.cf-leaf', { timeout: 15000 });
    }
    await page.waitForTimeout(1500);
    const snap = await page.evaluate('(' + extractSrc + ')()');
    return snap;
  } finally {
    await browser.close();
  }
}

async function push(snap) {
  const res = await fetch(HOOK, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ key: KEY, snap }),
    redirect: 'follow'
  });
  const txt = await res.text();
  let j;
  try { j = JSON.parse(txt); } catch (e) { throw new Error('Unexpected reply from Apps Script: ' + txt.slice(0, 200)); }
  if (!j.ok) throw new Error('Apps Script refused the snapshot: ' + (j.error || 'unknown'));
  return j;
}

let lastErr;
for (let attempt = 1; attempt <= 3; attempt++) {
  try {
    const snap = await scrape();
    if (!snap.rows || snap.rows.length < 10 || !snap.events || !snap.events.length) {
      throw new Error('Snapshot looks wrong: ' + (snap.rows ? snap.rows.length : 0) + ' rows, ' + (snap.events ? snap.events.length : 0) + ' events');
    }
    const r = await push(snap);
    console.log('OK - rows:', snap.rows.length, 'events:', snap.events.length, 'running event:', r.active, 'discord posted:', r.posted, r.err ? ('(discord error: ' + r.err + ')') : '');
    process.exit(0);
  } catch (e) {
    lastErr = e;
    console.error('Attempt ' + attempt + ' failed: ' + (e && e.message ? e.message : e));
    await new Promise((r) => setTimeout(r, 8000));
  }
}
console.error('Giving up:', lastErr && lastErr.message);
process.exit(1);
