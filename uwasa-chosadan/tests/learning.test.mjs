import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {makeReport} from '../js/core.js';
import {serializeCsv,serializeJson,readBackup,getRank,getBadges,getSkillStats,getRecommendations,createQrSvg} from '../js/learning.js';

const cases = JSON.parse(await readFile(new URL('../data/cases.json',import.meta.url),'utf8'));
function fullReport(c) {
  return makeReport(c,{
    first:(c.correctVerdict + 1) % 4, confidence:2, verdict:c.correctVerdict, evidence:c.validEvidenceCombinations[0],
    reason:c.reasoningOptions.findIndex(o=>o.correct),action:c.actionOptions.findIndex(o=>o.correct),
    tools:Object.fromEntries(c.investigationTools.map(key=>[key,{completed:true}])), seen:c.investigationSources.map(s=>s.id),
    note:'=SUM(1,2) "比較"\n次の調査',
  });
}
const complete = {cases,records:Object.fromEntries(cases.map(c=>[c.id,fullReport(c)]))};
const empty = {cases,records:{}};

test('completed reports for the whole catalog round-trip in JSON and CSV',()=>{
  for(const [format,serialize] of [['csv',serializeCsv],['json',serializeJson]]) {
    assert.deepEqual(readBackup(serialize(complete),format,cases),complete.records);
    assert.deepEqual(readBackup(serialize(empty),format,cases),{});
  }
  assert.match(serializeCsv(complete),/"'=SUM/);
});
test('invalid, injected and inconsistent imports are rejected as a whole',()=>{
  for(const change of [
    root=>{root.records['99']=root.records['1'];},
    root=>{root.records['1'].score.total=0;},
    root=>{root.records['1'].score.action=0;root.records['1'].score.total-=15;},
    root=>{root.records['1'].tools=['arbitrary'];},
    root=>{root.records['1'].finishedAt='yesterday';},
    root=>{root.records['1'].reason=900;},
    root=>{root.records['1'].evidence=['unknown'];},
    root=>{root.records['1'].seen=[];},
    root=>{root.version=100;},
  ]) {
    const backup=JSON.parse(serializeJson(complete)); change(backup);
    assert.throws(()=>readBackup(JSON.stringify(backup),'json',cases));
  }
  assert.throws(()=>readBackup('a,b,c\n','csv',cases));
  assert.throws(()=>readBackup('"open','csv',cases));
});
test('eight skills distinguish no evidence from low scores; badges use evidence and tools',()=>{
  assert.ok(getSkillStats(empty).every(s=>s.value === null && s.count === 0));
  assert.equal(getRank(empty),'見習い調査員');
  assert.ok(getBadges(empty).every(b=>!b.earned));
  assert.ok(getSkillStats(complete).every(s=>s.value === 100 && s.count >= 1));
  assert.ok(getBadges(complete).every(b=>b.earned));
  assert.equal(getRank(complete),'情報マスター');
  const weak=structuredClone(complete.records[11]); weak.score.analysis=0; weak.score.evidence=0;
  const context={cases,records:{11:weak}};
  const recommendation=getRecommendations(context)[0];
  assert.equal(getSkillStats(context)[recommendation.skill.id].value,0);
  assert.ok(!context.records[recommendation.c.id]);
});
test('local QR encoder creates distinct square matrices with a four-module quiet zone',()=>{
  const url='https://school.example.jp/materials/uwasa-chosadan/?case=';
  const svg=createQrSvg(url+'1');
  assert.match(svg,/viewBox="0 0 (\d+) \1"/);
  assert.match(svg,/M4 4h1v1h-1z/);
  assert.notEqual(svg,createQrSvg(url+'2'));
  // Independent fixture from ReportLab QRCode(version=4, level=M), byte mode and mask 6.
  const side = Number(svg.match(/viewBox="0 0 (\d+)/)[1])-8;
  assert.equal(side,33);
  const bits=Array(side*side).fill('0');
  for (const [,x,y] of svg.matchAll(/M(\d+) (\d+)h1v1h-1z/g)) bits[(Number(y)-4)*side+Number(x)-4]='1';
  assert.equal(createHash('sha256').update(bits.join('')).digest('hex'),'0a92a5a79b3d1643fc680bea2bd474a42c92e3147a08ea717d22b03963b3181b');
});
