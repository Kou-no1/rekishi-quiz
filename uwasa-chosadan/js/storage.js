import { newDraft } from './core.js'
import { readBackup } from './learning.js'
export const storageKey = 'uwasa-hq-v1'
export const fresh = () => ({
  version: 1,
  settings: { light: false, reading: true, readingChosen: false, sound: false },
  records: {},
  drafts: {},
})
const object = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const index = (v, n) => (Number.isInteger(v) && v >= 0 && v < n ? v : null)
function restoreDraft(c, raw) {
  const d = newDraft(c.id)
  if (!object(raw)) return d
  const sources = c.investigationSources.map((s) => s.id)
  const ids = (arr) => (Array.isArray(arr) ? [...new Set(arr.filter((id) => sources.includes(id)))] : [])
  d.first = index(raw.first, 4)
  d.confidence = index(raw.confidence, 3)
  d.reason = index(raw.reason, c.reasoningOptions.length)
  d.verdict = index(raw.verdict, 4)
  d.action = index(raw.action, c.actionOptions.length)
  if (
    ['active', 'action', 'done'].includes(raw.stage) &&
    (raw.stage === 'done' || (d.first !== null && d.confidence !== null))
  )
    d.stage = raw.stage
  if (d.stage !== 'intro' && ['case', 'investigate', 'board', 'deduce'].includes(raw.tab))
    d.tab = raw.tab
  d.seen = ids(raw.seen)
  for (const v of Array.isArray(raw.cards) ? raw.cards : [])
    if (v && d.seen.includes(v.id) && index(v.type, 4) !== null && !d.cards.some((k) => k.id === v.id))
      d.cards.push({ id: v.id, type: v.type })
  const saved = d.cards.map((x) => x.id)
  d.evidence = ids(raw.evidence).filter((id) => saved.includes(id))
  if (d.stage === 'action' && (d.verdict === null || d.reason === null || !d.evidence.length)) {
    d.stage = 'active'
    d.tab = 'deduce'
    d.action = null
  }
  d.links = (Array.isArray(raw.links) ? raw.links : []).filter(
    (pair) =>
      Array.isArray(pair) &&
      pair.length === 2 &&
      pair[0] !== pair[1] &&
      pair.every((id) => saved.includes(id)),
  )
  d.hints = index(raw.hints, 4) ?? 0
  d.source = sources.includes(raw.source) ? raw.source : null
  d.tool = c.investigationTools.includes(raw.tool) ? raw.tool : null
  for (const k of c.investigationTools) if (object(raw.tools?.[k])) d.tools[k] = raw.tools[k]
  d.note = typeof raw.note === 'string' ? raw.note.slice(0, 250) : ''
  for (const t of ['case', 'investigate', 'board', 'deduce'])
    if (Number.isFinite(raw.scroll?.[t])) d.scroll[t] = Math.max(0, raw.scroll[t])
  return d
}
export function restore(raw, cases) {
  const clean = fresh()
  let src
  try {
    src = JSON.parse(raw)
  } catch {
    return clean
  }
  if (!object(src) || src.version !== 1) return clean
  for (const key of ['light', 'sound', 'readingChosen'])
    clean.settings[key] = src.settings?.[key] === true
  clean.settings.reading = clean.settings.readingChosen ? src.settings?.reading !== false : true
  for (const c of cases) {
    const r = src.records?.[c.id]
    if (r) {
      try {
        Object.assign(
          clean.records,
          readBackup(
            JSON.stringify({ app: 'uwasa-chosadan', version: 1, records: { [c.id]: r } }),
            'json',
            [c],
          ),
        )
      } catch {}
    }
    if (object(src.drafts?.[c.id])) {
      const d = restoreDraft(c, src.drafts[c.id])
      if (d.stage !== 'done' || clean.records[c.id]) clean.drafts[c.id] = d
    }
  }
  return clean
}
// Merge the items changed in this tab. An edit to one case must preserve a different case saved in another tab.
export function mergeChanges(prior, current, latest) {
  for (const group of ['settings', 'records', 'drafts']) {
    for (const id of new Set([...Object.keys(prior[group]), ...Object.keys(current[group])])) {
      if (JSON.stringify(prior[group][id]) === JSON.stringify(current[group][id])) continue
      if (Object.hasOwn(current[group], id)) latest[group][id] = current[group][id]
      else delete latest[group][id]
    }
  }
  return latest
}
