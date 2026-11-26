import test from 'node:test';
import assert from 'node:assert/strict';
import {noteHtml,noteReadingParts} from '../js/note-readings.js';

const yomi=s=>noteReadingParts(s).map(p=>p.reading??p.text).join('');
test('free notes use attested words, compounds, conjugations and units offline',()=>{
  for(const [source,reading] of [
    ['珊瑚と鯱を観察した。','さんごとしゃちをかんさつした。'],
    ['海豚と小鳥が泳いだ。','いるかとことりがおよいだ。'],
    ['4人が聞いた','よにんがきいた'],['6月20日','ろくがつはつか'],
    ['宇宙船と鯨','うちゅうせんとくじら']
  ]){
    assert.equal(noteReadingParts(source).map(p=>p.text).join(''),source);
    assert.equal(yomi(source),reading);
  }
});
test('readers can supply their own pronunciation, including a rare name or an unknown glyph',()=>{
  assert.equal(yomi('玲奈《れな》と｜向日葵《ヒマワリ》'),'れなとひまわり');
  assert.deepEqual(noteReadingParts('𰻞'),[{text:'𰻞'}]);
  assert.deepEqual(noteReadingParts('𰻞《びゃん》'),[{text:'𰻞',reading:'びゃん'}]);
});
test('notes and invalid annotation markup are escaped for the report and print HTML',()=>{
  assert.equal(noteHtml(''),'');
  const markup=noteHtml('<script>x</script>鯨《<img>》');
  assert.ok(!markup.includes('<script')&&!markup.includes('<img'));
  assert.match(markup,/&lt;script&gt;x&lt;\/script&gt;/);
  assert.match(markup,/<ruby>鯨<rt>くじら<\/rt><\/ruby>/);
});
