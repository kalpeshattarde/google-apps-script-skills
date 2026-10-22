#!/usr/bin/env node
// Screenshot any local HTML file (or http:// URL, e.g. the local emulator) with headless Chrome/Edge.
// Usage: node tools/screenshot.mjs <file.html> <out.png> [width=1280] [height=900] [light|dark] [full]
import { launch, fileUrl } from '../tests/lib/cdp.mjs';

const [file, out, w = '1280', h = '900', theme = 'light', full] = process.argv.slice(2);
if (!file || !out) {
  console.error('Usage: node tools/screenshot.mjs <file.html> <out.png> [width] [height] [light|dark] [full]');
  process.exit(1);
}
const browser = await launch();
try {
  const page = await browser.newPage({ width: Number(w), height: Number(h), mobile: Number(w) < 600 });
  await page.setTheme(theme);
  const hash = file.indexOf('#'); // page.html#tab keeps its hash (the catalog's tabs)
  await page.goto(/^https?:\/\//.test(file) ? file : hash === -1 ? fileUrl(file) : fileUrl(file.slice(0, hash)) + file.slice(hash), 1200);
  await page.screenshot(out, { fullPage: full === 'full' });
  if (page.errors.length) console.error('Page errors:\n  ' + page.errors.join('\n  '));
  console.log(out);
} finally {
  await browser.close();
}
