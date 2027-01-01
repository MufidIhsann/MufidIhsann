import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const ASSETS = path.join(ROOT, 'assets');
const HEIGHTS = { hero: 460, skills: 580, contrib: 580, languages: 260 };
const ANIM = {
  hero: { fps: 15, quality: 78 },
  skills: { fps: 12, quality: 82 },
  contrib: { fps: 12, quality: 80 },
  languages: { fps: 12, quality: 86 },
};
const TARGET = {
  hero: 'reel-hero.webp',
  skills: 'reel-skills.webp',
  contrib: 'reel-contrib.webp',
  languages: 'reel-languages.webp',
};

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

function serve() {
  const server = http.createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.resolve(ROOT, '.' + pathname);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404).end('not found');
      return;
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file)] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

function chromePath() {
  const candidates = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);
  return candidates.find((p) => fs.existsSync(p));
}

function encodeWebp(view, framesDir, files) {
  const out = path.join(ASSETS, TARGET[view]);
  const anim = ANIM[view];
  if (!anim) {
    execFileSync('cwebp', ['-quiet', '-q', '88', '-m', '6', '-metadata', 'none', files[0], '-o', out]);
    return out;
  }
  const args = ['-loop', '0'];
  const delay = Math.round(1000 / anim.fps);
  for (const frame of files) {
    args.push('-d', String(delay), '-lossy', '-q', String(anim.quality), '-m', '6', frame);
  }
  args.push('-o', out);
  execFileSync('img2webp', args);
  return out;
}

async function main() {
  const wanted = process.argv.slice(2).filter((a) => HEIGHTS[a]);
  const views = wanted.length ? wanted : Object.keys(HEIGHTS);

  for (const bin of ['cwebp', 'img2webp']) {
    try {
      execFileSync('which', [bin], { stdio: 'ignore' });
    } catch {
      throw new Error(`${bin} tidak ditemukan. Install webp dulu.`);
    }
  }

  const server = await serve();
  const port = server.address().port;
  const browser = await chromium.launch({
    executablePath: chromePath(),
    headless: true,
    args: [
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
      '--hide-scrollbars',
      '--force-color-profile=srgb',
      '--no-sandbox',
    ],
  });

  try {
    for (const view of views) {
      const height = HEIGHTS[view];
      const page = await browser.newPage({
        viewport: { width: 1200, height },
        deviceScaleFactor: 1,
      });
      page.on('pageerror', (err) => console.error(`[${view}] pageerror:`, err.message));
      page.on('console', (msg) => {
        if (msg.type() === 'error') console.error(`[${view}] console:`, msg.text());
      });

      await page.goto(`http://127.0.0.1:${port}/scripts/render/scene.html?view=${view}`, {
        waitUntil: 'load',
      });
      await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });

      const count = await page.evaluate(() => window.__frameCount || 1);
      const framesDir = fs.mkdtempSync(path.join(os.tmpdir(), `desk-${view}-`));
      const files = [];
      try {
        for (let i = 0; i < count; i++) {
          await page.evaluate((frame) => window.__renderFrame(frame), i);
          await page.evaluate(
            () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
          );
          const file = path.join(framesDir, `f${String(i).padStart(3, '0')}.png`);
          await page.screenshot({
            path: file,
            clip: { x: 0, y: 0, width: 1200, height },
            animations: 'disabled',
          });
          files.push(file);
        }
        const out = encodeWebp(view, framesDir, files);
        const kb = (fs.statSync(out).size / 1024).toFixed(0);
        console.log(`${view}: ${count} frame -> ${path.relative(ROOT, out)} (${kb} KB)`);
      } finally {
        fs.rmSync(framesDir, { recursive: true, force: true });
        await page.close();
      }
    }
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
