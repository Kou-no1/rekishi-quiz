import assert from 'node:assert/strict';
import http from 'node:http';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import {isAbsolute} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createServer} from '../scripts/serve.mjs';

const moduleId=process.env.UWASA_PLAYWRIGHT_MODULE || process.env.UWASA_PLAYWRIGHT;
const {chromium}=await import(moduleId && isAbsolute(moduleId) ? pathToFileURL(moduleId).href : moduleId || 'playwright-core');
const mount='/rekishi-quiz/uwasa-chosadan/';
const precache=await readFile(new URL('../precache.js',import.meta.url),'utf8');
const required=JSON.parse(precache.match(/const PRECACHE = (\[[\s\S]+?\]);/)[1]);
let revision='first';
const staticServer=createServer();
const server=http.createServer((req,res)=>{
  if(!req.url.startsWith(mount)){res.writeHead(404).end();return}
  req.url='/'+req.url.slice(mount.length);
  if(req.url==='/precache.js'){
    res.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'no-store'});
    res.end(precache.replace(/const CACHE_REVISION = "[^"]+";/,'const CACHE_REVISION = "'+revision+'";'));
  }else staticServer.emit('request',req,res);
});
server.listen(0,'127.0.0.1');
await once(server,'listening');
const base='http://127.0.0.1:'+server.address().port+mount;
let browser;
try{
  browser=await chromium.launch(process.env.UWASA_BROWSER ? {executablePath:process.env.UWASA_BROWSER} : {channel:'chrome'});
  const ctx=await browser.newContext();
  const page=await ctx.newPage();
  await page.goto(base);
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  const keyPrefix='uwasa-hq:'+mount+':';
  const urls=await page.evaluate(async key=>(await (await caches.open(key)).keys()).map(r=>r.url),keyPrefix+revision);
  assert.deepEqual(new Set(urls),new Set(required.map(path=>new URL(path,base).href)));
  const sibling='uwasa-hq:/other-class/:first';
  await page.evaluate(key=>caches.open(key).then(()=>true),sibling);
  await ctx.setOffline(true);
  for(const id of [8,9]){
    const response=await page.goto(base+'?case='+id);
    assert.ok(response.fromServiceWorker());
    await page.locator('.sns rt').first().waitFor();
    if(id===8){
      const image=page.locator('.sns figure img');
      await image.evaluate(node=>node.decode());
      const url=await image.evaluate(node=>getComputedStyle(node).content);
      assert.match(url,/photo-08-post-ruby\.svg/);
    }else{
      const video=page.locator('.sns video');
      await video.evaluate(async v=>{
        if(v.readyState<1)await new Promise((resolve,reject)=>{v.addEventListener('loadedmetadata',resolve,{once:true});v.addEventListener('error',reject,{once:true})});
        v.currentTime=v.duration/2;
        await new Promise(resolve=>v.addEventListener('seeked',resolve,{once:true}));
      });
      assert.ok(await video.evaluate(v=>v.currentTime>0));
    }
  }
  const output=await page.evaluate(async()=>{
    const {readingText}=await import('./js/reading.js');
    const svg=await fetch('./assets/tools/photo-08-ruby.svg');
    const video=await fetch('./assets/tools/stage-full.mp4',{headers:{Range:'bytes=12-25'}});
    return {reading:readingText('調査'),svg:svg.status,range:video.status,size:(await video.arrayBuffer()).byteLength};
  });
  assert.deepEqual(output,{reading:'調査（ちょうさ）',svg:200,range:206,size:14});
  await ctx.setOffline(false);
  revision='second';
  await page.evaluate(async()=>{
    const reg=await navigator.serviceWorker.ready;
    await reg.update();
  });
  await page.waitForFunction(async()=>!!(await navigator.serviceWorker.getRegistration()).waiting);
  await page.close();
  const next=await ctx.newPage();
  await next.goto(base);
  await next.waitForFunction(async ([previous,current])=>{
    const keys=await caches.keys();
    return keys.includes(current)&&!keys.includes(previous);
  },[keyPrefix+'first',keyPrefix+'second']);
  assert.ok(await next.evaluate(async key=>(await caches.keys()).includes(key),sibling));
  console.log(required.length+' scoped assets cached; offline rubric, photo, video seek, 206 byte range and isolated cache update passed.');
}finally{
  await browser?.close();
  server.closeAllConnections();
  await new Promise(resolve=>server.close(resolve));
}
