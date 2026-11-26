import {terms, phrases} from './reading-data.js';
import {quantityAt} from './reading-numbers.js';

// The generator and browser use the same run boundaries. A full source phrase can
// disambiguate words such as 一日 before falling back to the longest known term.
const han=/[\p{Script=Han}々〆]/u;
const run=/(?:[0-9０-９]+(?:[,，][0-9０-９]{3})+|[0-9０-９ぁ-ゖァ-ヺー\p{Script=Han}々〆])+/gu;
const baseGroups=/[0-9０-９\p{Script=Han}々〆]+|[^0-9０-９\p{Script=Han}々〆]+/gu;
const byFirst = new Map();
for(const word of Object.keys(terms).sort((a,b)=>b.length-a.length)){
  const first=word.charAt(0);
  if(!byFirst.has(first))byFirst.set(first,[]);
  byFirst.get(first).push(word);
}
const hiragana=text=>text.replace(/[ァ-ヶ]/gu,c=>String.fromCodePoint(c.codePointAt(0)-96));

function append(parts,text,reading) {
  if(!text)return;
  const last=parts.at(-1);
  if(!reading && last && !last.reading)last.text+=text;
  else parts.push(reading?{text,reading}:{text});
}

function splitWord(parts,word,yomi) {
  if(/[,，]/u.test(word)){append(parts,word,yomi);return}
  const groups=word.match(baseGroups)||[];
  const covered=g=>han.test(g)||/^[0-9０-９]+$/u.test(g);
  const pattern=groups.map(g=>covered(g)?'(.+?)':hiragana(g)).join('');
  const match=new RegExp('^'+pattern+'$','u').exec(yomi);
  if(!match){append(parts,word,yomi);return}
  let readingIndex=1;
  for(const group of groups)append(parts,group,covered(group)?match[readingIndex++]:undefined);
}

/** Ordered, lossless pieces of a label, with hiragana on the pieces that need ruby. */
export function readingParts(text) {
  const source=String(text??''),parts=[];let position=0;
  for(const match of source.matchAll(run)){
    append(parts,source.slice(position,match.index));const segment=match[0];position=match.index+segment.length;
    if(!han.test(segment)){append(parts,segment);continue}
    // A parenthesized graph unit, as in 回答者の内訳（人）, names the counter.
    if(segment==='人'&&/[（(]/u.test(source[match.index-1]||'')&&/[）)]/u.test(source[position]||'')){append(parts,segment,'にん');continue}
    if(Object.hasOwn(phrases,segment)){
      for(const [word,yomi] of phrases[segment])append(parts,word,yomi);
      continue;
    }
    for(let i=0;i<segment.length;){
      const word=byFirst.get(segment[i])?.find(w=>segment.startsWith(w,i));
      if(/[0-9０-９]/u.test(segment[i])){
        const quantity=quantityAt(segment.slice(i));
        if(quantity&&quantity.text.length>=(word?.length||0)){
          append(parts,quantity.text,quantity.reading);i+=quantity.text.length;continue;
        }
      }
      if(word){splitWord(parts,word,terms[word]);i+=word.length}
      else {const c=String.fromCodePoint(segment.codePointAt(i));append(parts,c);i+=c.length}
    }
  }
  append(parts,source.slice(position));return parts;
}

/** Plain-text equivalent for native options, image descriptions or editable controls. */
export function readingText(text){
  return readingParts(text).map(p=>p.reading?p.text+'（'+p.reading+'）':p.text).join('');
}

/** Annotate only ordinary HTML text nodes. Repeated calls leave existing rubies intact. */
export function addReadings(root){
  if(!root || !document.body.classList.contains('reading'))return;
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);const targets=[];
  while(walker.nextNode()){
    const node=walker.currentNode;
    if(han.test(node.data)&&node.parentElement&&!node.parentElement.closest('ruby,textarea,select,input,svg,script,style,[contenteditable],[data-plain-reading]'))targets.push(node);
  }
  for(const node of targets){
    const parts=readingParts(node.data);
    if(!parts.some(p=>p.reading))continue;
    const frag=document.createDocumentFragment();
    for(const part of parts){
      if(!part.reading){frag.append(part.text);continue}
      const ruby=document.createElement('ruby'),rt=document.createElement('rt');
      ruby.append(part.text);rt.textContent=part.reading;ruby.append(rt);frag.append(ruby);
    }
    // A text node inside a flex or grid is one item. Keep the same grouping after annotation.
    const label=document.createElement('span');
    label.className='read-text';
    label.append(frag);
    node.replaceWith(label);
  }
}
