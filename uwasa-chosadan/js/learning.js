import QRCode from '../assets/vendor/qrcode.mjs';
import {noteHtml} from './note-readings.js';
import { difficulties as levels, impressions as firstNames, verdicts as verdictNames, fileNo as pad, esc as escapeText, scoreCase } from './core.js';
import { addReadings } from './reading.js';

export const skillNames = [
  '発信元の確認', '日時・場所の確認', '写真・動画の分析', '数値・グラフの分析',
  '複数情報の比較', '事実と意見の区別', '根拠に基づく判断', '情報への適切な対応',
];
const scoreLimits = { verdict: 25, evidence: 35, analysis: 25, action: 15 };
const lesson = [
  [5, 'うわさの提示・第一印象', '写真や見出しのどこが気になった？'],
  [10, '個人で情報調査', 'どの情報が一番信頼できる？ その根拠は？'],
  [8, '根拠をもとに班で話し合う', '同じことを言っている人は、それぞれ自分で確かめたのかな？'],
  [7, '最終判断・調査報告', 'どんな情報があれば、もっと確かな判断ができる？'],
  [10, '全体共有・教師による解説', '同じ結論でも、別の証拠で説明できるかな？'],
  [5, '振り返り', '最初と最後で考えが変わったのはなぜ？'],
];
const badgeRules = [
  ['日時チェックマスター', '日時・場所を扱う事件で資料を比べ、根拠を選ぶ。', 'clock', (c, r) => c.skillTags.includes(1) && goodEvidence(r)],
  ['写真分析マスター', '写真を比較し、判断を支える証拠を選ぶ。', 'photo', (c, r) => r.tools.includes('photo') && goodEvidence(r)],
  ['情報源ハンター', '引用元をたどり、証拠をもとに判断する。', 'source', (c, r) => r.tools.includes('source') && goodEvidence(r)],
  ['数字の名探偵', 'グラフを調べ、数字の根拠を選ぶ。', 'chart', (c, r) => r.tools.includes('graph') && goodEvidence(r)],
  ['思い込みブレイカー', '調査のあと、根拠に合わせて最初の考えを更新する。', 'compass', (c, r) => r.first !== r.verdict && c.correctVerdict === r.verdict && goodEvidence(r)],
  ['AI情報分析官', 'AIや専門家の情報を扱う事件で、出どころと根拠を確かめる。', 'chip', (c, r) => [16, 17].includes(c.id) && c.correctVerdict === r.verdict && goodEvidence(r)],
  ['慎重な判断ができる探偵', '情報不足を根拠とともに説明し、安全な対応を選ぶ。', 'shield', (c, r) => c.correctVerdict === 3 && r.verdict === 3 && goodEvidence(r) && r.score.action === 15],
  ['根拠をつなぐ名探偵', '複数の手がかりを結び付け、理由とともに説明する。', 'link', (c, r) => r.score.evidence === 35 && r.evidence.length >= 2 && c.reasoningOptions[r.reason]?.correct],
];

function goodEvidence(record) {
  return record.score.evidence >= 25 && record.seen.length >= 2;
}
const list = items => '<ul>' + items.map(item => '<li>' + escapeText(item) + '</li>').join('') + '</ul>';
const numberLabel = c => 'FILE ' + pad(c.id);
const entries = ({ cases, records }) => cases.filter(c => records[c.id]).map(c => [c, records[c.id]]);
const iconPaths = {
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>',
  photo: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8" cy="10" r="1"/><path d="m4 17 5-5 3 3 3-4 5 6"/>',
  source: '<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="12" cy="18" r="2.5"/><path d="m7 8 4 8m6-8-4 8"/>',
  chart: '<path d="M4 4v16h16M8 17v-4m5 4V9m5 8V5"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m16 8-2.5 5.5L8 16l2.5-5.5Z"/>',
  chip: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 3v3m6-3v3M9 18v3m6-3v3M3 9h3m-3 6h3m12-6h3m-3 6h3"/>',
  shield: '<path d="m12 3 8 3v5c0 4-3 7-8 10-5-3-8-6-8-10V6l8-3Z"/><path d="m8 12 3 3 5-6"/>',
  link: '<path d="m9 14-1 1a3 3 0 0 1-4-4l4-4a3 3 0 0 1 4 0m3 3 1-1a3 3 0 0 1 4 4l-4 4a3 3 0 0 1-4 0m-3-3 6-6"/>',
};
const icon = key => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">' + iconPaths[key] + '</svg>';

export function getBadges(context) {
  const contributions = entries(context);
  return badgeRules.map(([name, description, symbol, test]) => ({
    name, description, symbol, earned: contributions.some(([c, r]) => test(c, r)),
  }));
}

export function getRank(context) {
  const earned = getBadges(context).filter(b => b.earned).length;
  const completed = entries(context).length;
  const ranks = ['見習い調査員', '新人調査員', '一人前の調査員', '情報分析官', '名探偵', '情報マスター'];
  const milestones = [[1, 0], [3, 2], [6, 3], [10, 5], [15, 7]];
  return ranks[milestones.filter(([cases, badges]) => completed >= cases && earned >= badges).length];
}

export function getSkillStats(context) {
  return skillNames.map((name, id) => {
    const results = entries(context).filter(([c]) => c.skillTags.includes(id));
    const fractions = results.map(([, r]) => {
      if (id === 7) return r.score.action / 15;
      if (id === 6) return (r.score.evidence + r.score.verdict) / 60;
      return (r.score.evidence + r.score.analysis) / 60;
    });
    return { id, name, count: results.length, value: results.length
      ? Math.round(100 * fractions.reduce((a, b) => a + b, 0) / results.length) : null };
  });
}

export function getRecommendations(context) {
  const stats = getSkillStats(context);
  const practiced = stats.filter(s => s.count).sort((a, b) => a.value - b.value || a.count - b.count);
  const weaker = practiced.filter(s => s.value < 80);
  const target = [...weaker, ...stats.filter(s => !s.count), ...practiced.filter(s => s.value >= 80)];
  const unplayed = context.cases.filter(c => !context.records[c.id]);
  const candidates = unplayed.length ? unplayed : context.cases;
  const recommendations = [];
  for (const skill of target) {
    const match = candidates.find(c => c.skillTags.includes(skill.id) && !recommendations.some(r => r.c.id === c.id));
    if (match) recommendations.push({ c: match, skill });
    if (recommendations.length === 3) break;
  }
  return recommendations;
}

const csvHeader = ['事件ID','事件名','第一印象','自信段階','最終判定','根拠の資料ID','理由','行動','判断点','根拠点','分析点','対応点','合計点','調べた資料ID','分析済みの道具','解決日時','メモ'];
const safeSpreadsheet = text => /^[\s]*[=+@-]|^[\t\r\n']/.test(text) ? "'" + text : text;
const undoSpreadsheet = text => text.startsWith("'") && safeSpreadsheet(text.slice(1)) === text ? text.slice(1) : text;
function csvCell(value) { return '"' + safeSpreadsheet(String(value ?? '')).replaceAll('"', '""') + '"'; }

export function serializeCsv(context) {
  const rows = entries(context).map(([c,r]) => [
    c.id, c.title, firstNames[r.first], r.confidence + 1, verdictNames[r.verdict], r.evidence.join('|'),
    c.reasoningOptions[r.reason]?.text, c.actionOptions[r.action]?.text,
    r.score.verdict, r.score.evidence, r.score.analysis, r.score.action, r.score.total,
    r.seen.join('|'), r.tools.join('|'), r.finishedAt, r.note || '',
  ]);
  return '\uFEFF' + [csvHeader, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

// Parse quoted fields including commas, quotes and newlines in a learner's note.
function csvRows(input) {
  const rows = [];
  let row = [], field = '', quoted = false, closed = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quoted) {
      if (ch !== '"') field += ch;
      else if (input[i+1] === '"') { field += '"'; i++; }
      else { quoted = false; closed = true; }
    } else if (ch === ',' || ch === '\n' || ch === '\r') {
      row.push(undoSpreadsheet(field)); field = ''; closed = false;
      if (ch !== ',') {
        if (ch === '\r' && input[i+1] === '\n') i++;
        rows.push(row); row = [];
      }
    } else if (ch === '"' && !field && !closed) quoted = true;
    else if (closed || ch === '"') throw Error('CSVの引用符が正しくありません。');
    else field += ch;
  }
  if (quoted) throw Error('CSVの引用符が閉じていません。');
  if (field || closed || row.length) { row.push(undoSpreadsheet(field)); rows.push(row); }
  return rows;
}

function recordObject(value) { return value !== null && typeof value === 'object' && !Array.isArray(value); }
function validIndex(n, max) { return Number.isInteger(n) && n >= 0 && n <= max; }
function validIds(arr, allowed) {
  return Array.isArray(arr) && arr.length <= allowed.length && new Set(arr).size === arr.length && arr.every(v => allowed.includes(v));
}
function validateRecord(c, r) {
  const ids = c.investigationSources.map(s => s.id);
  if (!recordObject(r) || r.caseId !== c.id || !validIndex(r.first, 3) || !validIndex(r.confidence, 2)
    || !validIndex(r.verdict, 3) || !validIndex(r.reason, c.reasoningOptions.length - 1)
    || !validIndex(r.action, c.actionOptions.length - 1) || !validIds(r.evidence, ids)
    || !validIds(r.seen, ids) || !r.evidence.every(id => r.seen.includes(id))
    || !validIds(r.tools, c.investigationTools) || !recordObject(r.score)
    || !Object.entries(scoreLimits).every(([key, max]) => validIndex(r.score[key], max))
    || r.score.total !== Object.keys(scoreLimits).reduce((sum,key) => sum + r.score[key], 0)
    || typeof r.finishedAt !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?(?:Z|[+-]\d\d:\d\d)$/.test(r.finishedAt)
    || !Number.isFinite(Date.parse(r.finishedAt)) || (r.note != null && (typeof r.note !== 'string' || r.note.length > 5000))) {
    throw Error('事件 ' + pad(c.id) + ' の回答または得点の形式を確認してください。');
  }
  const rescored = scoreCase(c, {...r,tools:Object.fromEntries(r.tools.map(key=>[key,{completed:true}]))});
  if (Object.keys(rescored).some(key => rescored[key] !== r.score[key])) {
    throw Error('事件 ' + pad(c.id) + ' の回答と得点が一致しません。');
  }
  return { caseId:c.id, first:r.first, confidence:r.confidence, verdict:r.verdict, evidence:[...r.evidence],
    reason:r.reason, action:r.action, score:Object.fromEntries([...Object.keys(scoreLimits),'total'].map(k => [k,r.score[k]])),
    tools:[...r.tools], seen:[...r.seen], finishedAt:r.finishedAt, ...(r.note ? {note:r.note} : {}) };
}

export function serializeJson(context) {
  return JSON.stringify({app:'uwasa-chosadan',version:1,records:context.records}, null, 2);
}

export function readBackup(text, format, cases) {
  const byId = new Map(cases.map(c => [String(c.id), c]));
  let rawRecords;
  const clean = text.replace(/^\uFEFF/, '');
  if (format === 'csv') {
    const [head, ...rows] = csvRows(clean);
    if (JSON.stringify(head) !== JSON.stringify(csvHeader)) throw Error('このアプリから出力したCSVを選んでください。');
    rawRecords = Object.create(null);
    const ids = value => value ? value.split('|') : [];
    const numeric = value => /^(?:0|[1-9]\d*)$/.test(value) ? Number(value) : NaN;
    for (const row of rows) {
      const [id,,first,confidence,verdict,evidence,reason,action,v,e,a,h,total,seen,tools,finishedAt,note] = row;
      const c = byId.get(id);
      if (!c || row.length !== csvHeader.length || Object.hasOwn(rawRecords,id)) throw Error('CSVの事件IDや列数を確認してください。');
      rawRecords[id] = {caseId:c.id, first:firstNames.indexOf(first),confidence:numeric(confidence)-1,verdict:verdictNames.indexOf(verdict),
        reason:c.reasoningOptions.findIndex(o=>o.text === reason),action:c.actionOptions.findIndex(o=>o.text === action),evidence:ids(evidence),
        score:{verdict:numeric(v),evidence:numeric(e),analysis:numeric(a),action:numeric(h),total:numeric(total)}, seen:ids(seen),tools:ids(tools),finishedAt,note};
    }
  } else {
    let root;
    try { root = JSON.parse(clean); } catch { throw Error('JSONを読み取れませんでした。'); }
    if (!recordObject(root) || root.app !== 'uwasa-chosadan' || root.version !== 1) throw Error('対応する形式の学習記録を選んでください。');
    rawRecords = root.records;
  }
  if (!recordObject(rawRecords) || Object.keys(rawRecords).length > cases.length) throw Error('事件数または学習記録の形式を確認してください。');
  const result = {};
  for (const [id, record] of Object.entries(rawRecords)) {
    const c = byId.get(id);
    if (!c) throw Error('このアプリにない事件IDが含まれています。');
    result[id] = validateRecord(c, record);
  }
  return result;
}

const button = (act, label, extra = '') => '<button type="button" data-act="' + act + '" class="lr-btn ' + extra + '">' + escapeText(label) + '</button>';
const caseButton = (c, label) => '<button type="button" data-open-case="' + c.id + '" class="lr-btn">' + escapeText(label) + '</button>';
const options = (names, all) => '<option value="">' + all + '</option>' + names.map((name,i) => '<option value="' + i + '">' + escapeText(name) + '</option>').join('');
const dated = utc => new Intl.DateTimeFormat('ja-JP',{year:'numeric',month:'short',day:'numeric'}).format(new Date(utc));
const sampleLabels = ['これから調査', '1件の記録', '2件の記録'];
const dataControls = () => '<section class="lr-card lr-data"><h2>記録の持ち運び</h2><p>この端末の解決済みレポートを保存・復元できます。</p><div class="lr-actions">' +
  button('export-csv','CSVを保存') + button('export-json','JSONを保存') + button('import','記録を読み込む') +
  button('reset','解決記録をリセット','lr-quiet') + '</div><input type="file" accept=".json,.csv,application/json,text/csv" hidden data-file>' +
  '<p class="lr-status" role="status" aria-live="polite" tabindex="-1"></p><div data-confirm></div></section>';

function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content],{type}));
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

function bindData(container, context, rerender) {
  const box = container.querySelector('.lr-data');
  const status = box.querySelector('.lr-status');
  const confirmBox = box.querySelector('[data-confirm]');
  const fileInput = box.querySelector('[data-file]');
  const label = new Date().toISOString().slice(0,10);
  box.querySelector('[data-act=export-csv]').onclick = () => download('うわさ調査団-' + label + '.csv',serializeCsv(context),'text/csv;charset=utf-8');
  box.querySelector('[data-act=export-json]').onclick = () => download('うわさ調査団-' + label + '.json',serializeJson(context),'application/json;charset=utf-8');
  box.querySelector('[data-act=import]').onclick = () => fileInput.click();
  const confirm = (message, actionLabel, next, trigger) => {
    status.textContent = '';
    confirmBox.innerHTML = '<div class="lr-confirm" role="group" aria-label="記録の変更を確認"><p>' + escapeText(message) +
      '</p><div class="lr-actions">' + button('cancel-data','取り消す') + button('apply-data',actionLabel,'lr-primary') + '</div></div>';
    addReadings(confirmBox);
    const cancel = confirmBox.querySelector('[data-act=cancel-data]');
    cancel.onclick = () => { confirmBox.replaceChildren(); trigger.focus(); };
    cancel.focus();
    confirmBox.querySelector('[data-act=apply-data]').onclick = () => {
      context.replaceRecords(next);
      context.records = next;
      rerender();
      const notice = container.querySelector('.lr-status');
      if (notice) { notice.textContent = '解決記録を更新しました。'; addReadings(notice); notice.focus({preventScroll:true}); notice.scrollIntoView({block:'nearest'}); }
    };
  };
  const reset = box.querySelector('[data-act=reset]');
  reset.disabled = !Object.keys(context.records).length;
  reset.onclick = () => confirm('この端末の解決記録をすべて削除します。残しておきたいときは先にJSONを保存してください。','解決記録を削除する',{},reset);
  fileInput.onchange = async () => {
    confirmBox.replaceChildren();
    const file = fileInput.files[0]; fileInput.value = '';
    if (!file) return;
    try {
      if (!/\.(csv|json)$/i.test(file.name) || file.size > 1024 * 1024) throw Error('1 MB以下のCSVまたはJSONファイルを選んでください。');
      const restored = readBackup(await file.text(), /\.csv$/i.test(file.name) ? 'csv' : 'json',context.cases);
      const n = Object.keys(restored).length;
      confirm('この端末の解決記録を、読み込んだファイルの' + n + '件で置き換えます。','この記録で置き換える',restored,box.querySelector('[data-act=import]'));
    } catch (error) { status.textContent = error.message; }
  };
}

function printReport(c, record) {
  document.querySelector('#lr-print-sheet')?.remove();
  const sheet = document.createElement('article');
  sheet.id = 'lr-print-sheet'; sheet.lang = 'ja';
  const section = (title, content) => '<section><h2>' + title + '</h2>' + content + '</section>';
  const line = '<div class="lr-write-line"></div>';
  const text = value => '<p>' + escapeText(value) + '</p>';
  const post = c.initialPost;
  const data = record
    ? section('調査前の第一印象', text(firstNames[record.first] + '（自信 ' + (record.confidence + 1) + ' / 3）')) +
      section('調査後の判断と理由', text(verdictNames[record.verdict]) + text(c.reasoningOptions[record.reason]?.text)) +
      section('判断の根拠に選んだ資料',list(c.investigationSources.filter(s => record.evidence.includes(s.id)).map(s => s.id + ' ' + s.title + ' ／ ' + s.source + ' ／ ' + s.date))) +
      section('わたしの行動',text(c.actionOptions[record.action]?.text)) +
      section('調査の振り返り',text(c.explanation.next) + (record.note ? '<p>'+noteHtml(record.note)+'</p>' : '') + text(c.teacherNotes.reflection) + line) +
      '<footer>記録日 ' + escapeText(dated(record.finishedAt)) + '　｜　判断 ' + record.score.verdict + '/25　根拠 ' + record.score.evidence +
      '/35　分析 ' + record.score.analysis + '/25　対応 ' + record.score.action + '/15</footer>'
    : section('調査前はどう思った？',text('□ 本当　 □ 本当ではない　 □ 一部は本当　 □ まだ分からない　　自信　1・2・3')) +
      section('見つけた資料を比べよう',text('資料名・発信元・日時と、その資料から確かめられたことを書こう。') + line + line + line) +
      section('最後にどう判断した？',text('□ 裏付けあり　 □ 誤り　 □ 一部は正しいが誤解を招く　 □ 情報不足') + line) +
      section('判断の根拠と、自分ならとる行動',line + line) +
      section('振り返り',text(c.teacherNotes.reflection) + line);
  sheet.innerHTML = '<header><p>うわさ調査団　／　架空の情報・学習用</p><h1>' + (record ? '事件解決レポート' : '調査レポート') +
    '</h1></header><p class="lr-print-case">' + numberLabel(c) + '　' + escapeText(c.title) + '</p>' +
    section('調査する投稿', text(post.text) + text(post.author + '　' + post.date)) + data;
  document.body.append(sheet);
  addReadings(sheet);
  document.body.classList.add('lr-printing');
  const cleanup = () => { sheet.remove(); document.body.classList.remove('lr-printing'); };
  window.addEventListener('afterprint', cleanup, {once:true});
  try { window.print(); } catch { cleanup(); }
}

function historyPanel(context) {
  const records = entries(context).sort((a,b) => Date.parse(b[1].finishedAt) - Date.parse(a[1].finishedAt));
  return '<section class="lr-card"><h2>解決した事件</h2>' + (records.length ? '<div class="lr-history">' + records.map(([c,r]) =>
    '<details><summary><span class="lr-file">' + numberLabel(c) + '</span><strong>' + escapeText(c.title) + '</strong><span>' + r.score.total + '点</span></summary>' +
    '<div><p>' + escapeText(dated(r.finishedAt)) + '</p><dl><dt>第一印象</dt><dd>' + firstNames[r.first] + '</dd><dt>調査後</dt><dd>' + verdictNames[r.verdict] +
    '</dd><dt>理由</dt><dd>' + escapeText(c.reasoningOptions[r.reason]?.text) + (r.note ? '</dd><dt>自分の言葉</dt><dd>'+noteHtml(r.note) : '') + '</dd><dt>選んだ根拠</dt><dd>' + escapeText(c.investigationSources.filter(s=>r.evidence.includes(s.id)).map(s=>s.title).join('、') || '選択なし') +
    '</dd><dt>自分の行動</dt><dd>' + escapeText(c.actionOptions[r.action]?.text) + '</dd></dl><div class="lr-actions"><button class="lr-btn" data-print-record="' + c.id +
    '">レポートを印刷</button>' + caseButton(c,'事件を開く') + '</div></div></details>').join('') + '</div>' : '<p>調査を終えると、選んだ根拠と判断をここで振り返れます。</p>') + '</section>';
}

function bindCaseLinks(container, context) {
  container.querySelectorAll('[data-open-case]').forEach(btn => btn.onclick = () => context.openCase(Number(btn.dataset.openCase)));
  container.querySelectorAll('[data-print-record]').forEach(btn => btn.onclick = () => {
    const id = Number(btn.dataset.printRecord);
    printReport(context.cases.find(c=>c.id === id),context.records[id]);
  });
}

export function renderLearning(container, context) {
  const badges = getBadges(context);
  const count = entries(context).length;
  const earned = badges.filter(b=>b.earned).length;
  const stats = getSkillStats(context);
  container.innerHTML = '<div class="lr-screen"><header class="lr-page-head"><h1>学習記録</h1><p>この端末で集めた根拠と、身に付けた調査の力を振り返ろう。</p></header>' +
    '<section class="lr-rank lr-card"><div class="lr-rank-symbol">' + icon('compass') + '</div><div><span>調査員ランク</span><h2>' + getRank(context) +
    '</h2></div><dl><div><dt>解決した事件</dt><dd>' + count + '<small> / ' + context.cases.length + '</small></dd></div><div><dt>獲得バッジ</dt><dd>' + earned + '<small> / 8</small></dd></div></dl></section>' +
    '<div class="lr-learning-grid"><section class="lr-card"><h2>調査スキル</h2><p>関連する事件の回答から計算した目安です。記録が増えると傾向が見えてきます。</p><div class="lr-skills">' +
    stats.map(s=>'<div class="lr-skill"><div><strong>' + s.name + '</strong><span>' + (s.count ? (sampleLabels[s.count] || s.count + '件の記録') + '・' + s.value + '%' : '未調査') +
      '</span></div><div class="lr-meter' + (s.count ? '' : ' lr-empty') + '" aria-hidden="true"><i style="width:' + (s.value ?? 0) + '%"></i></div></div>').join('') + '</div></section>' +
    '<section class="lr-card"><h2>次のおすすめ事件</h2><div class="lr-recs">' + getRecommendations(context).map(({c,skill}) =>
      '<button class="lr-rec" data-open-case="' + c.id + '"><span class="lr-file">' + numberLabel(c) + '　' + levels[c.difficulty] + '</span><strong>' +
      escapeText(c.title) + '</strong><span>' + skill.name + 'を' + (skill.count ? 'もう一度練習' : '体験') + '</span></button>').join('') + '</div></section></div>' +
    '<section class="lr-card"><h2>調査バッジ</h2><div class="lr-badges">' + badges.map(b=>'<div class="lr-badge' + (b.earned ? ' earned' : '') + '"><span class="lr-badge-icon">' +
      icon(b.symbol) + '</span><div><small>' + (b.earned ? '獲得済み' : '未獲得') + '</small><h3>' + b.name + '</h3><p>' + b.description + '</p></div></div>').join('') + '</div></section>' +
    historyPanel(context) + dataControls() + '</div>';
  bindCaseLinks(container,context);
  bindData(container,context,()=>renderLearning(container,context));
  addReadings(container);
}

export function assignmentUrl(baseUrl, id) {
  const url = new URL(baseUrl || window.location.href, window.location.href);
  url.search = ''; url.hash = ''; url.searchParams.set('case', String(id));
  return url.href;
}

export function createQrSvg(url) {
  const qr = new QRCode(0, 0); // Automatic version, medium error correction.
  qr.addData(url); qr.make();
  const n = qr.getModuleCount(), full = n + 8;
  let modules = '';
  for (let y=0; y<n; y++) {
    for (let x=0; x<n; x++) if (qr.isDark(y,x)) modules += 'M' + (x+4) + ' ' + (y+4) + 'h1v1h-1z';
  }
  return '<svg role="img" aria-label="この事件を開くQRコード" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + full + ' ' + full +
    '" shape-rendering="crispEdges"><rect width="' + full + '" height="' + full + '" fill="#fff"/><path d="' + modules + '" fill="#102029"/></svg>';
}

function present(container, c, url, mode = 'lesson') {
  const dlg = document.createElement('dialog');
  dlg.className = 'lr-projector'; dlg.setAttribute('aria-label',mode === 'qr' ? '事件指定QRコード' : '授業用提示モード');
  const post = c.initialPost;
  const trigger = document.activeElement;
  let slide = 0;
  const close = () => dlg.close();
  dlg.addEventListener('close', () => { dlg.remove(); trigger?.focus(); }, {once:true});
  function draw() {
    let contents;
    if (mode === 'qr') {
      let qr;
      try { qr = createQrSvg(url); } catch { qr = '<p>このURLはQRコードに入りません。下のURLを利用してください。</p>'; }
      contents = '<div class="lr-projection-qr">' + qr + '</div><p class="lr-projection-url">' + escapeText(url) + '</p>';
    } else if (slide === 0) {
      contents = '<h3>この投稿、どう思う？</h3><blockquote>' + escapeText(post.text) + '</blockquote><p>' + escapeText(post.author + '　' + post.date) +
        '</p><p>最初の考えと、自信の程度を記録しよう。</p>';
    } else if (slide === 1) {
      contents = '<h3>根拠を持ち寄ろう</h3><blockquote>' + escapeText(c.teacherNotes.question) + '</blockquote><p>選んだ資料の発信元と日時を紹介しよう。</p>';
    } else {
      contents = '<h3>調査結果</h3><strong class="lr-answer">' + verdictNames[c.correctVerdict] + '</strong><p>' + escapeText(c.explanation.truth) +
        '</p><p>' + escapeText(c.teacherNotes.reflection) + '</p>';
    }
    dlg.innerHTML = '<div class="lr-projection-top"><span>うわさ調査団 ／ 架空の情報・学習用</span>' +
      button('exit','閉じる') + '</div><div class="lr-slide"><span class="lr-file">' + numberLabel(c) + '</span><h2>' + escapeText(c.title) +
      '</h2><div class="lr-slide-body" aria-live="polite">' + contents + '</div></div>' + (mode === 'lesson'
        ? '<nav class="lr-actions" aria-label="提示スライド">' + button('prev','前の画面') + '<span>' + (slide+1) + ' / 3</span>' +
          button('next',slide === 1 ? '解説を表示' : '次の画面','lr-primary') + '</nav>' : '');
    addReadings(dlg);
    dlg.querySelector('[data-act=exit]').onclick = close;
    if (mode === 'lesson') {
      const prev = dlg.querySelector('[data-act=prev]'), next = dlg.querySelector('[data-act=next]');
      prev.disabled = slide === 0; next.disabled = slide === 2;
      prev.onclick = () => { slide--; draw(); dlg.querySelector(slide === 0 ? '[data-act=next]' : '[data-act=prev]').focus(); };
      next.onclick = () => { slide++; draw(); dlg.querySelector(slide === 2 ? '[data-act=prev]' : '[data-act=next]').focus(); };
    }
  }
  draw(); container.append(dlg); dlg.showModal();
}

function guideContent(c) {
  return '<details class="lr-disclosure"><summary>教師用の解説・根拠を見る</summary><div><h4>最終判定</h4><strong class="lr-answer">' +
    verdictNames[c.correctVerdict] + '</strong><p>' + escapeText(c.explanation.truth) + '</p><h4>妥当な根拠の組み合わせ</h4><ol>' +
    c.validEvidenceCombinations.map(combo => '<li>' + escapeText(combo.map(id => c.investigationSources.find(s=>s.id === id)?.title || id).join(' ＋ ')) + '</li>').join('') + '</ol>' +
    '<h4>うわさが広まった背景</h4><p>' + escapeText(c.explanation.spread) + '</p><h4>つまずきやすい点</h4>' + list(c.misconceptions) +
    '<h4>次の調査に生かすこと</h4><p>' + escapeText(c.explanation.next) + '</p></div></details>';
}

const teacherState = {difficulty:'',skill:'',caseId:1};
export function renderTeacher(container, context) {
  container.innerHTML = '<div class="lr-screen"><header class="lr-page-head"><h1>教師用モード</h1><p>授業で扱う事件を選び、発問・配付・振り返りを準備できます。</p></header>' +
    '<section class="lr-card lr-planner"><h2>授業で扱う事件</h2><div class="lr-filters"><label>難易度<select data-filter="difficulty">' +
    options(levels,'すべての難易度') + '</select></label><label>学習目標<select data-filter="skill">' + options(skillNames,'すべての学習目標') +
    '</select></label></div><div class="lr-case-count" role="status"></div><div class="lr-planner-grid"><nav class="lr-case-list" aria-label="授業用の事件一覧"></nav>' +
    '<article class="lr-teacher-file" aria-label="選択中の事件"></article></div></section>' +
    '<section class="lr-card"><h2>45分間の授業モデル</h2><ol class="lr-lesson">' + lesson.map(([min,title,question])=>
      '<li><span>' + min + '<small>分</small></span><div><h3>' + title + '</h3><p>' + question + '</p></div></li>').join('') +
    '</ol></section>' + historyPanel(context) + dataControls() + '</div>';
  const catalog = container.querySelector('.lr-case-list');
  const detail = container.querySelector('.lr-teacher-file');
  function selectCase(c) {
    teacherState.caseId = c.id;
    catalog.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.caseId) === c.id)));
    const url = assignmentUrl(context.baseUrl, c.id);
    detail.innerHTML = '<div class="lr-case-meta"><span class="lr-file">' + numberLabel(c) + '</span><span>' + levels[c.difficulty] + '</span><span>約' +
      c.estimatedMinutes + '分</span></div><h3>' + escapeText(c.title) + '</h3>' + list(c.learningObjectives) +
      '<div class="lr-teacher-prompts"><h4>授業での発問</h4><p>' + escapeText(c.teacherNotes.question) + '</p><h4>振り返り課題</h4><p>' +
      escapeText(c.teacherNotes.reflection) + '</p></div><div class="lr-actions">' + button('project','プロジェクター提示','lr-primary') + button('worksheet','A4調査レポートを印刷') +
      caseButton(c,'児童画面で開く') + '</div><details class="lr-disclosure" data-share><summary>事件指定URL・QRコード</summary><div><label class="lr-url">児童用URL<input readonly value="' +
      escapeText(url) + '"></label><div class="lr-actions">' + button('copy-url','URLをコピー') + button('show-qr','QRコードを表示') +
      '</div><p data-copy-status role="status"></p></div></details>' + guideContent(c);
    detail.querySelector('[data-act=project]').onclick=()=>present(container,c,url);
    detail.querySelector('[data-act=worksheet]').onclick=()=>printReport(c,null);
    detail.querySelector('[data-act=show-qr]').onclick=()=>present(container,c,url,'qr');
    detail.querySelector('[data-act=copy-url]').onclick=async()=>{
      const status = detail.querySelector('[data-copy-status]');
      try { await navigator.clipboard.writeText(url); status.textContent = 'URLをコピーしました。'; }
      catch { const field = detail.querySelector('.lr-url input'); field.focus(); field.select(); status.textContent = '選択したURLをコピーしてください。'; }
    };
    bindCaseLinks(detail,context);
    addReadings(detail);
  }
  function filter() {
    const { difficulty,skill,caseId } = teacherState;
    const matches = context.cases.filter(c => (difficulty === '' || c.difficulty === Number(difficulty)) && (skill === '' || c.skillTags.includes(Number(skill))));
    container.querySelector('.lr-case-count').textContent = matches.length + '件の事件';
    catalog.innerHTML = matches.map(c=>'<button type="button" data-case-id="' + c.id + '"><span class="lr-file">' + numberLabel(c) + '</span><strong>' +
      escapeText(c.title) + '</strong><small>' + levels[c.difficulty] + '　約' + c.estimatedMinutes + '分</small></button>').join('');
    catalog.querySelectorAll('button').forEach(b=>b.onclick=()=>selectCase(matches.find(c=>c.id === Number(b.dataset.caseId))));
    addReadings(catalog);
    if (matches.length) selectCase(matches.find(c => c.id === caseId) || matches[0]);
    else detail.innerHTML = '<p>条件に合う事件がありません。難易度または学習目標を変更してください。</p>';
  }
  container.querySelectorAll('[data-filter]').forEach(select => {
    select.value = teacherState[select.dataset.filter];
    select.onchange = () => { teacherState[select.dataset.filter] = select.value; filter(); };
  });
  filter(); bindCaseLinks(container, context); bindData(container,context,()=>renderTeacher(container,context));
  addReadings(container);
}
