/* 称号を増やすときは、未使用の id、表示名、説明、獲得条件を1行追加する。
   total は初正解した問題数。eraCount と perEra は指定数の時代での各正解数。
   sources は史料読解・比較、hard は博士級、compare は博士級の史料比較の正解数。
   複数の条件はすべて必要。過去の記録も自動判定し、一度得た称号は保持する。 */
globalThis.REKISHI_TITLES = [
  { id:'rookie', name:'歴史見習い', hint:'初めて1問に正解', goal:{total:1} },
  { id:'traveler', name:'時代の探究者', hint:'3時代で各5問正解', goal:{eraCount:3, perEra:5} },
  { id:'reader', name:'史料研究家', hint:'時代の探究者＋史料問題10問', goal:{eraCount:3, perEra:5, sources:10} },
  { id:'doctor', name:'歴史博士', hint:'6時代で各10問＋史料問題20問', goal:{eraCount:6, perEra:10, sources:20} },
  { id:'master', name:'大歴史博士', hint:'歴史博士＋9時代で各15問、博士級40問（うち史料比較10問）', goal:{eraCount:9, perEra:15, sources:20, hard:40, compare:10} }
];
