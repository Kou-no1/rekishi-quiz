import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
import {scoreCase,newDraft,fileNo} from '../js/core.js';

const root=new URL('../',import.meta.url);
const cases=JSON.parse(await readFile(new URL('data/cases.json',root),'utf8'));
const tools=JSON.parse(await readFile(new URL('data/tools.json',root),'utf8'));
test('20 cases have 4 balanced difficulty levels, 4 balanced verdicts and case-specific materials',async()=>{
 assert.equal(cases.length,20);
 for(const field of ['difficulty','correctVerdict']){
   for(const level of [0,1,2,3])assert.equal(cases.filter(c=>c[field]===level).length,5,field+' '+level);
 }
 assert.equal(new Set(cases.map(c=>c.id)).size,cases.length);
 for(const c of cases){
   const ids=c.investigationSources.map(s=>s.id);
   assert.deepEqual(c.evidenceCards.map(e=>e.id).sort(),[...ids].sort());
   assert.equal(c.hints.length,3);
   assert.ok(c.validEvidenceCombinations.length>=2);
   assert.ok(c.reasoningOptions.some(o=>o.correct)&&c.actionOptions.some(o=>o.correct));
   assert.ok(c.skillTags.every(i=>i>=0&&i<=7));
   for(const combo of c.validEvidenceCombinations)assert.ok(combo.length>=2&&new Set(combo).size===combo.length&&combo.every(id=>ids.includes(id)));
   for(const t of c.investigationTools)assert.ok(tools[c.id]?.[t]);
   await access(new URL('assets/case-'+fileNo(c.id)+'.webp',root));
   for(const source of [c.initialPost,...c.investigationSources])if(source.media){
     assert.ok(source.media.src.startsWith('./assets/'));await access(new URL(source.media.src,root));
   }
 }
});
test('all authored evidence paths score 100 including reasoned uncertainty; guessing earns partial credit',()=>{
 let paths=0;
 for(const c of cases){
   for(const combo of c.validEvidenceCombinations){
     const d={...newDraft(c.id),verdict:c.correctVerdict,seen:[...combo],evidence:[...combo],reason:c.reasoningOptions.findIndex(a=>a.correct),action:c.actionOptions.findIndex(a=>a.correct)};
     assert.deepEqual(scoreCase(c,d),{verdict:25,evidence:35,analysis:25,action:15,total:100},c.title+' '+combo);
     assert.ok(scoreCase(c,{...d,evidence:[]}).total<100);
     assert.equal(scoreCase(c,{...d,hints:3}).total,100);
     assert.ok(scoreCase(c,{...d,reason:c.reasoningOptions.findIndex(a=>!a.correct)}).total<100);
     paths++;
   }
 }
 assert.ok(paths>=40);
});
