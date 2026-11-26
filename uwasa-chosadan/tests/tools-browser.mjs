import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, extname, isAbsolute, join, resolve, sep } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(await readFile(join(root, 'data/tools.json'), 'utf8'));
const cases = JSON.parse(await readFile(join(root, 'data/cases.json'), 'utf8'));
const selectedModule = process.env.UWASA_PLAYWRIGHT_MODULE;
const { chromium } = selectedModule
  ? await import(isAbsolute(selectedModule) ? pathToFileURL(selectedModule) : selectedModule)
  : await import('playwright').catch(() => import('playwright-core'));
const harness = `<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="./css/tools.css"><style>html{background:#101824;color:white;font:100% system-ui}main{max-width:40rem;margin:auto}</style><main></main><script type="module">
import {renderTool} from './js/tools.js';
const cases=await fetch('./data/cases.json').then(r=>r.json());
const c=cases.find(c=>c.id===Number(location.hash.slice(1))), tool=c.investigationTools[0];
const storageKey='case'+c.id;
window.state=JSON.parse(localStorage.getItem(storageKey)||'{}');
await renderTool(document.querySelector('main'),c,tool,window.state,next=>{ window.state=next;localStorage.setItem(storageKey,JSON.stringify(next)); });
</script></html>`;
const types = { '.css':'text/css', '.js':'text/javascript', '.json':'application/json', '.jpg':'image/jpeg', '.mp4':'video/mp4', '.vtt':'text/vtt' };
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (path === '/__tools') {
      res.writeHead(200, { 'Content-Type':'text/html; charset=utf-8' }).end(harness);
      return;
    }
    const file = resolve(root, '.' + path);
    if (!file.startsWith(root + sep) || !types[extname(file)]) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'Content-Type':types[extname(file)] }).end(await readFile(file));
  } catch { res.destroy(); }
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
let browser;
try {
  const url = 'http://127.0.0.1:' + server.address().port;
  browser = await chromium.launch(process.env.UWASA_BROWSER
    ? { executablePath:process.env.UWASA_BROWSER, headless:true }
    : { channel:'chrome', headless:true });
  const ctx = await browser.newContext({ viewport:{width:390,height:844}, hasTouch:true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const control = id => page.locator('[data-tool-control="' + id + '"]');
  const state = () => page.evaluate(() => window.state);
  const capture = process.env.UWASA_SCREENSHOT_DIR;
  if (capture) await mkdir(capture, {recursive:true});
  assert.equal(cases.length, 20);
  for (const c of cases) {
    const kind = c.investigationTools[0], d = data[c.id][kind];
    assert.equal(Object.keys(data[c.id]).length, c.investigationTools.length);
    // Use a fresh document so the test fixture mirrors a standalone restored visit.
    await page.goto(url + '/__tools?case=' + c.id + '#' + c.id);
    await page.locator('.inv-task').waitFor();
    assert.ok(!(await state()).completed, 'tool should start unsolved: ' + c.id);
    if ('answers' in d) assert.equal(await control('answer-' + d.correct).isDisabled(), true);
    if (kind === 'photo') {
      await page.locator('.inv-photo-frame').tap({position:{x:70,y:60}});
      assert.equal((await state()).markers.length, 1);
      await control('zoom-in').click();
      await control('zoom-out').click();
      await control('split').focus();
      await page.keyboard.press('Home');
      assert.equal((await state()).split, 0);
      await control('meta').click();
      if (d.measure) await control('measure').click();
      for (const src of await page.locator('.inv-photo').evaluateAll(imgs => imgs.map(i => [i.complete, i.naturalWidth]))) {
        assert.ok(src[0] && src[1] > 100, 'local evidence image failed');
      }
    }
    if (kind === 'timeline') {
      if (d.video) {
        for (const clip of ['post','full']) {
          await control('video-' + clip).click();
          const film = page.locator('video');
          await film.evaluate(v => v.play());
          await page.waitForFunction(() => document.querySelector('video').currentTime > 0);
          await film.evaluate(v => v.pause());
        }
      }
      await control('check-order').click();
      assert.ok(!(await state()).completed);
      for (let i = 1; i < d.events.length; i++) {
        await control('event-0--1').focus();
        await page.keyboard.press('Enter');
      }
      await control('check-order').click();
    }
    if (kind === 'source') {
      for (const node of d.nodes.filter(n => n.parent).slice(0, d.requiredTraces)) {
        await control('node-' + node.id).click();
        await control('follow').click();
        assert.equal((await state()).pick, node.parent);
      }
    }
    if (kind === 'graph') {
      await control('axis-zoom').click();
      if (d.denominator) await control('unit-percent').click();
      if (d.excerpt) {
        assert.equal(await page.locator('.inv-bar').count(), 2);
        await control('slice-all').click();
        assert.equal(await page.locator('.inv-bar').count(), d.points.length);
      }
      await control('sample').click();
    }
    if (kind === 'sort') {
      for (let i = 0; i < d.cards.length; i++) await control('sort-' + i + '-0').click();
      await control('check-sort').click();
      assert.ok(!(await state()).completed);
      for (const [i, card] of d.cards.entries()) await control('sort-' + i + '-' + card.type).click();
      await control('check-sort').click();
    }
    if (kind === 'feed') {
      assert.equal(await page.locator('.inv-feed-item').count(), 4);
      await control('tap-0').click();
      assert.equal(await page.locator('.inv-feed-item small').filter({hasText:d.tags[0]}).count(), 3);
      await control('all').click();
      assert.equal(await page.locator('.inv-feed-item').count(), d.posts.length);
    }
    if ('answers' in d) {
      await control('answer-' + ((d.correct + 1) % d.answers.length)).click();
      assert.ok(!(await state()).completed, 'wrong analysis should not count');
      await control('answer-' + d.correct).click();
    }
    const solved = await state();
    assert.equal(solved.completed, true, c.id + ' should be solved');
    await page.reload();
    await page.locator('.inv-task').waitFor();
    assert.deepEqual(await state(), solved, 'saved state should survive reload');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    assert.equal(overflow, false, 'mobile viewport overflow in ' + c.id);
    if (capture && [8,12,14].includes(c.id)) await page.screenshot({path:join(capture, 'tool-' + c.id + '.png'),fullPage:true});
  }
  assert.deepEqual(errors, []);
  console.log('PASS: 20 investigation tools, incorrect attempts, touch and keyboard controls, responsive fit, reload persistence.');
} finally {
  if (browser) await browser.close();
  server.close();
}
