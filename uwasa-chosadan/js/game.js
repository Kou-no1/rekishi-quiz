import {
  art,
  fileNo,
  esc,
  difficulties,
  categories,
  toolNames,
  toolIcons,
  impressions,
  confidences,
  verdicts,
  makeReport,
  newDraft,
} from './core.js'
import { icon } from './icons.js'
import { renderTool } from './tools.js'
import { noteHtml } from './note-readings.js'

const labels = { case: '事件', investigate: '調査', board: '証拠', deduce: '推理' }
const tabIcons = { case: 'folder', investigate: 'search', board: 'layers', deduce: 'bulb' }
const checked = (a, b) => (a === b ? ' aria-pressed="true"' : ' aria-pressed="false"')
const btn = (a, label, cl = 'secondary', extra = '') =>
  '<button class="' + cl + '" data-game="' + a + '" ' + extra + '>' + label + '</button>'
const read = (k, r) => '<ruby>' + k + '<rt>' + r + '</rt></ruby>'
function showMedia(media, className = '') {
  if (!media) return ''
  const src = esc(media.src),
    alt = esc(media.alt)
  if (media.type === 'video')
    return (
      '<video class="' +
      className +
      '" controls muted playsinline preload="metadata" poster="' +
      esc(media.poster) +
      '" src="' +
      src +
      '" aria-label="' +
      alt +
      '">' +
      alt +
      '</video>'
    )
  return '<img class="' + className + '" src="' + src + '" alt="' + alt + '">'
}
export function renderGame(main, c, d, api) {
  const completed = () => api.getReport(c.id)
  const currentSource = () => c.investigationSources.find((s) => s.id === d.source)
  const summary = (id) => c.evidenceCards.find((s) => s.id === id)?.summary || ''
  const sourceDisplay = (id) => c.investigationSources.find((s) => s.id === id)?.title || id
  const persist = () => api.saveDraft(c.id, d)
  const redraw = () => {
    persist()
    draw()
  }
  const selected = (key, list, cls = '') =>
    '<div class="choices ' +
    cls +
    '">' +
    list
      .map((v, i) =>
        btn(
          key,
          esc(typeof v === 'string' ? v : v.text),
          'choice',
          'data-n="' + i + '"' + checked(d[key], i),
        ),
      )
      .join('') +
    '</div>'
  const hasCard = (id) => d.cards.some((k) => k.id === id)
  function setTab(tab) {
    d.scroll[d.tab] = window.scrollY
    d.tab = tab
    redraw()
    window.scrollTo({ top: d.scroll[tab] || 0, behavior: 'instant' })
  }
  function post() {
    const p = c.initialPost
    const media = p.media || { type: 'image', src: art(c.id), alt: c.title + 'の事件イラスト' }
    return (
      '<article class="sns"><div class="sns-top"><span class="post-avatar">' +
      icon('message', 19) +
      '</span><div><strong>' +
      esc(p.author) +
      '</strong><small>' +
      esc(p.handle) +
      ' · ' +
      esc(p.date) +
      '</small></div><span class="sns-name">ミライつぶやき</span></div><p class="post-text">' +
      esc(p.text) +
      '</p><figure>' +
      showMedia(media) +
      '</figure><div class="reactions"><span aria-label="いいね">' +
      icon('heart', 16) +
      ' ' +
      Number(p.likes).toLocaleString('ja') +
      '</span><span aria-label="コメント">' +
      icon('message', 16) +
      ' ' +
      esc(p.comments) +
      '</span><span aria-label="共有">' +
      icon('share', 16) +
      ' ' +
      Number(p.shares).toLocaleString('ja') +
      '</span></div></article>'
    )
  }
  function intro() {
    return (
      '<div class="game-kicker">FILE ' +
      fileNo(c.id) +
      ' / 事件発生</div><h2>' +
      esc(c.title) +
      '</h2><p class="lead">' +
      esc(c.openingStory) +
      '</p>' +
      post() +
      (d.stage === 'intro'
        ? '<section class="step-section"><h3>' +
          read('第一印象', 'だいいちいんしょう') +
          'を記録しよう</h3><p>今、この投稿をどう思う？</p>' +
          selected('first', impressions) +
          '<h4>どのくらい自信がある？</h4>' +
          selected('confidence', confidences, 'compact') +
          btn(
            'begin',
            icon('search') + '調査を始める',
            'primary',
            'data-testid="begin" ' + (d.first === null || d.confidence === null ? 'disabled' : ''),
          ) +
          '</section>'
        : '<p class="notice">最初の気持ち　<strong>' +
          esc(impressions[d.first]) +
          '</strong> ・ ' +
          esc(confidences[d.confidence]) +
          '</p>' +
          btn('tab', '調査に戻る', 'secondary', 'data-tab="investigate"'))
    )
  }
  function sideSources() {
    return (
      '<div class="case-overview"><span class="game-kicker">CASE FILE ' +
      fileNo(c.id) +
      '</span><h2>' +
      esc(c.title) +
      '</h2><small>' +
      esc(difficulties[c.difficulty]) +
      '　·　約' +
      c.estimatedMinutes +
      '分</small></div>' +
      (d.stage === 'intro'
        ? '<p class="side-note">投稿を読み、今の気持ちを記録すると調査先を選べます。</p>'
        : '<h3 class="side-label">' +
          icon('folder', 17) +
          ' 調査先</h3><div class="source-list">' +
          c.investigationSources
            .map((s) =>
              btn(
                'source',
                '<span class="source-id">' +
                  esc(s.id) +
                  '</span><span>' +
                  esc(s.title) +
                  '</span>' +
                  (d.seen.includes(s.id) ? icon('check', 15) : ''),
                'source-btn ' +
                  (d.source === s.id && !d.tool && d.tab === 'investigate' ? 'active' : ''),
                'data-id="' + esc(s.id) + '"',
              ),
            )
            .join('') +
          '</div><h3 class="side-label">' +
          icon('target', 17) +
          ' 調査ツール</h3><div class="source-list">' +
          c.investigationTools
            .map((k) =>
              btn(
                'tool',
                icon(toolIcons[k], 17) +
                  '<span>' +
                  esc(toolNames[k]) +
                  '</span>' +
                  (d.tools[k]?.completed ? icon('check', 15) : ''),
                'source-btn ' + (d.tool === k && d.tab === 'investigate' ? 'active' : ''),
                'data-id="' + k + '"',
              ),
            )
            .join('') +
          '</div>')
    )
  }
  function investigation() {
    const s = currentSource()
    if (d.tool)
      return (
        '<div class="game-kicker">INVESTIGATION TOOL</div><h2>' +
        esc(toolNames[d.tool]) +
        '</h2><div id="investigation-tool"></div>'
      )
    if (!s)
      return (
        '<div class="game-kicker">INVESTIGATION</div><h2>どこから調べよう？</h2><p class="lead">調査先を選んで、発信元や日時を比べてみよう。</p>' +
        inlineSources()
      )
    const medium = showMedia(s.media, 'source-photo')
    return (
      '<div class="game-kicker">SOURCE ' +
      esc(s.id) +
      '</div><h2>' +
      esc(s.title) +
      '</h2><div class="source-byline"><span>' +
      icon('file', 15) +
      esc(s.source) +
      '</span><span>' +
      icon('clock', 15) +
      esc(s.date) +
      '</span></div>' +
      medium +
      '<blockquote class="document-body">' +
      esc(s.body) +
      '</blockquote>' +
      btn(
        'savecard',
        icon(hasCard(s.id) ? 'check' : 'plus') + (hasCard(s.id) ? '分類を見直す' : '手がかりとして保存'),
        'primary',
        'data-id="' + s.id + '"',
      ) +
      '<div class="mobile-choices">' +
      inlineSources() +
      '</div>'
    )
  }
  function inlineSources() {
    return (
      '<div class="inline-sources"><h3>資料を開く</h3>' +
      c.investigationSources
        .map((s) => btn('source', esc(s.id) + '　' + esc(s.title), 'soft-btn', 'data-id="' + s.id + '"'))
        .join('') +
      '<h3>ツールで比べる</h3>' +
      c.investigationTools
        .map((k) =>
          btn('tool', icon(toolIcons[k], 17) + esc(toolNames[k]), 'soft-btn', 'data-id="' + k + '"'),
        )
        .join('') +
      '</div>'
    )
  }
  function board() {
    return (
      '<div class="game-kicker">EVIDENCE BOARD</div><h2>' +
      read('証拠', 'しょうこ') +
      'ボード</h2><p class="lead">手がかりを読み返し、関係するカードをつなごう。</p>' +
      (d.cards.length
        ? '<div class="board-list">' +
          d.cards
            .map((v, i) => {
              const s = c.investigationSources.find((x) => x.id === v.id)
              return (
                '<article class="evidence-card"><div class="evidence-heading"><span class="source-id">' +
                s.id +
                '</span><h3>' +
                esc(s.title) +
                '</h3></div><span class="kind-pill">' +
                esc(categories[v.type]) +
                '</span>' +
                showMedia(s.media, 'board-media') +
                '<p>' +
                esc(summary(s.id)) +
                '</p><small>' +
                esc(s.source) +
                ' ・ ' +
                esc(s.date) +
                '</small><div class="board-actions">' +
                btn('source', '資料を読む', 'soft-btn', 'data-id="' + s.id + '"') +
                btn('savecard', '分類', 'soft-btn', 'data-id="' + s.id + '"') +
                btn(
                  'move',
                  '前へ',
                  'soft-btn',
                  'aria-label="' +
                    s.id +
                    'を前へ" data-n="' +
                    i +
                    '" data-dir="-1" ' +
                    (!i ? 'disabled' : ''),
                ) +
                btn(
                  'move',
                  '後ろへ',
                  'soft-btn',
                  'aria-label="' +
                    s.id +
                    'を後ろへ" data-n="' +
                    i +
                    '" data-dir="1" ' +
                    (i === d.cards.length - 1 ? 'disabled' : ''),
                ) +
                '</div></article>'
              )
            })
            .join('') +
          '</div>'
        : '<div class="empty">資料を開いて「手がかりとして保存」を選ぼう。</div>') +
      (d.cards.length > 1
        ? '<section class="step-section"><h3>' +
          icon('link', 20) +
          ' 手がかりをつなぐ</h3><div class="link-pickers"><label>カード1<select id="link-first">' +
          options(0) +
          '</select></label><span>─</span><label>カード2<select id="link-second">' +
          options(1) +
          '</select></label>' +
          btn('link', 'つなぐ', 'secondary') +
          '</div>' +
          d.links
            .map(
              ([a, b], i) =>
                '<p class="link-row"><span>' +
                esc(a) +
                ' ━ ' +
                esc(b) +
                '</span> ' +
                esc(sourceDisplay(a)) +
                ' ／ ' +
                esc(sourceDisplay(b)) +
                btn('unlink', '解除', 'soft-btn', 'data-n="' + i + '"') +
                '</p>',
            )
            .join('') +
          '</section>'
        : '')
    )
  }
  function options(sel) {
    return d.cards
      .map(
        (v, i) =>
          '<option value="' +
          v.id +
          '" ' +
          (i === sel ? 'selected' : '') +
          '>' +
          v.id +
          '　' +
          esc(sourceDisplay(v.id)) +
          '</option>',
      )
      .join('')
  }
  function deduction() {
    if (d.stage === 'action')
      return (
        '<div class="game-kicker">FIELD ACTION</div><h2>自分ならどうする？</h2><p class="lead">この調査を終えた今、どんな行動を選ぶか考えよう。</p>' +
        selected('action', c.actionOptions, 'single') +
        '<div class="action-row">' +
        btn('revise', '推理を見直す', 'secondary') +
        btn(
          'finish',
          icon('clipboard') + 'レポートを完成',
          'primary',
          d.action === null ? 'disabled' : '',
        ) +
        '</div>'
      )
    return (
      '<div class="game-kicker">DEDUCTION</div><h2>根拠をもとに推理しよう</h2><section class="step-section"><h3>1. 今の判断</h3>' +
      selected('verdict', verdicts) +
      '</section><section class="step-section"><h3>2. 根拠にする手がかり</h3><p>証拠ボードから、組み合わせて説明できるものを選ぼう。</p>' +
      (d.cards.length
        ? '<div class="choices single">' +
          d.cards
            .map((v) =>
              btn(
                'evidence',
                '<span class="source-id">' + v.id + '</span>' + esc(summary(v.id)),
                'choice',
                'data-id="' + v.id + '" aria-pressed="' + d.evidence.includes(v.id) + '"',
              ),
            )
            .join('') +
          '</div>'
        : '<p class="notice">まず調査先で手がかりを保存しよう。</p>') +
      '</section><section class="step-section"><h3>3. そう考えた理由</h3>' +
      selected('reason', c.reasoningOptions, 'single') +
      '<label class="note-label">自分の言葉でひとこと（任意）<textarea id="reason-note" maxlength="250" rows="2" placeholder="なまえは かかず、わかったことを かこう">' +
      esc(d.note) +
      '</textarea></label><small class="note-help">よみをきめたいときは、ことばのあとに《よみ》をかこう。</small>' +
      '<div id="note-preview" class="note-preview" ' + (d.note ? '' : 'hidden') + '>' +
      noteHtml(d.note) + '</div></section>' +
      btn(
        'to-action',
        '自分の行動を考える',
        'primary',
        d.verdict === null || !d.evidence.length || d.reason === null ? 'disabled' : '',
      )
    )
  }
  function sidebar() {
    return (
      '<div class="aside-title">' +
      icon('layers') +
      '<h3>証拠ボード</h3></div><div class="progress-value"><strong>' +
      d.cards.length +
      '</strong> 枚の手がかり</div><div class="sidebar-cards">' +
      (d.cards.length
        ? d.cards.map((v) => '<div>' + icon('file', 15) + esc(sourceDisplay(v.id)) + '</div>').join('')
        : '<p>保存した手がかりが<br>ここに集まるよ。</p>') +
      '</div>' +
      btn(
        'tab',
        'ボードを開く',
        'secondary',
        'data-tab="board" ' + (d.stage === 'intro' ? 'disabled' : ''),
      ) +
      '<div class="side-progress"><h3>調査状況</h3><span>読んだ資料 <b>' +
      d.seen.length +
      ' / ' +
      c.investigationSources.length +
      '</b></span><progress max="' +
      c.investigationSources.length +
      '" value="' +
      d.seen.length +
      '"></progress></div>' +
      btn('hint', icon('bulb', 17) + 'ヒントを見る', 'soft-btn') +
      (d.stage !== 'intro'
        ? btn('tab', icon('bulb', 17) + '推理する', 'primary', 'data-tab="deduce"')
        : '')
    )
  }
  function report(r) {
    const keys = [...new Set(c.validEvidenceCombinations.flat())],
      miss = keys.filter((s) => !r.seen.includes(s))
    const detail = (title, txt) => '<section><h3>' + title + '</h3><p>' + esc(txt) + '</p></section>'
    return (
      '<article class="report panel"><div class="report-top"><div><span class="game-kicker">CASE REPORT / FILE ' +
      fileNo(c.id) +
      '</span><h1>事件解決レポート</h1><p>' +
      esc(c.title) +
      '</p></div><div class="stamp">調査完了</div></div><div class="compare-strip"><div><small>第一印象 ・ ' +
      esc(confidences[r.confidence]) +
      '</small><strong>' +
      esc(impressions[r.first]) +
      '</strong></div><div><small>調査後のあなたの判断</small><strong>' +
      esc(verdicts[r.verdict]) +
      '</strong></div></div><p class="notice">' +
      (r.first === r.verdict
        ? '最初の考えと照らし合わせて、根拠を確かめられたね。'
        : '新しい手がかりをもとに、自分の考えを見直せたね。') +
      '</p><div class="report-score"><strong>' +
      r.score.total +
      '<small> / 100点</small></strong><div>最終判断 ' +
      r.score.verdict +
      '/25　 根拠 ' +
      r.score.evidence +
      '/35<br>比較・分析 ' +
      r.score.analysis +
      '/25　 行動 ' +
      r.score.action +
      '/15</div></div>' +
      detail('資料から導ける判断', verdicts[c.correctVerdict] + '。' + c.explanation.truth) +
      detail('あなたが選んだ根拠', r.evidence.map((id) => id + '　' + summary(id)).join(' ／ ')) +
      detail('選んだ理由', c.reasoningOptions[r.reason]?.text) +
      (r.note ? '<section><h3>自分の言葉</h3><p>' + noteHtml(r.note) + '</p></section>' : '') +
      detail('あなたが選んだ行動', c.actionOptions[r.action]?.text) +
      detail(
        '見つけた重要な手がかり',
        keys
          .filter((k) => r.seen.includes(k))
          .map((k) => k + '　' + summary(k))
          .join(' ／ ') || '次の調査で資料を見比べてみよう。',
      ) +
      detail(
        'まだ読んでいなかった資料',
        miss.map((k) => k + '　' + summary(k)).join(' ／ ') || '重要な資料をすべて確認できたよ。',
      ) +
      detail('なぜうわさが広まった？', c.explanation.spread) +
      detail('次の調査に生かそう', c.explanation.next) +
      '<div class="action-row no-print">' +
      btn('home', icon('folder', 17) + '事件ファイルへ', 'primary') +
      btn('retry', 'もう一度調査する') +
      btn('print', 'レポートを印刷', 'soft-btn') +
      '</div></article>'
    )
  }
  function draw() {
    const r = completed()
    const done = d.stage === 'done' && r
    main.innerHTML =
      '<div class="game-head no-print">' +
      btn('home', icon('back', 16) + '事件ファイル', 'back-link') +
      '<span class="fiction">' +
      icon('book', 15) +
      '架空の情報・学習用</span></div>' +
      (done
        ? report(r)
        : '<div class="game-tabs" aria-label="事件内の移動">' +
          Object.keys(labels)
            .map((t) =>
              btn(
                'tab',
                icon(tabIcons[t], 17) + labels[t],
                'tab-btn ' + (d.tab === t ? 'active' : ''),
                'data-tab="' +
                  t +
                  '" ' +
                  (d.stage === 'intro' && t !== 'case' ? 'disabled' : '') +
                  ' aria-pressed="' +
                  (d.tab === t) +
                  '"',
              ),
            )
            .join('') +
          '</div><div class="workbench"><aside class="left-panel panel">' +
          sideSources() +
          '</aside><section class="center-panel panel" aria-label="' +
          labels[d.tab] +
          '">' +
          ({ case: intro, investigate: investigation, board, deduce: deduction }[d.tab] || intro)() +
          '</section><aside class="right-panel panel">' +
          sidebar() +
          '</aside></div><div class="mobile-hint">' +
          btn('hint', icon('bulb', 16) + 'ヒントを見る', 'soft-btn') +
          '</div>')
    if (!done && d.tab === 'investigate' && d.tool) {
      const host = main.querySelector('#investigation-tool'),
        key = d.tool
      Promise.resolve(
        renderTool(host, c, key, d.tools[key] || {}, (state) => {
          d.tools[key] = state
          persist()
          const nav = main.querySelector('[data-game="tool"][data-id="' + key + '"]')
          if (nav && state.completed && !nav.querySelector('.tool-done'))
            nav.setAttribute('aria-label', toolNames[key] + '（調査済み）')
        }),
      ).catch(() => {
        host.textContent = 'ツールを読み込めませんでした。調査先を選び直してください。'
      })
      host.insertAdjacentHTML('afterend', '<div class="mobile-choices">' + inlineSources() + '</div>')
    }
    api.readings(main)
  }
  function openClass(id) {
    let type = d.cards.find((x) => x.id === id)?.type
    api.modal(
      '手がかりの分類',
      '<p>' +
        esc(summary(id)) +
        '</p><div class="choices single">' +
        categories
          .map(
            (s, i) =>
              '<button class="choice" data-type="' + i + '" ' + checked(type, i) + '>' + s + '</button>',
          )
          .join('') +
        '</div><button id="confirm-card" class="primary" ' +
        (type === undefined ? 'disabled' : '') +
        '>' +
        icon('plus', 17) +
        '証拠ボードに保存</button>',
      (el) => {
        el.querySelectorAll('[data-type]').forEach(
          (b) =>
            (b.onclick = () => {
              type = Number(b.dataset.type)
              el.querySelectorAll('[data-type]').forEach((x) =>
                x.setAttribute('aria-pressed', Number(x.dataset.type) === type),
              )
              el.querySelector('#confirm-card').disabled = false
            }),
        )
        el.querySelector('#confirm-card').onclick = () => {
          const found = d.cards.find((x) => x.id === id)
          if (found) found.type = type
          else d.cards.push({ id, type })
          api.close()
          redraw()
          api.sound()
          api.toast('証拠ボードに保存しました')
        }
      },
    )
  }
  function hints() {
    if (!d.hints) {
      d.hints = 1
      persist()
    }
    api.modal(
      '調査のヒント',
      '<ol class="hint-list">' +
        c.hints
          .slice(0, d.hints)
          .map((h) => '<li>' + esc(h) + '</li>')
          .join('') +
        '</ol>' +
        (d.hints < 3 ? '<button id="more-hint" class="secondary">次のヒントを見る</button>' : ''),
      (el) => {
        const b = el.querySelector('#more-hint')
        if (b)
          b.onclick = () => {
            d.hints++
            persist()
            hints()
          }
      },
    )
  }
  main.onclick = (e) => {
    const b = e.target.closest('[data-game]')
    if (!b || b.disabled) return
    const { game: k, id, tab } = b.dataset,
      n = Number(b.dataset.n)
    if (k === 'home') return api.home()
    if (k === 'first' || k === 'confidence' || k === 'verdict' || k === 'reason' || k === 'action') {
      d[k] = n
      redraw()
      main.querySelector('[data-game="' + k + '"][data-n="' + n + '"]')?.focus({ preventScroll: true })
      return
    }
    if (k === 'tab') return setTab(tab)
    if (k === 'begin') {
      d.stage = 'active'
      return setTab('investigate')
    }
    if (k === 'source' || k === 'tool') {
      if (k === 'source') {
        d.source = id
        d.tool = null
        if (!d.seen.includes(id)) d.seen.push(id)
      } else d.tool = id
      d.tab = 'investigate'
      redraw()
      if (innerWidth < 900)
        main.querySelector('.game-tabs').scrollIntoView({ block: 'start', behavior: 'instant' })
      return
    }
    if (k === 'hint') return hints()
    if (k === 'savecard') return openClass(id)
    if (k === 'move') {
      const j = n + Number(b.dataset.dir)
      ;[d.cards[n], d.cards[j]] = [d.cards[j], d.cards[n]]
      return redraw()
    }
    if (k === 'link') {
      const a = main.querySelector('#link-first').value,
        b = main.querySelector('#link-second').value
      if (a === b) return api.toast('異なるカードを2枚選ぼう')
      if (d.links.some((p) => p.includes(a) && p.includes(b))) return api.toast('すでにつながっているよ')
      d.links.push([a, b])
      return redraw()
    }
    if (k === 'unlink') {
      d.links.splice(n, 1)
      return redraw()
    }
    if (k === 'evidence') {
      d.evidence = d.evidence.includes(id) ? d.evidence.filter((x) => x !== id) : [...d.evidence, id]
      redraw()
      main.querySelector('[data-game="evidence"][data-id="' + id + '"]')?.focus({ preventScroll: true })
      return
    }
    if (k === 'to-action' || k === 'revise') {
      d.stage = k === 'to-action' ? 'action' : 'active'
      redraw()
      main.querySelector('.game-tabs').scrollIntoView({ behavior: 'instant' })
      return
    }
    if (k === 'finish') {
      const r = makeReport(c, d)
      d.stage = 'done'
      api.finish(c.id, r)
      redraw()
      api.sound()
      window.scrollTo({ top: 0, behavior: 'instant' })
      return
    }
    if (k === 'print') return window.print()
    if (k === 'retry') {
      d = newDraft(c.id)
      api.replaceDraft(c.id, d)
      redraw()
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
  }
  main.oninput = (e) => {
    if (e.target.id === 'reason-note') {
      d.note = e.target.value
      const preview = main.querySelector('#note-preview')
      preview.hidden = !d.note
      preview.innerHTML = noteHtml(d.note)
      persist()
    }
  }
  draw()
}
