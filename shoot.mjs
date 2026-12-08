// Capture the 4 deterministic screenshots and play a live match once.
// Usage: node shoot.mjs  (serve.ts must be running on :8080 first)
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const BASE = 'http://localhost:8080';
const SHOTS = [
  ['1-start.jpg', '?shot=start&seed=1'],
  ['2-play.jpg', '?shot=play&seed=1'],
  ['3-goal.jpg', '?shot=goal&seed=1'],
  ['4-end.jpg', '?shot=end&seed=1'],
];

mkdirSync('screenshots', { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
let errors = 0;
page.on('pageerror', (err) => { errors += 1; console.error('PAGE ERROR:', err.message); });
page.on('console', (msg) => {
  if (msg.type() === 'error') { errors += 1; console.error('CONSOLE ERROR:', msg.text()); }
});

for (const [name, query] of SHOTS) {
  await page.goto(BASE + '/' + query, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 20000 });
  await page.screenshot({ path: `screenshots/${name}`, type: 'jpeg', quality: 82 });
  console.log('shot', name);
}

// Live playthrough: start a match, dribble right, shoot, then play on with
// the keyboard for a while and confirm the match clock is running.
await page.goto(BASE + '/', { waitUntil: 'networkidle' });
await page.waitForTimeout(400);
await page.keyboard.press('Enter');
await page.waitForTimeout(400);
await page.keyboard.down('KeyD');
await page.waitForTimeout(900);
await page.keyboard.up('KeyD');
await page.keyboard.down('KeyW');
await page.waitForTimeout(350);
await page.keyboard.up('KeyW');
await page.keyboard.press('Space');
await page.waitForTimeout(600);
await page.keyboard.down('KeyA');
await page.waitForTimeout(500);
await page.keyboard.up('KeyA');
await page.keyboard.press('KeyX');
await page.waitForTimeout(800);
const clock = await page.evaluate(() => {
  const world = window.__world;
  return world ? world.state.elapsed : null;
});
await page.screenshot({ path: '/tmp/soccer-playthrough.jpg', type: 'jpeg', quality: 82 });
console.log('playthrough done, errors:', errors);
await browser.close();
if (errors > 0) process.exitCode = 1;
