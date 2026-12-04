import { art, fileNo, esc, difficulties, newDraft } from './core.js'
import { icon } from './icons.js'
import { renderGame } from './game.js'
import { renderLearning, renderTeacher, getRank } from './learning.js'
import { addReadings } from './reading.js'
import { watchReadings } from './live-readings.js'
import { watchReadingControls } from './reading-controls.js'
import { storageKey as key, fresh, restore, mergeChanges } from './storage.js'
const main = document.querySelector('#main'),
  header = document.querySelector('#header'),
  dialog = document.querySelector('#modal'),
  notice = document.querySelector('#toast')
let store = fresh(),
  cases = [],
  filter = -1,
  status = 'all',
  view = 'home',
  catalogY = 0,
  timer,
  displayCase = null
let baseline = JSON.stringify(store),
  lastRaw = null
function toast(txt) {
  notice.textContent = txt
  notice.classList.add('on')
  clearTimeout(timer)
  timer = setTimeout(() => notice.classList.remove('on'), 2400)
}
function save() {
  try {
    const disk = localStorage.getItem(key)
    if (disk !== lastRaw) store = mergeChanges(JSON.parse(baseline), store, restore(disk, cases))
    baseline = JSON.stringify(store)
    localStorage.setItem(key, baseline)
    lastRaw = baseline
  } catch {
    toast('この端末に保存できません。学習記録は書き出して保管できます。')
  }
}
function theme() {
  document.documentElement.dataset.theme = store.settings.light ? 'light' : 'dark'
  document.body.classList.toggle('reading', store.settings.reading)
}
function ping() {
  if (!store.settings.sound) return
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)()
    const o = ctx.createOscillator(),
      g = ctx.createGain()
    o.connect(g)
    g.connect(ctx.destination)
    o.type = 'sine'
    o.frequency.setValueAtTime(620, ctx.currentTime)
    o.frequency.exponentialRampToValueAtTime(815, ctx.currentTime + 0.1)
    g.gain.setValueAtTime(0.04, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.17)
    o.start()
    o.stop(ctx.currentTime + 0.18)
    o.onended = () => ctx.close()
  } catch {}
}
function close() {
  if (dialog.open) dialog.close()
}
function modal(title, body, init) {
  dialog.innerHTML =
    '<div class="modal-body"><div class="modal-head"><h2 id="modal-title">' +
    esc(title) +
    '</h2><button class="icon-btn" aria-label="閉じる" data-close>' +
    icon('close', 18) +
    '</button></div>' +
    body +
    '</div>'
  dialog.setAttribute('aria-labelledby', 'modal-title')
  dialog.querySelector('[data-close]').onclick = close
  if (!dialog.open) dialog.showModal()
  if (init) init(dialog)
  addReadings(dialog)
}
dialog.addEventListener('click', (e) => {
  if (e.target === dialog) {
    const r = dialog.getBoundingClientRect()
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close()
  }
})
function settings() {
  modal(
    '端末の設定',
    [
      ['light', 'ライトモード', 'sun'],
      ['reading', 'ふりがなを表示', 'book'],
      ['sound', '効果音', 'volume'],
    ]
      .map(
        ([k, t, i]) =>
          '<div class="settings-row"><label for="setting-' +
          k +
          '">' +
          icon(i, 17) +
          '　' +
          t +
          '</label><input id="setting-' +
          k +
          '" type="checkbox" data-setting="' +
          k +
          '" ' +
          (store.settings[k] ? 'checked' : '') +
          '></div>',
      )
      .join('') +
      '<div class="settings-row"><span>調査のはじめ方</span><button class="soft-btn" id="help">ガイドを読む</button></div><div class="settings-row"><span>この端末の調査データ</span><button class="soft-btn" id="wipe">初期化する</button></div><p id="offline-state" class="muted" role="status"></p>',
    (el) => {
      el.querySelectorAll('[data-setting]').forEach(
        (i) =>
          (i.onchange = () => {
            store.settings[i.dataset.setting] = i.checked
            if (i.dataset.setting === 'reading') store.settings.readingChosen = true
            theme()
            save()
            if (i.dataset.setting === 'reading') {
              addReadings(document.body)
            }
            if (i.dataset.setting === 'sound') ping()
          }),
      )
      const offline = el.querySelector('#offline-state')
      if (offline) {
        offline.textContent = 'オフライン用の教材を準備中です。'
        if ('serviceWorker' in navigator) {
          navigator.serviceWorker.ready.then(() => {
            offline.textContent = 'オフラインで全20事件を遊べます。'
            addReadings(offline)
          })
        } else offline.textContent = 'このブラウザはオフライン保存に対応していません。'
      }
      el.querySelector('#help').onclick = guide
      el.querySelector('#wipe').onclick = () =>
        modal(
          'すべての調査データを消す',
          '<p>この端末の調査途中の事件、解決レポート、設定を消去します。必要なレポートは先に学習記録から書き出せます。</p><div class="action-row"><button id="keep" class="secondary">取り消す</button><button id="erase" class="primary">消去する</button></div>',
          (m) => {
            m.querySelector('#keep').onclick = settings
            m.querySelector('#erase').onclick = () => {
              store = fresh()
              filter = -1
              status = 'all'
              save()
              theme()
              close()
              navigate('home')
              toast('調査データを消去しました')
            }
          },
        )
    },
  )
}
function guide() {
  modal(
    'ナギの調査ガイド',
    '<div class="guide-intro"><p>ミライ町では、今日もたくさんのうわさが広がっている。</p><p>でも、たくさんの人が信じているからといって、本当とは限らない。</p><p>君の仕事は、情報を集め、手がかりをつなぎ、真実に近づくことだ。</p><p>さあ、最初の調査を始めよう！</p></div><ol class="hint-list"><li>事件を選び、第一印象を記録する。</li><li>資料を比べ、手がかりを証拠ボードに保存する。</li><li>根拠と行動を選んで、解決レポートを読む。</li></ol><button class="primary" id="guide-go">事件ファイルへ</button>',
    (m) =>
      (m.querySelector('#guide-go').onclick = () => {
        close()
        navigate('home')
      }),
  )
}
function context() {
  return {
    cases,
    records: store.records,
    baseUrl: location.href,
    openCase: (id) => navigate('case', id),
    replaceRecords: (r) => {
      store.records = r
      for (const id of Object.keys(store.drafts))
        if (store.drafts[id].stage === 'done' && !r[id]) delete store.drafts[id]
      save()
      drawHeader()
    },
  }
}
const pages = [
  ['home', 'folder', '事件ファイル'],
  ['learning', 'chart', '学習記録'],
  ['teacher', 'school', '教師用'],
]
function drawHeader() {
  header.innerHTML =
    '<div class="topbar"><button class="brand" data-page="home" aria-label="うわさ調査団 調査本部"><img src="./assets/mark.svg" alt="">うわさ調査団</button><nav class="primary-nav" aria-label="メインメニュー">' +
    pages
      .map(
        ([p, i, n]) =>
          '<button data-page="' +
          p +
          '" class="' +
          ((view === 'case' ? 'home' : view) === p ? 'active' : '') +
          '" ' +
          ((view === 'case' ? 'home' : view) === p ? 'aria-current="page"' : '') +
          '>' +
          icon(i, 18) +
          n +
          '</button>',
      )
      .join('') +
    '</nav><div class="top-actions"><span class="rank-mini">' +
    icon('badge', 18) +
    esc(getRank(context())) +
    '</span><button id="settings-btn" class="icon-btn" aria-label="端末の設定" title="端末の設定">' +
    icon('settings', 19) +
    '</button></div></div>'
  header.querySelector('#settings-btn').onclick = settings
  header.querySelectorAll('[data-page]').forEach((b) => (b.onclick = () => navigate(b.dataset.page)))
  addReadings(header)
}
function bars(d) {
  return (
    '<span class="level-bars" aria-hidden="true">' +
    Array.from({ length: d + 1 }, () => '<i></i>').join('') +
    '</span>'
  )
}
function stateOf(c) {
  return store.drafts[c.id] && store.drafts[c.id].stage !== 'done'
    ? 'active'
    : store.records[c.id]
      ? 'done'
      : 'new'
}
function startTarget() {
  return (
    cases.find((c) => stateOf(c) === 'active') || cases.find((c) => stateOf(c) === 'new') || cases[0]
  )
}
function catalog() {
  const solved = Object.keys(store.records).length
  return (
    '<section class="hero" aria-labelledby="hero-title"><img class="hero-art" src="./assets/mirai-hq.webp" width="2100" height="700" alt="" fetchpriority="high"><div class="hero-shade"></div><div class="hero-body"><div class="hq-label">' +
    icon('pin', 16) +
    'ミライ町 調査本部<span>INVESTIGATION HQ</span></div><h1 id="hero-title">その情報、<br>本当に信じていい？</h1><p class="hero-copy">投稿や写真を調べて、うわさの真相に迫ろう。</p><button class="primary" data-open="' +
    startTarget().id +
    '">' +
    icon('search', 19) +
    (stateOf(startTarget()) === 'active'
      ? '調査の続きを開く'
      : solved
        ? '次の調査を始める'
        : '最初の調査を始める') +
    '</button><button type="button" class="mb-share" data-share-url="https://manabitane.jp/rekishi-quiz/uwasa-chosadan/" data-share-title="うわさ調査団" data-share-kind="material" hidden>この教材を共有</button></div><button class="guide-tag" id="guide" title="ナギの調査ガイド">' +
    icon('message', 14) +
    '案内役 ナギ</button></section><section class="catalog" id="catalog"><div class="catalog-head"><div class="section-title">' +
    icon('folder', 27) +
    '<h2>事件ファイル</h2><span class="case-count">' +
    cases.length +
    '件</span></div><div class="solved-count">' +
    icon('badge', 16) +
    '解決済み <b>' +
    solved +
    ' / ' +
    cases.length +
    '</b><span class="meter"><i style="width:' +
    (solved / cases.length) * 100 +
    '%"></i></span></div></div><div class="filter-row"><div class="filters" role="group" aria-label="難易度で絞り込み">' +
    [-1, 0, 1, 2, 3]
      .map(
        (i) =>
          '<button class="filter-btn d' +
          i +
          '" data-filter="' +
          i +
          '" aria-pressed="' +
          (i === filter) +
          '">' +
          (i === -1 ? icon('grid', 13) + 'すべて' : bars(i) + difficulties[i]) +
          '</button>',
      )
      .join('') +
    '</div><label class="select-wrap">' +
    icon('filter', 16) +
    '<select id="progress-filter" aria-label="進行状況で絞り込み">' +
    [
      ['all', 'すべての進行状況'],
      ['new', '未調査'],
      ['active', '調査中'],
      ['done', '解決済み'],
    ]
      .map(
        ([k, v]) =>
          '<option value="' + k + '" ' + (status === k ? 'selected' : '') + '>' + v + '</option>',
      )
      .join('') +
    '</select>' +
    icon('chevron', 14) +
    '</label></div><div class="case-grid" id="case-list"></div></section>'
  )
}
function cards() {
  const matched = cases.filter(
    (c) => (filter === -1 || c.difficulty === filter) && (status === 'all' || status === stateOf(c)),
  )
  main.querySelector('#case-list').innerHTML =
    matched
      .map(
        (c, i) =>
          '<button class="case-card d' +
          c.difficulty +
          '" data-open="' +
          c.id +
          '"><div class="case-art"><img src="' +
          art(c.id) +
          '" alt="" loading="' +
          (i < 4 ? 'eager' : 'lazy') +
          '"><span class="file-tag">FILE ' +
          fileNo(c.id) +
          '</span>' +
          (stateOf(c) === 'new'
            ? ''
            : '<span class="card-status">' +
              (stateOf(c) === 'active' ? '調査中' : '解決済み') +
              '</span>') +
          '</div><div class="case-content"><div class="case-meta"><span class="case-level">' +
          bars(c.difficulty) +
          esc(difficulties[c.difficulty]) +
          '</span><span class="case-time">' +
          icon('clock', 13) +
          '約' +
          c.estimatedMinutes +
          '分</span></div><h3>' +
          esc(c.title) +
          '</h3><span class="case-topic">' +
          icon('target', 13) +
          esc(c.topic) +
          '</span></div></button>',
      )
      .join('') || '<p class="empty">この条件に合う事件はありません。</p>'
  addReadings(main.querySelector('#case-list'))
}
function navigate(next, id, replace = false) {
  if (view === 'home') catalogY = window.scrollY
  const u = new URL(location.href)
  u.searchParams.delete('case')
  u.searchParams.delete('view')
  u.hash = ''
  if (next === 'case') u.searchParams.set('case', id)
  else if (next !== 'home') u.searchParams.set('view', next)
  if (u.href !== location.href) history[replace ? 'replaceState' : 'pushState']({}, '', u)
  route()
  window.scrollTo({ top: next === 'home' ? catalogY : 0, behavior: 'instant' })
  main.focus({ preventScroll: true })
}
function route() {
  const url = new URL(location.href)
  displayCase = cases.find((c) => c.id === Number(url.searchParams.get('case')))
  view = displayCase
    ? 'case'
    : ['learning', 'teacher'].includes(url.searchParams.get('view'))
      ? url.searchParams.get('view')
      : 'home'
  close()
  main.onclick = null
  main.oninput = null
  main.onchange = null
  drawHeader()
  document.title =
    (displayCase?.title || pages.find((p) => p[0] === view)?.[2] || '調査本部') + '｜うわさ調査団'
  if (view === 'home') {
    main.innerHTML = catalog()
    cards()
    main.onclick = (e) => {
      const b = e.target.closest('button')
      if (!b) return
      if (b.dataset.open) return navigate('case', Number(b.dataset.open))
      if (b.id === 'guide') return guide()
      if (b.dataset.filter !== undefined) {
        filter = Number(b.dataset.filter)
        main
          .querySelectorAll('[data-filter]')
          .forEach((x) => x.setAttribute('aria-pressed', Number(x.dataset.filter) === filter))
        cards()
      }
    }
    main.querySelector('#progress-filter').onchange = (e) => {
      status = e.target.value
      cards()
    }
  } else if (view === 'case') {
    const id = displayCase.id
    let d = store.drafts[id]
    if (!d) {
      d = newDraft(id)
      if (store.records[id]) d.stage = 'done'
      store.drafts[id] = d
      save()
    }
    renderGame(main, displayCase, d, {
      saveDraft: (n, v) => {
        store.drafts[n] = v
        save()
      },
      replaceDraft: (n, v) => {
        store.drafts[n] = v
        save()
      },
      getReport: (n) => store.records[n],
      finish: (n, r) => {
        store.records[n] = r
        save()
        drawHeader()
      },
      home: () => navigate('home'),
      modal,
      close,
      toast,
      sound: ping,
      readings: addReadings,
    })
  } else {
    ;(view === 'teacher' ? renderTeacher : renderLearning)(main, context())
  }
  addReadings(main)
}
theme()
async function boot() {
  try {
    const res = await fetch('./data/cases.json')
    if (!res.ok) throw Error()
    cases = await res.json()
    try {
      lastRaw = localStorage.getItem(key)
      store = restore(lastRaw, cases)
      baseline = JSON.stringify(store)
    } catch {}
    theme()
    route()
    watchReadings()
    watchReadingControls()
    window.addEventListener('popstate', route)
    window.addEventListener('storage', (e) => {
      if (e.key !== key && e.key !== null) return
      const raw = localStorage.getItem(key)
      if (raw === lastRaw) return
      const next = restore(raw, cases),
        cur = displayCase?.id
      const currentChanged =
        cur && JSON.stringify(next.drafts[cur]) !== JSON.stringify(store.drafts[cur])
      const reportChanged =
        cur && JSON.stringify(next.records[cur]) !== JSON.stringify(store.records[cur])
      const settingsChanged = JSON.stringify(next.settings) !== JSON.stringify(store.settings)
      if (cur && !currentChanged && store.drafts[cur]) next.drafts[cur] = store.drafts[cur]
      store = next
      lastRaw = raw
      baseline = JSON.stringify(store)
      theme()
      if (cur && currentChanged && !store.drafts[cur] && !store.records[cur])
        navigate('home', null, true)
      else if (view !== 'case' || currentChanged || reportChanged || settingsChanged) route()
      else drawHeader()
    })
    if ('serviceWorker' in navigator)
      navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {})
  } catch {
    main.innerHTML =
      '<p class="empty">事件ファイルを開けませんでした。ローカルサーバーまたは GitHub Pages のURLから開き、再読み込みしてください。</p>'
  }
}
boot()
