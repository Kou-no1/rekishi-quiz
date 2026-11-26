import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import test from 'node:test';
import {readingParts,readingText} from '../js/reading.js';

const han=/[\p{Script=Han}々〆]/u;
const expected=(source,yomi)=>assert.equal(readingParts(source).map(p=>p.reading??p.text).join(''),yomi,source);
function inspect(value){
 if(typeof value==='string'){
   const pieces=readingParts(value);
   assert.equal(pieces.map(p=>p.text).join(''),value);
   for(const p of pieces){
     if(han.test(p.text))assert.match(p.reading??'',/^[ぁ-ゖー]+$/u,'Missing reading in '+value+' at '+p.text);
   }
 }else if(value&&typeof value==='object')for(const v of Object.values(value))inspect(v);
}
test('すべての事件・調査資料の漢字に読みがあり、本文を維持する',()=>{
 for(const file of ['cases.json','tools.json'])inspect(JSON.parse(readFileSync(new URL('../data/'+file,import.meta.url),'utf8')));
});
test('UIと同梱図の文言の漢字をカバーする',()=>{
 const root=new URL('../',import.meta.url),js=readdirSync(new URL('js/',root));
 const files=['index.html','manifest.webmanifest',...js.filter(n=>!['reading-data.js','reading.js'].includes(n)).map(n=>'js/'+n),...readdirSync(new URL('assets/tools/',root)).filter(n=>/\.(svg|vtt)$/.test(n)).map(n=>'assets/tools/'+n)];
 for(const file of files)inspect(readFileSync(new URL(file,root),'utf8'));
});
test('日付、人数、単位、固有名、送り仮名を読み分ける',()=>{
 for(const [s,y] of [
   ['1日1時間','いちにちいちじかん'],['7月1日','しちがつついたち'],['6月20日','ろくがつはつか'],['14時01分','じゅうよじいっぷん'],
   ['一人前','いちにんまえ'],['二人','ふたり'],['ミライ町','ミライまち'],['全配膳口','ぜんはいぜんぐち'],['右端','みぎはし'],
   ['木の小屋','きのこや']
 ])expected(s,y);
 assert.equal(readingText('調べる'),'調（しら）べる');
});
test('学級画面の動的な助数詞と数値の桁を保持する',()=>{
 for(const [source,yomi] of [
   ['5分','ごふん'],['8分','はっぷん'],['7分','ななふん'],['45分間','よんじゅうごふんかん'],
   ['4人','よにん'],['13件','じゅうさんけん'],['24件','にじゅうよんけん'],['20問','にじゅうもん'],
   ['20人中','にじゅうにんちゅう'],['100人中98人','ひゃくにんちゅうきゅうじゅうはちにん'],
   ['24人中24人','にじゅうよにんちゅうにじゅうよにん'],['（人）','（にん）'],
   ['1,284件','せんにひゃくはちじゅうよんけん'],['３月９日','さんがつここのか'],
   ['2026年11月26日','にせんにじゅうろくねんじゅういちがつにじゅうろくにち'],
 ])expected(source,yomi);
});
test('全事件の校閲で見つかった読みを維持する',()=>{
 for(const [source,yomi] of [
   ['塔の夜便り','とうのよるだより'],['一件','いっけん'],['十件','じゅっけん'],['十個','じゅっこ'],
   ['ほし色ペン','ほしいろペン'],['割る','わる'],['全町の表','ぜんちょうのひょう'],
   ['数そのもの','かずそのもの'],['月別集計','つきべつしゅうけい'],['他の月','ほかのつき'],
   ['1日のゲーム時間','いちにちのゲームじかん'],['何を後に','なにをあとに'],
   ['一回の体験','いっかいのたいけん'],['二組の平均','ふたくみのへいきん'],['時計好き','とけいずき'],
   ['一灯','いっとう'],['後から','あとから'],['三行','さんぎょう'],['の間に','のあいだに'],
   ['宝物の箱','たからもののはこ'],['教え方','おしえかた']
 ])expected(source,yomi);
});
