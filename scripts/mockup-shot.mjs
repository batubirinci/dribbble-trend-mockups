// Screenshot one state of an HTML prototype.
// node mockup-shot.mjs <file.html#state | url> <out.png> [width=1440] [height=900]
// Run from a project that has `playwright` or `@playwright/test` installed (resolved from the cwd).
// Browser: $CHROMIUM_PATH, else the newest cached Playwright headless shell, else Playwright's default.
import { createRequire } from 'node:module';
import { existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import os from 'node:os';

const [target, out, w = '1440', h = '900'] = process.argv.slice(2);
if (!target || !out) throw new Error('usage: node mockup-shot.mjs <file.html#state|url> <out.png> [width] [height]');

const req = createRequire(join(process.cwd(), 'noop.js'));
let chromium;
for (const m of ['playwright', '@playwright/test']) { try { ({ chromium } = req(m)); break; } catch {} }
if (!chromium) throw new Error('playwright not found from this cwd: run inside a project with playwright, or `npm i -D playwright` in a scratch folder');

let executablePath = process.env.CHROMIUM_PATH;
const cache = join(os.homedir(), process.platform === 'darwin' ? 'Library/Caches/ms-playwright' : '.cache/ms-playwright');
if (!executablePath && existsSync(cache)) {
  const shell = readdirSync(cache).filter((d) => d.startsWith('chromium_headless_shell-')).sort().pop();
  const cand = shell && join(cache, shell, process.platform === 'darwin' ? 'chrome-headless-shell-mac-arm64/chrome-headless-shell' : 'chrome-headless-shell-linux64/chrome-headless-shell');
  if (cand && existsSync(cand)) executablePath = cand;
}

const url = /^https?:|^file:/.test(target) ? target : (() => {
  const [p, hash = ''] = target.split('#');
  return pathToFileURL(resolve(p)).href + (hash ? `#${hash}` : '');
})();
const browser = await chromium.launch({ headless: true, executablePath });
const page = await browser.newPage({ viewport: { width: Number(w), height: Number(h) } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(1800); // let entrance animations settle
await page.screenshot({ path: out });
await browser.close();
console.log(JSON.stringify({ out, errors }));
