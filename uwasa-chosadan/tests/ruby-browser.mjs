import assert from 'node:assert/strict';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import {isAbsolute} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createServer} from '../scripts/serve.mjs';

const entry=process.env.UWASA_PLAYWRIGHT_MODULE || process.env.UWASA_PLAYWRIGHT;
const {chromium}=await import(entry && isAbsolute(entry) ? pathToFileURL(entry).href : entry || 'playwright-core');
const cases=JSON.parse(await readFile(new URL('../data/cases.json',import.meta.url),'utf8'));
const server=createServer();
server.listen(0,'127.0.0.1');
await once(server,'listening');
const base='http://127.0.0.1:'+server.address().port+'/';
let browser;
try{
  browser=await chromium.launch(process.env.UWASA_BROWSER ? {executablePath:process.env.UWASA_BROWSER} : {channel:'chrome'});
  const page=await browser.newPage({viewport:{width:1280,height:800},serviceWorkers:'block',reducedMotion:'reduce'});
  page.setDefaultTimeout(7000);
  await page.addInitScript(()=>{window.print=()=>{};});
  const errors=[],missed=[];
  let scans=0;
  page.on('pageerror',e=>errors.push(String(e)));
  async function audit(screen){
    // Include content below the fold, but skip native controls, graphic assets and invisible DOM.
    const problems=await page.evaluate(()=>{
      const found=new Set();
      const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
      const range=document.createRange();
      for(let node=walker.nextNode();node;node=walker.nextNode()){
        const el=node.parentElement,text=node.textContent;
        if(!el || el.closest('script,style,noscript,textarea,select,input,svg,[contenteditable=true]'))continue;
        if(!/[\p{Script=Han}\u3005\u3006]/u.test(text) || /^(https?:\/\/|blob:)/.test(text.trim()))continue;
        if(!el.checkVisibility({opacityProperty:true,visibilityProperty:true}))continue;
        range.selectNodeContents(node);
        if(!Array.from(range.getClientRects()).some(box=>box.width>0&&box.height>0))continue;
        const ruby=el.closest('ruby');
        if(ruby&&!el.closest('rt,rp')&&ruby.querySelector(':scope > rt')?.checkVisibility())continue;
        found.add(el.tagName.toLowerCase()+' #'+el.id+' .'+el.className+' '+text.trim().slice(0,100));
      }
      if(document.querySelector('ruby ruby'))found.add('nested ruby');
      return [...found];
    });
    if(problems.length)missed.push([screen,problems]);
    scans++;
  }
  const click=async selector=>page.locator(selector+':visible').first().click();
  const game=(key,attr='')=>'[data-game="'+key+'"]'+attr;
  const n=k=>'[data-n="'+k+'"]';
  const id=k=>'[data-id="'+k+'"]';
  const tab=k=>click(game('tab','[data-tab="'+k+'"]'));
  await page.goto(base);await page.locator('.hero ruby rt').first().waitFor();
  await audit('catalog');
  await click('#settings-btn');await audit('settings');
  await page.locator('#setting-reading').uncheck();
  assert.equal(await page.locator('rt:visible').count(),0);
  await page.locator('#setting-reading').check();await audit('settings after toggle');
  await page.keyboard.press('Escape');await click('#guide');await audit('guide');await page.keyboard.press('Escape');
  for(const c of cases){
    await page.goto(base+'?case='+c.id);await page.locator('.sns').waitFor();
    await audit('post '+c.id);
    await click(game('first',n(0)));await click(game('confidence',n(1)));await click(game('begin'));await audit('investigation '+c.id);
    for(const s of c.investigationSources){
      await click(game('source',id(s.id)));await audit('source '+c.id+s.id);
      if(c.id===1 && c.validEvidenceCombinations[0].includes(s.id)){
        await click(game('savecard',id(s.id)));await audit('classify '+s.id);
        await click('[data-type="2"]');await click('#confirm-card');await audit('saved '+s.id);
      }
    }
    for(const tool of c.investigationTools){
      await click(game('tool',id(tool)));await page.locator('.inv-task').waitFor();await audit('tool '+c.id+' '+tool);
    }
    if(c.id===1){
      await click(game('hint'));await click('#more-hint');await click('#more-hint');await audit('three hints');await page.keyboard.press('Escape');
      await tab('board');await audit('board');await click(game('link'));await audit('connected board');
      await tab('deduce');await audit('deduction');await click(game('verdict',n(c.correctVerdict)));
      for(const card of c.validEvidenceCombinations[0])await click(game('evidence',id(card)));
      await click(game('reason',n(c.reasoningOptions.findIndex(a=>a.correct))));
      await page.locator('#reason-note').fill('星砂《ほしずな》で鯱を調べた。');
      assert.ok((await page.locator('#note-preview rt').allTextContents()).includes('しゃち'));
      assert.ok((await page.locator('#note-preview rt').allTextContents()).includes('ほしずな'));
      await click(game('to-action'));await audit('actions');
      await click(game('action',n(c.actionOptions.findIndex(a=>a.correct))));await click(game('finish'));await audit('report');
      assert.ok((await page.locator('.report [data-plain-reading] rt').allTextContents()).includes('しゃち'));
    }
  }
  await page.goto(base+'?view=learning');await page.locator('.lr-history summary').waitFor();
  await click('.lr-history summary');await audit('learning history');
  await click('[data-print-record]');await page.emulateMedia({media:'print'});await audit('printed report');
  assert.ok((await page.locator('#lr-print-sheet [data-plain-reading] rt').allTextContents()).includes('ほしずな'));
  await page.evaluate(()=>window.dispatchEvent(new Event('afterprint')));await page.emulateMedia({media:'screen'});
  await page.goto(base+'?view=teacher');await page.locator('.lr-case-list').waitFor();
  for(const c of cases){
    await click('[data-case-id="'+c.id+'"]');
    await click('.lr-disclosure:not([data-share]) summary');
    await audit('teacher details '+c.id);
  }
  await click('[data-act=project]');await audit('projector post');await click('[data-act=next]');await audit('projector discussion');
  await click('[data-act=next]');await audit('projector answer');await page.keyboard.press('Escape');
  await click('[data-act=worksheet]');await page.emulateMedia({media:'print'});await audit('worksheet');
  assert.deepEqual(errors,[]);
  assert.deepEqual(missed,[]);
  console.log(scans+' screens checked for missing or nested ruby across '+cases.length+' cases.');
}finally{
  await browser?.close();
  server.closeAllConnections?.();await new Promise(done=>server.close(done));
}
