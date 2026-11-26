import {rows} from '../assets/vendor/note-lexicon.mjs';
import {esc} from './core.js';
import {readingParts} from './reading.js';
import {terms,phrases} from './reading-data.js';
import {quantityAt} from './reading-numbers.js';

const han=/\p{Script=Han}/u;
const trailingKana=/[ぁ-ゖァ-ヺー]+$/u;
const characters=/[\p{Script=Han}0-9０-９]+|[^\p{Script=Han}0-9０-９]+/gu;
const runs=/[\p{Script=Han}ぁ-ゖァ-ヺー0-9０-９]+/gu;
const explicit=/[｜|]([\p{Script=Han}ぁ-ゖァ-ヺー]{1,48})《([ぁ-ゖァ-ヺー]{1,96})》|([\p{Script=Han}]{1,48})《([ぁ-ゖァ-ヺー]{1,96})》/gu;
const hiragana=s=>s.replace(/[ァ-ヶ]/gu,c=>String.fromCodePoint(c.codePointAt(0)-96));
let dictionary;

// The sorted table is materialized only when a learner writes a note. Look up
// attested stems by binary search rather than allocating a 133k-entry Map.
function find(stem,ending){
  dictionary??=rows.split('\n');
  const prefix=stem+'\t';let lo=0,hi=dictionary.length;
  while(lo<hi){const mid=Math.floor((lo+hi)/2);if(dictionary[mid]<prefix)lo=mid+1;else hi=mid}
  for(let i=lo;i<dictionary.length&&dictionary[i].startsWith(prefix);i++){
    const [,reading,endings='']=dictionary[i].split('\t');
    if(endings.split(',').includes(ending))return reading+hiragana(ending);
  }
  return null;
}
function lookup(word){
  const exact=find(word,'');if(exact)return exact;
  const suffix=word.match(trailingKana)?.[0];
  return suffix&&suffix!==word?find(word.slice(0,-suffix.length),suffix):null;
}
function annotate(parts,word,yomi){
  const groups=word.match(characters)||[],isBase=s=>han.test(s)||/^[0-9０-９]+$/u.test(s);
  const pattern=groups.map(s=>isBase(s)?'(.+?)':hiragana(s)).join('');
  const aligned=new RegExp('^'+pattern+'$','u').exec(yomi);
  if(!aligned){parts.push({text:word,reading:yomi});return}
  let n=1;
  for(const s of groups)parts.push(isBase(s)?{text:s,reading:aligned[n++]}:{text:s});
}
function addWords(parts,text){
  if(!text)return;
  if(!han.test(text)){parts.push({text});return}
  let tail=0;
  for(const m of text.matchAll(runs)){
    if(m.index>tail)parts.push({text:text.slice(tail,m.index)});
    const word=m[0];tail=m.index+word.length;
    if(!han.test(word)){parts.push({text:word});continue}
    if(Object.hasOwn(phrases,word)){parts.push(...readingParts(word));continue}
    // Prefer the longest verified compound. Keeping the surrounding kana here
    // preserves inflections even when a browser would segment a verb mid-word.
    for(let pos=0;pos<word.length;){
      let match=null,next=pos;
      const quantity=/[0-9０-９]/u.test(word[pos])?quantityAt(word.slice(pos)):null;
      for(let end=Math.min(word.length,pos+32);end>pos;end--){
        const piece=word.slice(pos,end);if(!han.test(piece))continue;
        const valid=Object.hasOwn(terms,piece)?terms[piece]:lookup(piece);
        if(valid){match=valid;next=end;break}
      }
      if(quantity&&next-pos<=quantity.text.length){match=quantity.reading;next=pos+quantity.text.length}
      if(match){annotate(parts,word.slice(pos,next),match);pos=next}
      else{
        const glyph=String.fromCodePoint(word.codePointAt(pos));
        parts.push(...readingParts(glyph));pos+=glyph.length;
      }
    }
  }
  if(tail<text.length)parts.push({text:text.slice(tail)});
}

/** Preserve the underlying note for editing/export; parse ruby only for display. */
export function noteReadingParts(value){
  const source=String(value??''),parts=[];let pos=0;
  for(const m of source.matchAll(explicit)){
    addWords(parts,source.slice(pos,m.index));
    parts.push({text:m[1]||m[3],reading:hiragana(m[2]||m[4])});
    pos=m.index+m[0].length;
  }
  addWords(parts,source.slice(pos));
  return parts;
}
export function noteHtml(value){
  if(!value)return '';
  return '<span data-plain-reading>'+noteReadingParts(value).map(p=>p.reading
    ?'<ruby>'+esc(p.text)+'<rt>'+esc(p.reading)+'</rt></ruby>':esc(p.text)).join('')+'</span>';
}
