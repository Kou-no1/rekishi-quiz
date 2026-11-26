import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createServer } from '../scripts/serve.mjs';

const configuredModule = process.env.UWASA_PLAYWRIGHT_MODULE || process.env.UWASA_PLAYWRIGHT;
const moduleId = configuredModule && path.isAbsolute(configuredModule)
  ? pathToFileURL(configuredModule).href : configuredModule;
const { chromium } = await import(moduleId || 'playwright-core');
const cases = JSON.parse(await readFile(new URL('../data/cases.json', import.meta.url), 'utf8'));
const screenshotDir = process.env.UWASA_SCREENSHOTS;
if (screenshotDir) await mkdir(screenshotDir, { recursive: true });

const server = createServer();
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const base = 'http://127.0.0.1:' + server.address().port + '/';
let browser;
try {
  browser = await chromium.launch(process.env.UWASA_BROWSER
    ? { executablePath: process.env.UWASA_BROWSER } : { channel: 'chrome' });
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' });
  let page = await context.newPage();
  page.setDefaultTimeout(7000);
  const external = [], errors = [], failures = [], requested = new Set();
  context.on('request', req => {
    const url = new URL(req.url());
    if (!['http:', 'https:', 'ws:', 'wss:'].includes(url.protocol)) return;
    requested.add(url.pathname);
    if (url.origin !== new URL(base).origin || req.method() !== 'GET') external.push(req.method() + ' ' + url);
  });
  page.on('websocket', socket => external.push(socket.url()));
  page.on('pageerror', e => errors.push(String(e)));
  context.on('response', response => {
    if (response.status() >= 400) failures.push(response.status() + ' ' + response.url());
  });
  const game = (name, attrs = '') => '[data-game="' + name + '"]' + attrs;
  const choice = (name, n) => game(name, '[data-n="' + n + '"]');
  const target = (sel) => page.locator(sel + ':visible').first();
  const baseText = locator => locator.evaluate(element => {
    const copy = element.cloneNode(true);
    copy.querySelectorAll('rt,rp').forEach(annotation => annotation.remove());
    return copy.textContent;
  });

  async function press(sel, keyboard = false) {
    const button = target(sel);
    await button.waitFor();
    if (!keyboard) {
      await button.click();
      return;
    }
    for (let i = 0; i < 160; i++) {
      if (await page.evaluate(selector => document.activeElement?.matches(selector), sel)) {
        await page.keyboard.press('Enter');
        return;
      }
      await page.keyboard.press('Tab');
    }
    throw Error('Tab navigation did not reach ' + sel);
  }
  async function saveEvidence(id, keyboard = false) {
    await press(game('source', '[data-id="' + id + '"]'), keyboard);
    await press(game('savecard', '[data-id="' + id + '"]'), keyboard);
    assert.equal(await page.locator('#confirm-card').isEnabled(), false);
    await press('#modal [data-type="2"]', keyboard);
    await press('#confirm-card', keyboard);
    await page.locator('#modal').waitFor({ state: 'hidden' });
  }
  async function shot(name) {
    if (screenshotDir) await page.screenshot({ path: path.join(screenshotDir, name + '.png') });
  }
  async function fitsViewport() {
    const widths = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    assert.ok(widths[0] <= widths[1] + 1, 'Horizontal overflow ' + widths.join(' / '));
  }
  async function tab(name, keyboard = false) {
    await press(game('tab', '[data-tab="' + name + '"]'), keyboard);
  }
  async function start(c, keyboard) {
    assert.equal(await target(game('begin')).isEnabled(), false);
    await press(choice('first', (c.correctVerdict + 1) % 4), keyboard);
    await press(choice('confidence', 1), keyboard);
    await press(game('begin'), keyboard);
  }
  async function conclude(c, evidence, keyboard = false, fullScore = true) {
    await tab('deduce', keyboard);
    assert.equal(await target(game('to-action')).isEnabled(), false);
    await press(choice('verdict', c.correctVerdict), keyboard);
    for (const id of evidence) await press(game('evidence', '[data-id="' + id + '"]'), keyboard);
    await press(choice('reason', c.reasoningOptions.findIndex(x => x.correct)), keyboard);
    await press(game('to-action'), keyboard);
    await press(choice('action', c.actionOptions.findIndex(x => x.correct)), keyboard);
    await press(game('finish'), keyboard);
    await page.locator('.report h1').waitFor();
    assert.equal(await baseText(page.locator('.report h1')), '事件解決レポート');
    const score = Number((await page.locator('.report-score strong').innerText()).match(/\d+/)[0]);
    if (fullScore) assert.equal(score, 100, 'Score CASE ' + c.id);
    else assert.ok(score > 0 && score < 100, 'Partial evidence score CASE ' + c.id);
    assert.ok((await baseText(page.locator('.report'))).includes(c.explanation.truth));
    return score;
  }

  await page.goto(base);
  await page.locator('.hero').waitFor();
  await fitsViewport();
  await shot('hq-desktop');
  await page.locator('#settings-btn').click();
  assert.equal(await page.locator('#setting-sound').isChecked(), false);
  await page.locator('#setting-light').check();
  assert.equal(await page.locator('#setting-reading').isChecked(), true);
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
  assert.ok(await page.locator('body.reading rt:visible').count() > 0);
  await page.keyboard.press('Escape');
  await page.reload();
  await page.locator('.hero').waitFor();
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
  await page.locator('#settings-btn').click();
  await page.locator('#setting-light').uncheck();
  await page.locator('#setting-reading').uncheck();
  await page.keyboard.press('Escape');
  await page.reload();
  await page.locator('.hero').waitFor();
  assert.equal(await page.locator('rt:visible').count(), 0);
  await page.locator('#settings-btn').click();
  assert.equal(await page.locator('#setting-reading').isChecked(), false);
  await page.locator('#setting-reading').check();
  await page.keyboard.press('Escape');
  await page.reload();
  await page.locator('.hero ruby rt:visible').first().waitFor();
  await page.locator('#guide').click();
  assert.match(await baseText(page.locator('#modal')), /ミライ町では/);
  await page.keyboard.press('Escape');

  for (const c of cases) {
    const keyboard = c.id === 1;
    const viewport = c.id === 2 ? { width: 390, height: 844 }
      : c.id === 3 ? { width: 768, height: 1024 } : { width: 1366, height: 768 };
    await page.setViewportSize(viewport);
    await page.goto(base + '?case=' + c.id);
    await target(game('begin')).waitFor();
    await fitsViewport();
    if (c.id === 2) await shot('case-mobile');
    if (c.id === 3) await shot('case-tablet');
    assert.equal(await baseText(page.locator('.fiction')), '架空の情報・学習用');
    assert.ok(await page.locator('.fiction ruby rt:visible').count() > 0);
    await start(c, keyboard);
    if (c.id === 1) {
      await press(game('hint'), true);
      await press('#more-hint', true);
      await press('#more-hint', true);
      assert.equal(await page.locator('#modal .hint-list li').count(), 3);
      await page.keyboard.press('Escape');
    }
    const combo = c.validEvidenceCombinations[c.id % c.validEvidenceCombinations.length];
    for (const id of combo) await saveEvidence(id, keyboard);
    if (c.id === 1) {
      await tab('board', true);
      await press(game('link'), true);
      assert.equal(await page.locator('.link-row').count(), 1);
      const order = await page.locator('.evidence-card .source-id').allTextContents();
      await press(game('move', '[data-n="1"][data-dir="-1"]'), true);
      assert.deepEqual(await page.locator('.evidence-card .source-id').allTextContents(), [order[1],order[0]]);
      await shot('evidence-board');
      await page.reload();
      assert.deepEqual(await page.locator('.evidence-card .source-id').allTextContents(), [order[1],order[0]]);
      assert.equal(await page.locator('.link-row').count(), 1);
    }
    if (c.id === 2) {
      await tab('board');
      await fitsViewport();
      await press(game('home'));
      await page.goto(base + '?case=2');
      await page.locator('.evidence-card').first().waitFor();
      assert.equal(await page.locator('.evidence-card').count(), combo.length);
      await fitsViewport();
    }
    if (c.id === 8) {
      await press(game('tool','[data-id="photo"]'));
      await page.locator('.inv-photo-frame img').first().waitFor();
      await shot('investigation-desktop');
    }
    await conclude(c, combo, keyboard);
    if (c.id === 1) await shot('report-desktop');
    console.log('CASE ' + String(c.id).padStart(2,'0') + ' / 100点 / ' + combo.join('+'));
  }

  const c = cases[0];
  await page.goto(base + '?case=1');
  await page.locator('.report-score').waitFor();
  assert.match(await page.locator('.report-score strong').innerText(), /^100/);
  await press(game('retry'));
  await start(c, false);
  const secondRoute = c.validEvidenceCombinations[0];
  for (const id of secondRoute) await saveEvidence(id);
  await conclude(c, secondRoute);
  await press(game('retry'));
  await start(c, false);
  const unrelated = c.investigationSources.find(s => !c.validEvidenceCombinations.flat().includes(s.id));
  await saveEvidence(unrelated.id);
  const partial = await conclude(c, [unrelated.id], false, false);

  // A new context revisits an unexplored case, using only resources cached at the first launch.
  const offlineContext = await browser.newContext();
  try {
    const offlinePage = await offlineContext.newPage();
    await offlinePage.goto(base);
    await offlinePage.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    await offlineContext.setOffline(true);
    const response = await offlinePage.goto(base + '?case=18');
    assert.ok(response?.fromServiceWorker());
    await offlinePage.locator('[data-game="begin"]:visible').first().waitFor();
    assert.ok(await offlinePage.locator('.post-text rt:visible').count() > 0);
    assert.equal(await offlinePage.locator('.sns figure img').evaluate(async img => {await img.decode(); return img.naturalWidth > 0;}), true);
    for (const [key,n] of [['first',0],['confidence',1]]) await offlinePage.locator(choice(key,n)+':visible').first().click();
    await offlinePage.locator(game('begin')+':visible').first().click();
    await offlinePage.locator(game('tool','[data-id="photo"]')+':visible').first().click();
    await offlinePage.locator('.inv-photo-scene img').first().waitFor();
    const imagesReady = await offlinePage.locator('.inv-photo-scene img').evaluateAll(async imgs => {
      await Promise.all(imgs.map(img=>img.decode())); return imgs.length >= 2 && imgs.every(img=>img.naturalWidth > 0);
    });
    assert.ok(imagesReady);
    page = offlinePage;
    const case18 = cases.find(item => item.id === 18);
    for (const id of case18.validEvidenceCombinations[0]) await saveEvidence(id);
    await conclude(case18, case18.validEvidenceCombinations[0]);
    await page.reload();
    await page.locator('.report-score').waitFor();
    assert.match(await page.locator('.report-score strong').innerText(), /^100/);
  } finally { await offlineContext.close(); }
  assert.deepEqual(external, []);
  assert.deepEqual(failures, []);
  assert.deepEqual(errors, []);
  assert.ok(requested.has('/data/cases.json'));
  console.log('Passed 20 full UI investigations, alternate and partial outcomes (' + partial +
    '/100), reload, touch-size layouts, keyboard-only case, offline deep link and same-origin audit.');
} finally {
  try { await browser?.close(); }
  finally { server.closeAllConnections?.(); await new Promise(resolve => server.close(resolve)); }
}
