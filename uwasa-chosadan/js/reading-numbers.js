const digits=['','いち','に','さん','よん','ご','ろく','なな','はち','きゅう'];
const dayNames={1:'ついたち',2:'ふつか',3:'みっか',4:'よっか',5:'いつか',6:'むいか',7:'なのか',8:'ようか',9:'ここのか',10:'とおか',14:'じゅうよっか',20:'はつか',24:'にじゅうよっか'};
const units=[
  [1000000000000,'ちょう',{}],[100000000,'おく',{}],[10000,'まん',{}],
  [1000,'せん',{3:'さんぜん',8:'はっせん'}],
  [100,'ひゃく',{3:'さんびゃく',6:'ろっぴゃく',8:'はっぴゃく'}],[10,'じゅう',{}]
];
const suffixes={
 'ヶ月':'かげつ','か月':'かげつ','日間':'にちかん','年間':'ねんかん','時間':'じかん','分間':'ふんかん','秒間':'びょうかん',
 '週間':'しゅうかん','段階':'だんかい','人中':'にんちゅう','回目':'かいめ','件目':'けんめ',
 '月':'がつ','日':'にち','時':'じ','分':'ふん','秒':'びょう','年':'ねん','人':'にん','個':'こ','件':'けん','回':'かい',
 '枚':'まい','点':'てん','倍':'ばい','組':'くみ','本':'ほん','番':'ばん','問':'もん','校':'こう','階':'かい','通':'つう','行':'ぎょう'
};
const quantityPattern=new RegExp('^([0-9０-９]+(?:[,，][0-9０-９]{3})*)('+Object.keys(suffixes).sort((a,b)=>b.length-a.length).join('|')+')','u');
function cardinal(n){
  if(!n)return 'れい';
  if(n<10)return digits[n];
  const [value,unit,special]=units.find(([value])=>n>=value);
  const leading=Math.floor(n/value),remaining=n%value;
  let prefix=special[leading];
  if(!prefix)prefix=(leading===1&&value<10000?'':cardinal(leading))+unit;
  return prefix+(remaining?cardinal(remaining):'');
}
function countSound(n,unit){
  const last=n%10;
  let prefix=cardinal(n),suffix=suffixes[unit];
  if(unit==='人中')return countSound(n,'人')+'ちゅう';
  if(unit==='回目'||unit==='件目')return countSound(n,unit[0])+'め';
  if(unit==='分間'||unit==='秒間')return countSound(n,unit[0])+'かん';
  if(unit==='日'||unit==='日間'){
    if(n===1&&unit==='日間')return 'いちにちかん';
    if(dayNames[n])return dayNames[n]+(unit==='日間'?'かん':'');
    if(last===7||last===9)prefix=prefix.slice(0,-digits[last].length)+(last===7?'しち':'く');
  }
  if(['月','時','時間'].includes(unit)&&[4,7,9].includes(last)){
    prefix=prefix.slice(0,-digits[last].length)+({4:unit==='月'?'し':'よ',7:'しち',9:'く'}[last]);
  }
  if(['人','年','年間'].includes(unit)&&last===4)prefix=prefix.slice(0,-2)+'よ';
  if(unit==='人'&&(n===1||n===2))return n===1?'ひとり':'ふたり';
  if(unit==='本'&&last===3)suffix='ぼん';
  if(unit==='分'&&[3,4].includes(last))suffix='ぷん';
  const ending=['いち','ろく','はち','じゅう','ひゃく'].find(s=>prefix.endsWith(s));
  const geminated=['個','件','回','校','階','分','本','ヶ月','か月'].includes(unit)||
       (['週間','通','点'].includes(unit)&&ending!=='ろく'&&ending!=='ひゃく');
  if(ending&&geminated){
    prefix=prefix.slice(0,-ending.length)+({'いち':'いっ','ろく':'ろっ','はち':'はっ','じゅう':'じゅっ','ひゃく':'ひゃっ'}[ending]);
    if(unit==='分')suffix='ぷん';
    if(unit==='本')suffix='ぽん';
  }
  return prefix+suffix;
}
export function quantityAt(text){
  const match=quantityPattern.exec(text);
  if(!match)return null;
  const value=Number(match[1].normalize('NFKC').replaceAll(',',''));
  return Number.isSafeInteger(value)?{text:match[0],reading:countSound(value,match[2])}:null;
}
