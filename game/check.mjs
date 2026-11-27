// Run from any directory with "node path/to/game/check.mjs". No network or packages required.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInContext, createContext } from 'node:vm';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const entries = ['../index.html', '../rekishi-jinbutsu-quiz.html'];
const scripts = entry => [...read(entry).matchAll(/<script\s+src=["']\.\/game\/([^"']+)["']/g)].map(match => match[1].split('?')[0]);
const bootScripts = scripts(entries[0]);
assert.deepEqual(bootScripts, scripts(entries[1]), 'The two public entry points must load the same app.');
const coreIndex = bootScripts.indexOf('core.js');
assert.ok(coreIndex > 0, 'The entry point must include the learning rules.');
const input = bootScripts.slice(0, coreIndex + 1).map(path => [path,read(path)]);

function launch(initial = new Map(), unavailable = false) {
  const storage = {
    getItem(key) {
      if (unavailable) throw new Error('Storage blocked');
      return initial.get(key) ?? null;
    },
    setItem(key,value) {
      if (unavailable) throw new Error('Storage blocked');
      initial.set(key,String(value));
    }
  };
  const realm = createContext({localStorage:storage});
  for (const [file,source] of input) runInContext(source,realm,{filename:file});
  return {game:realm.Rekishi, packs:realm.REKISHI_PACKS, storage:initial};
}

const {game,packs} = launch();
const native = value => JSON.parse(JSON.stringify(value));
const sameSet = (actual,expected,label) => assert.deepEqual([...new Set(actual)].sort(), [...new Set(expected)].sort(),label);
const countBy = (items,key) => items.reduce((counts,item) => {
  counts[item[key]] = (counts[item[key]] ?? 0) + 1;
  return counts;
}, {});
const unique = (values,label) => assert.equal(new Set(values).size,values.length,label);
const integerIndex = (value,n) => Number.isInteger(value) && value >= 0 && value < n;
const sourceUrl = value => ['https:','http:'].includes(new URL(value).protocol);
const parts = ['choice','source','compare','order'];

assert.equal(game.questions.length,825,'Authored questions');
assert.equal(game.figures.length,132,'Roster size');
assert.equal(game.bank.size,game.questions.length,'Question IDs must be unique');
assert.equal(game.people.size,game.figures.length,'Figure IDs must be unique');
unique(game.figures.map(f=>f.name),'Every figure needs a distinct name');
unique(game.questions.map(q=>q.prompt),'Repeated question wording');
unique(packs.flatMap(p=>Object.keys(p.sources)),'Source keys must not overwrite other packs');
sameSet(game.figures.map(f=>f.id),Array.from({length:132},(_,i)=>i+1),'Stable roster IDs 1–132');
const coverage=new Set();
for (const f of game.figures) {
  assert.ok(game.eras.includes(f.era) && [f.name,f.reading,f.brief,f.bio].every(s=>typeof s==='string' && s.trim()),'Incomplete figure ' + f.id);
}
for (const [key,source] of Object.entries(game.sources)) {
  assert.ok(typeof source[0]==='string' && source[0].trim() && sourceUrl(source[1]),'Invalid source '+key);
}
for (const q of game.questions) {
  const ref = q.id+' '+q.prompt;
  assert.match(q.id,/^[A-Za-z][A-Za-z0-9_-]*$/);
  assert.ok(game.eras.includes(q.era) && Number.isInteger(q.difficulty) && q.difficulty>=1 && q.difficulty<=4,ref);
  assert.ok(parts.includes(q.kind) && q.prompt.trim() && q.explanation.trim(),ref);
  assert.ok(q.options.length>=3 && q.options.length<=4 && q.options.every(o=>typeof o==='string' && o.trim()),ref);
  unique(q.options,ref);
  assert.ok(game.sources[q.source],ref+' missing source '+q.source);
  assert.ok(Array.isArray(q.people),ref);
  unique(q.people,ref);
  for(const person of q.people) {
    assert.ok(game.people.has(person),ref+' unknown figure '+person);
    coverage.add(person);
  }
  if(q.kind==='order') {
    assert.ok(Array.isArray(q.answer) && q.answer.length===q.options.length && q.answer.every(x=>integerIndex(x,q.options.length)),ref);
    unique(q.answer,ref);
  } else assert.ok(integerIndex(q.answer,q.options.length),ref);
  if(q.kind==='source'||q.kind==='compare') assert.ok(q.evidence?.trim(),ref+' missing evidence');
  if(q.kind==='compare') {
    assert.match(q.evidence,/資料\s*[AＡ]/,ref);
    assert.match(q.evidence,/資料\s*[BＢ]/,ref);
  }
}
sameSet(coverage,game.people.keys(),'All figures must occur in authored questions');
sameSet(game.questions.map(q=>q.kind),parts,'All four play formats need content');

// Content budgets are design targets shared by the packs.
const eraBudget = {弥生:36,飛鳥:52,奈良:46,平安:68,鎌倉:90,室町:76,安土桃山:76,江戸:98,明治:94,大正:50,昭和:54};
const original=game.questions.filter(q=>!q.id.startsWith('sg') && !q.id.startsWith('hw'));
assert.deepEqual(countBy(original,'era'),eraBudget,'Budgets by era');
assert.deepEqual(countBy(original,'difficulty'),{1:180,2:220,3:200,4:140},'Budgets by difficulty');

// Topic pools refer to the same question IDs as the main bank, preserving awarded XP.
const hanawa=game.courses.get('hanawa'), warlords=game.courses.get('sengoku');
assert.equal(hanawa.questions.length,30);
assert.ok(hanawa.questions.every(q=>q.people.includes(96) && game.bank.get(q.id)===q));
assert.equal(hanawa.questions.filter(q=>q.id.startsWith('hw')).length,25);
assert.equal(warlords.questions.filter(q=>q.id.startsWith('sg')).length,60);
for(const id of Array.from({length:12},(_,n)=>121+n)){
  assert.ok(warlords.figures.includes(id));
  assert.equal(warlords.questions.filter(q=>q.people[0]===id && q.id.startsWith('sg')).length,5);
}
assert.equal(game.allScope,132);
for(const f of game.figures){
  for(const full of [true,false]){
    const art=game.figureArt(f.id,full);
    if(f.id<=74 || f.id>=121){
      const slot=f.id<=74?f.id-1:74+f.id-121;
      assert.equal(art.src,'./game/art-v3/plate-'+Math.floor(slot/9)+(full?'-full.webp':'-faces.webp'));
      assert.equal(art.cell,slot%9);
    }
    const bytes=readFileSync(new URL('../'+art.src,import.meta.url));
    assert.equal(bytes.toString('ascii',0,4),'RIFF',art.src);
    assert.equal(bytes.toString('ascii',8,12),'WEBP',art.src);
  }
}
const day = 24*60*60*1000;
const start = Date.UTC(2026,10,27);
for(const difficulty of [1,2,3,4]) {
  const q = game.questions.find(q=>q.difficulty===difficulty && q.people.length);
  const p = game.freshProfile();
  const first = game.record(p,q,false,start);
  assert.equal(first.gain,2);
  assert.equal(game.record(p,q,false,start+1).gain,0);
  assert.equal(game.record(p,q,true,start+2).gain,4+difficulty*4);
  assert.equal(game.record(p,q,true,start+day+1).gain,0,'Review boundary');
  assert.equal(game.record(p,q,true,start+day+2).gain,4);
  assert.equal(game.record(p,q,true,start+2*day).gain,0,'Only one next-day bonus');
  assert.equal(p.xp,10+difficulty*4);
  assert.equal(p.records[q.id].attempts,6);
  assert.deepEqual(native(p.collected),[...q.people]);
  const mastered = game.stats(p);
  assert.equal(mastered.total,1);
  game.record(p,q,false,start+3*day);
  assert.equal(game.stats(p).wrong,1);
  assert.equal(game.stats(p).total,1,'Review mistakes must preserve the first mastery');
  const direct=game.freshProfile();
  assert.equal(game.record(direct,q,true,start).gain,6+difficulty*4,'First-try correct');
}
for(let level=1;level<=100;level++) {
  const threshold=game.requiredXP(level);
  assert.equal(game.getLevel(threshold),level);
  if(level>1)assert.equal(game.getLevel(threshold-1),level-1);
}
const empty=game.freshProfile('新しい手帳');
assert.equal(empty.xp,0);
assert.equal(game.getLevel(empty.xp),1);
assert.equal(Object.keys(empty.records).length,0);
assert.deepEqual(native([empty.collected,empty.stamps,empty.titles]),[[],[],[]]);

const legacyStorage=new Map([
  ['rekishi.collected.v1',JSON.stringify([1,'2',2,74,75,333,-1])],
  ['rekishi.muted.v1','true']
]);
const migrated=launch(legacyStorage).game;
const migratedData=migrated.load();
const old=migratedData.profiles[migratedData.active];
assert.equal(migratedData.version,2);
assert.deepEqual(native(old.collected),[1,2,74]);
assert.equal(old.muted,true);
assert.equal(old.xp,0);
assert.ok(old.legacyTitle);
await migrated.transaction(d=>{d.profiles[d.active].name='引き継ぎ済み'});
assert.equal(launch(legacyStorage).game.load().profiles[migratedData.active].name,'引き継ぎ済み','Migration must not overwrite a saved profile');
const emptyMigration=launch(new Map([['rekishi.collected.v1','{broken']])).game.load();
assert.equal(emptyMigration.profiles[emptyMigration.active].collected.length,0);
const denied=launch(new Map(),true).game;
assert.ok(denied.load().active);
await denied.transaction(d=>{d.profiles[d.active].name='メモリー'});
assert.equal(denied.load().profiles[denied.load().active].name,'メモリー');
assert.equal(denied.isDurable(),false);

// Separate learner notebooks can be stored, reset and reloaded independently.
await migrated.transaction(d=>{
  d.profiles.second=migrated.freshProfile('二人目');
  d.active='second';
  migrated.record(d.profiles.second,migrated.questions[0],true,start);
});
const beforeReset=migrated.load();
assert.ok(beforeReset.profiles.second.xp>0);
await migrated.transaction(d=>{d.profiles[d.active]=migrated.freshProfile('リセット後')});
const afterReset=launch(legacyStorage).game.load();
assert.equal(afterReset.profiles.second.xp,0);
assert.equal(Object.keys(afterReset.profiles.second.records).length,0);
assert.deepEqual(native(afterReset.profiles[migratedData.active].collected),[1,2,74]);

// Sample each filtered pool as the UI does. A small pool must never be padded with repeats.
const mix=game.freshProfile();
game.questions.forEach((q,i)=>{
  if(i%5===1)mix.records[q.id]={lastCorrect:false};
  if(i%5===2)mix.records[q.id]={lastCorrect:true};
});
for(const era of [null,...game.eras])for(const level of [0,1,2,3,4]){
  const pool=game.questions.filter(q=>(!era||q.era===era)&&(!level||q.difficulty===level));
  for(const n of [0,5,10,1000]){
    const round=game.sample(pool,n,mix);
    assert.equal(round.length,Math.min(n,pool.length));
    unique(round.map(q=>q.id),'Repeated question in '+era+'/'+level);
    assert.ok(round.every(q=>pool.includes(q)),'Escaped current filter');
  }
}
const all=game.freshProfile();
let t=start;
for(const q of game.questions)game.record(all,q,true,t++);
assert.equal(game.stats(all).total,825);
sameSet(all.collected,game.people.keys(),'Full campaign unlocks all people');
sameSet(all.titles,game.titles.map(x=>x.id),'Full campaign unlocks all titles');
sameSet(all.stamps,game.stamps.map(x=>x.id),'Full campaign unlocks every crest/stamp');
assert.equal(game.unlock(all).length,0,'Awarding is idempotent');
for(const stamp of game.stamps){
  const earned=game.freshProfile();
  const eligible=game.questions.filter(q=>stamp.era?q.era===stamp.era:q.people.some(id=>stamp.people.includes(id)));
  assert.ok(eligible.length>=stamp.goal,'Unreachable stamp '+stamp.id);
  for(const q of eligible.slice(0,stamp.goal-1))game.record(earned,q,true,t++);
  assert.ok(!earned.stamps.includes(stamp.id),'Premature stamp '+stamp.id);
  game.record(earned,eligible[stamp.goal-1],true,t++);
  assert.ok(earned.stamps.includes(stamp.id),'Missing threshold stamp '+stamp.id);
}
// Probe both sides of each multi-part title rule to catch regressions in any one condition.
const titleTest = id => game.titles.find(title=>title.id===id).test;
const score = (n,per,sources=0,hard=0,compare=0) => ({
  total:n*per, eras:game.eras.map((_,i)=>i<n?per:0), sources,hard,compare
});
const thresholds = [
  ['traveler',score(3,5),[score(2,5),score(3,4)]],
  ['reader',score(3,5,10),[score(2,5,10),score(3,5,9)]],
  ['doctor',score(6,10,20),[score(5,10,20),score(6,9,20),score(6,10,19)]],
  ['master',score(9,15,20,40,10),[score(8,15,20,40,10),score(9,14,20,40,10),score(9,15,19,40,10),score(9,15,20,39,10),score(9,15,20,40,9)]]
];
for (const [id,at,below] of thresholds) {
  assert.ok(titleTest(id)(at),'Unreachable threshold '+id);
  for(const scores of below) assert.ok(!titleTest(id)(scores),'Premature threshold '+id);
}
for (const f of game.figures) {
  for (const mode of ['whoDid','whoAmI']) {
    const q=game.legacyQuestion(f,mode);
    assert.ok(integerIndex(q.answer,q.options.length));
    assert.equal(q.options[q.answer],mode==='whoDid'?f.brief:f.name);
    assert.ok(q.people.includes(f.id));
  }
}
// Finishing a single era alone must not satisfy a title requiring breadth.
const oneEra=game.freshProfile();
for(const q of game.questions.filter(q=>q.era===game.eras[0]))game.record(oneEra,q,true,t++);
assert.ok(oneEra.titles.includes('rookie'));
assert.ok(!oneEra.titles.includes('traveler'));
console.log('OK',game.questions.length+'問',game.figures.length+'人',Object.keys(game.sources).length+'出典',
  game.titles.length+'称号',game.stamps.length+'紋・印',JSON.stringify(countBy(game.questions,'kind')));

// A selected school range also applies to distractors, including single-person filters.
for (const limit of [42,56,74,120,game.allScope]) {
  const eligible = game.figures.filter(f => f.id <= limit);
  const deeds = new Set(eligible.map(f => f.brief));
  const names = new Set(eligible.map(f => f.name));
  for (const f of eligible) {
    const byName = game.legacyQuestion(f, 'whoDid', limit);
    const byDeed = game.legacyQuestion(f, 'whoIs', limit);
    assert.ok(byName.options.every(text => deeds.has(text)));
    assert.ok(byDeed.options.every(text => names.has(text)));
    assert.deepEqual(native(byDeed.optionPeople.map(id=>game.people.get(id).name)), native(byDeed.options));
  }
}
