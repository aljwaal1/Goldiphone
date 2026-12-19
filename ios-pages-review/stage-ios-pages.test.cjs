'use strict';
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const os = require('node:os');
const { test } = require('node:test');

const repo = path.resolve(__dirname, '..');
const cli = path.join(__dirname, 'stage-ios-pages.cjs');
const source = path.join(repo, 'ios-web');
const required = ["explapp-base.v1.css","explapp-ui.v1.mjs","gold-calculator.js","gold-ios.v1.css","gold-ios.v1.mjs","icon-192.png","icon-512.png","index.html","manifest.webmanifest","market-freshness.js","sw.js"];
const forbidden = ['mobile/index.html', 'desktop/index.html', '.github/workflows/deploy-pages.yml', '.git/config', 'ios-web/index.html', 'ios-pages-review/stage-ios-pages.cjs'];

function stage(output) {
  return spawnSync(process.execPath, [cli, output], { cwd: repo, encoding: 'utf8' });
}

test('stages the iOS PWA and serves its exact local assets under a subpath', async (t) => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'pwa-pages-test-'));
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }));
  const dest = path.join(temp, 'site');
  const result = stage(dest);
  assert.equal(result.status, 0, result.stderr);
  assert.ok(fs.existsSync(path.join(dest, '.nojekyll')));

  const app = '/ios-preview/';
  const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.csv': 'text/csv', '.webmanifest': 'application/manifest+json' };
  const server = http.createServer((req, res) => {
    if (!req.url.startsWith(app)) return res.writeHead(404).end();
    const local = req.url.slice(app.length) || 'index.html';
    if (!/^[\w./-]+$/.test(local) || local.split('/').includes('..')) return res.writeHead(404).end();
    fs.readFile(path.join(dest, local), (err, body) => err ? res.writeHead(404).end() :
      res.writeHead(200, { 'Content-Type': mime[path.extname(local)] || 'application/octet-stream' }).end(body));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const start = 'http://127.0.0.1:' + server.address().port + app;
  const page = await fetch(start);
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.match(html, /<html[^>]*\blang="ar"/i);
  assert.match(html, /rel="manifest"/);
  assert.equal((await fetch(new URL('../', start))).status, 404);
  assert.match(html, /data-explapp-reminder\s+data-reminder-title="[^"]+"/);
  assert.match(html, /<link[^>]+href="\.\/explapp-reminders\.css"/);
  assert.match(html, /<script[^>]+src="\.\/explapp-reminders\.js"[^>]*><\/script>/);

  const worker = fs.readFileSync(path.join(dest, 'sw.js'), 'utf8');
  assert.match(worker, /v4-ios-portfolio-reminders/);
  assert.match(html, /id="gold-pf"/);
  const cacheArray = worker.match(/const (?:CORE|ASSETS)\s*=\s*(?:new Set\()?\[([^\]]*)\]/);
  assert.ok(cacheArray, 'precached assets can be enumerated');
  const cached = [...cacheArray[1].matchAll(/['"]([^'"]+)['"]/g)].map(match => match[1]);
  for (const file of ['explapp-reminders.js', 'explapp-reminders.css']) assert.ok(cached.includes(file), file + ' must work offline');
  const manifestURL = new URL('manifest.webmanifest', start);
  const manifest = await (await fetch(manifestURL)).json();
  assert.equal(new URL(manifest.scope, manifestURL).href, start);
  assert.equal(new URL(manifest.start_url, manifestURL).href, start);
  assert.equal(manifest.display, 'standalone');

  for (const local of new Set([...required, ...cached, ...manifest.icons.map(icon => icon.src), 'sw.js'])) {
    const res = await fetch(new URL(local, start));
    assert.equal(res.status, 200, local);
    const returned = Buffer.from(await res.arrayBuffer());
    assert.deepEqual(returned, fs.readFileSync(path.join(dest, local)), local);
    if (!local.startsWith('gold-portfolio.') && !local.startsWith('explapp-reminders.') && local !== 'index.html' && local !== 'sw.js')
      assert.deepEqual(returned, fs.readFileSync(path.join(source, local)), local);
  }
  for (const local of forbidden) assert.equal((await fetch(new URL(local, start))).status, 404, local);
});

test('does not overwrite an existing folder or write inside the source checkout', (t) => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'pwa-pages-guard-'));
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }));
  const sample = path.join(temp, 'unchanged.txt');
  fs.writeFileSync(sample, 'keep');
  assert.notEqual(stage(temp).status, 0);
  assert.equal(fs.readFileSync(sample, 'utf8'), 'keep');
  const inside = path.join(repo, '.ios-pages-invalid-' + process.pid);
  t.after(() => fs.rmSync(inside, { recursive: true, force: true }));
  assert.notEqual(stage(inside).status, 0);
  assert.equal(fs.existsSync(inside), false);
});

