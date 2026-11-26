export const difficulties = ['やさしい', 'ふつう', 'むずかしい', 'エキスパート']
export const impressions = ['本当だと思う', '本当ではないと思う', '一部は本当だと思う', 'まだ分からない']
export const verdicts = [
  '裏付けがある',
  '誤った情報である',
  '一部は正しいが、誤解を招く',
  '情報不足で判断できない',
]
export const confidences = ['まだ自信がない', '少し自信がある', '自信がある']
export const categories = [
  'うわさを裏付ける',
  'うわさと矛盾する',
  '関係するが、まだ不十分',
  '判断にはあまり関係しない',
]
export const toolNames = {
  photo: '写真比較',
  timeline: 'タイムライン',
  source: '情報源をたどる',
  graph: 'グラフ調査',
  sort: '事実・意見の仕分け',
  feed: 'おすすめSNS体験',
}
export const toolIcons = {
  photo: 'image',
  timeline: 'clock',
  source: 'network',
  graph: 'chart',
  sort: 'layers',
  feed: 'message',
}
export const fileNo = (id) => String(id).padStart(2, '0')
export const art = (id) => './assets/case-' + fileNo(id) + '.webp'
export const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
export function newDraft(id) {
  return {
    caseId: id,
    stage: 'intro',
    tab: 'case',
    first: null,
    confidence: null,
    seen: [],
    cards: [],
    links: [],
    tools: {},
    hints: 0,
    source: null,
    tool: null,
    verdict: null,
    evidence: [],
    reason: null,
    action: null,
    note: '',
    scroll: {},
  }
}
export function scoreCase(c, d) {
  const selected = new Set(d.evidence)
  const valid = new Set(c.validEvidenceCombinations.flat())
  const unrelated = [...selected].filter((id) => !valid.has(id)).length
  const coverage = Math.max(
    ...c.validEvidenceCombinations.map(
      (combo) => combo.filter((id) => selected.has(id)).length / combo.length,
    ),
  )
  const evidence = Math.max(0, Math.round(35 * coverage) - 8 * unrelated)
  const tools = Object.keys(d.tools).filter(
    (k) => c.investigationTools.includes(k) && d.tools[k]?.completed,
  )
  const analyzed = c.reasoningOptions[d.reason]?.correct === true
  // A comparison requires inspecting a complete set of supporting materials or completing a tool.
  const compared =
    tools.length > 0 ||
    c.validEvidenceCombinations.some((combo) =>
      combo.every((id) => d.seen.includes(id) && selected.has(id)),
    )
  const analysis = (analyzed ? 15 : 0) + (compared ? 10 : 0)
  const verdict = d.verdict === c.correctVerdict ? 25 : 0
  const action = c.actionOptions[d.action]?.correct ? 15 : 0
  return { verdict, evidence, analysis, action, total: verdict + evidence + analysis + action }
}
export function makeReport(c, d) {
  return {
    caseId: c.id,
    first: d.first,
    confidence: d.confidence,
    verdict: d.verdict,
    evidence: [...d.evidence],
    reason: d.reason,
    action: d.action,
    score: scoreCase(c, d),
    tools: Object.keys(d.tools).filter((k) => c.investigationTools.includes(k) && d.tools[k]?.completed),
    finishedAt: new Date().toISOString(),
    seen: [...d.seen],
    note: d.note,
  }
}
