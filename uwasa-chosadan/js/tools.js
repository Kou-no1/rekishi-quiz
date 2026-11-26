import { addReadings } from './reading.js';

const dataURL = new URL('../data/tools.json', import.meta.url);
const currentRender = new WeakMap();
let dataPromise;

export const toolNames = {
  photo: '写真を比べる', timeline: '時間を並べる', source: '引用元をたどる',
  graph: 'グラフを調べる', sort: '事実と意見を分ける', feed: 'おすすめを体験する'
};

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
function key(node, id) {
  node.dataset.toolControl = id;
  return node;
}
function button(label, id, activate, active = undefined) {
  const node = key(el('button', 'inv-btn', label), id);
  node.type = 'button';
  if (active !== undefined) node.setAttribute('aria-pressed', String(active));
  node.addEventListener('click', activate);
  return node;
}
function notice(text, success = false) {
  const node = el('p', success ? 'inv-note inv-ok' : 'inv-note', text);
  node.setAttribute('role', 'status');
  return node;
}
function num(value, min, max, fallback) {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}
function indexList(value, max) {
  return Array.isArray(value) ? [...new Set(value.filter(n => Number.isInteger(n) && n >= 0 && n < max))] : [];
}
function compareQuestion(root, data, state, set, ready) {
  const field = el('fieldset', 'inv-question');
  field.append(el('legend', '', data.question));
  const group = el('div', 'inv-options');
  data.answers.forEach((answer, i) => {
    const btn = button(answer, 'answer-' + i, () => {
      set({ answer: i, completed: state.completed || i === data.correct });
    }, state.answer === i);
    btn.disabled = !ready;
    group.append(btn);
  });
  field.append(group);
  if (!ready) field.append(el('p', 'inv-sub', data.unlock));
  if (Number.isInteger(state.answer)) {
    const correct = state.answer === data.correct;
    field.append(notice(correct ? data.feedback : 'もう一度、二つの資料のちがいを調べてみよう。選び直せるよ。', correct));
  }
  root.append(field);
}

export function photoEvidence(id) {
  const number = String(id).padStart(2, '0');
  return {
    src: new URL('../assets/tools/photo-' + number + '-post.jpg', import.meta.url).href,
    original: new URL('../assets/tools/photo-' + number + '.jpg', import.meta.url).href
  };
}
function photo(root, data, state, set, c) {
  const media = photoEvidence(c.id);
  const split = num(state.split, 0, 100, 100);
  const zoom = num(state.zoom, 1, 2, 1);
  const markers = Array.isArray(state.markers) ? state.markers.slice(0, 6).filter(p => Array.isArray(p) && p.every(Number.isFinite)) : [];
  const frame = el('div', 'inv-photo-frame');
  const scene = el('div', 'inv-photo-scene');
  scene.style.transform = 'scale(' + zoom + ')';
  const full = el('img', 'inv-photo');
  full.src = media.original;
  full.alt = data.originalAlt;
  const gauge = el('div', 'inv-gauge');
  if (data.measure && state.measure) {
    const m = data.measure;
    gauge.style.left = m.from + '%'; gauge.style.width = (m.to - m.from) + '%'; gauge.style.top = m.height + '%';
    gauge.setAttribute('aria-label', m.caption);
    for (let i = 0; i <= m.metres; i++) gauge.append(el('span', '', i + 'm'));
  } else gauge.hidden = true;
  const crop = el('img', 'inv-photo inv-crop');
  crop.src = media.src;
  crop.alt = data.postAlt;
  const seam = el('div', 'inv-seam');
  const [left, top, factor] = data.crop;
  const markerNodes = markers.map((point, i) => {
    const make = () => el('span', 'inv-marker', i + 1);
    return { point, original: make(), cropped: make() };
  });
  const showSplit = value => {
    const cut = 50 + (value - 50) / zoom;
    full.setAttribute('aria-hidden', String(value >= 100));
    crop.setAttribute('aria-hidden', String(value <= 0));
    crop.style.clipPath = 'inset(0 ' + (100 - cut) + '% 0 0)';
    seam.style.left = cut + '%';
    seam.hidden = value <= 0 || value >= 100;
    markerNodes.forEach(({ point: [x, y], original, cropped }) => {
      const cx = (x - left * 100) / factor, cy = (y - top * 100) / factor;
      original.hidden = x < cut;
      cropped.hidden = cx >= cut || cx < 0 || cx > 100 || cy < 0 || cy > 100;
      original.style.left = x + '%'; original.style.top = y + '%';
      cropped.style.left = cx + '%'; cropped.style.top = cy + '%';
    });
  };
  showSplit(split);
  scene.append(full, gauge, crop, seam);
  frame.append(scene);
  const addMarker = (x, y) => {
    if (markers.length >= 6) return;
    const sx = 50 + (x - 50) / zoom, sy = 50 + (y - 50) / zoom;
    const canonical = x < split ? [left * 100 + sx * factor, top * 100 + sy * factor] : [sx, sy];
    set({ markers: [...markers, canonical] });
  };
  markerNodes.forEach(({ original, cropped }) => scene.append(original, cropped));
  frame.addEventListener('click', e => {
    const rect = frame.getBoundingClientRect();
    addMarker(100 * (e.clientX - rect.left) / rect.width, 100 * (e.clientY - rect.top) / rect.height);
  });
  const rangeLabel = el('label', 'inv-slider');
  const captions = el('span', 'inv-split-caption');
  captions.append(el('span', '', '元画像'), el('span', '', '投稿画像'));
  const slider = key(el('input'), 'split');
  slider.type = 'range';
  slider.min = '0'; slider.max = '100'; slider.value = String(split);
  slider.setAttribute('aria-label', '元画像と投稿画像を比べる');
  function updateValue() {
    slider.setAttribute('aria-valuetext', '投稿画像 ' + slider.value + 'パーセント');
    showSplit(Number(slider.value));
  }
  updateValue();
  slider.addEventListener('input', updateValue);
  slider.addEventListener('change', () => set({ split: Number(slider.value), compared: state.compared || Number(slider.value) < 55 }));
  rangeLabel.append(captions, slider);
  const zoomBar = el('div', 'inv-controls');
  const zoomOut = button('縮小', 'zoom-out', () => set({ zoom: zoom - .25 }));
  const zoomIn = button('拡大', 'zoom-in', () => set({ zoom: zoom + .25 }));
  zoomOut.disabled = zoom <= 1; zoomIn.disabled = zoom >= 2;
  zoomBar.append(zoomOut, el('span', 'inv-measure', Math.round(zoom * 100) + '％'), zoomIn);
  const markerButton = button('中央に印をつける', 'mark', () => addMarker(50, 50));
  markerButton.disabled = markers.length >= 6;
  const undo = button('最後の印を消す', 'undo', () => set({ markers: markers.slice(0, -1) }));
  undo.disabled = markers.length === 0;
  const markerControls = el('div', 'inv-controls');
  markerControls.append(markerButton, undo);
  root.append(frame, rangeLabel, zoomBar, el('p', 'inv-sub', '写真をタップした場所にも印をつけられるよ（6個まで）。'), markerControls);
  if (data.measure) {
    root.append(button('元画像に記録の物差しを重ねる', 'measure', () => set({ measure: !state.measure, split: 0, compared: true }), Boolean(state.measure)));
    if (state.measure) root.append(el('p', 'inv-sub', data.measure.caption));
  }
  const metadataButton = button('撮影記録を' + (state.showMeta ? '閉じる' : '開く'), 'meta', () => set({ showMeta: !state.showMeta, metaRead: true }));
  metadataButton.setAttribute('aria-expanded', String(Boolean(state.showMeta)));
  root.append(metadataButton);
  if (state.showMeta) {
    const meta = el('dl', 'inv-meta');
    [['投稿の日時', c.initialPost.date], ['元画像の撮影日時', data.taken], ['撮影場所', data.place]].forEach(([dt, dd]) => {
      meta.append(el('dt', '', dt), el('dd', '', dd));
    });
    root.append(meta);
  }
  compareQuestion(root, data, state, set, state.compared && state.metaRead);
}

function timeline(root, data, state, set) {
  if (data.video) {
    const full = state.film === 'full';
    const controls = el('div', 'inv-controls');
    controls.append(button('投稿の7秒', 'video-post', () => set({ film: 'post' }), !full),
      button('前後の元映像', 'video-full', () => set({ film: 'full' }), full));
    const video = el('video', 'inv-film');
    const base = new URL('../assets/tools/', import.meta.url);
    video.src = new URL(full ? data.video.full : data.video.post, base);
    if (!full) video.poster = new URL(data.video.poster, base);
    video.controls = true; video.playsInline = true; video.muted = true; video.preload = 'metadata';
    video.setAttribute('aria-label', full ? '前後の場面を含む再現映像、字幕付き' : '投稿の7秒、字幕付き');
    const transcript = el('details', 'inv-transcript');
    transcript.append(el('summary', '', '映像の内容を文字で読む'), el('p', '', full ? data.video.fullText : data.video.postText));
    root.append(controls, video, el('p', 'inv-sub', full ? '撮影記録から、前後をふくむ3場面を再現した映像（無音・字幕付き）。' : '投稿の場面を再現した映像（無音・字幕付き）。'), transcript);
  }
  const count = data.events.length;
  const saved = indexList(state.order, count);
  const order = saved.length === count ? saved : Array.from({ length: count }, (_, i) => (i + 1) % count);
  const list = el('ol', 'inv-timeline');
  order.forEach((n, position) => {
    const row = el('li', 'inv-timeline-row');
    const copy = el('div', 'inv-event');
    copy.append(el('strong', '', data.events[n][0]), el('span', '', data.events[n][1]));
    const controls = el('div', 'inv-order-controls');
    [-1, 1].forEach(delta => {
      const label = delta < 0 ? '前へ' : '後へ';
      const target = position + delta;
      const move = button(label, 'event-' + n + '-' + delta, () => {
        const next = [...order];
        [next[position], next[target]] = [next[target], next[position]];
        set({ order: next, checked: false });
      });
      move.setAttribute('aria-label', data.events[n][1] + 'を' + label);
      move.disabled = target < 0 || target >= count;
      controls.append(move);
    });
    row.append(copy, controls);
    list.append(row);
  });
  const correct = order.every((n, i) => n === i);
  root.append(list, button('順番を確かめる', 'check-order', () => set({ checked: true, completed: state.completed || correct })));
  if (state.checked) root.append(notice(correct ? data.feedback : 'まだ順番が入れ替わっているよ。日付が同じなら時刻を比べよう。', correct));
}

function source(root, data, state, set) {
  const ids = data.nodes.map(n => n.id);
  const pick = ids.includes(state.pick) ? state.pick : data.start;
  const selected = data.nodes.find(n => n.id === pick);
  const traces = Array.isArray(state.traces) ? state.traces.filter(id => ids.includes(id)) : [];
  const trail = new Set([pick]);
  let walk = selected;
  while (walk.parent && !trail.has(walk.parent)) {
    trail.add(walk.parent);
    walk = data.nodes.find(n => n.id === walk.parent);
  }
  const scroll = el('div', 'inv-map-scroll');
  const map = el('div', 'inv-map');
  const maxCol = Math.max(...data.nodes.map(n => n.col));
  const rows = Math.max(...data.nodes.map(n => data.nodes.filter(other => other.col === n.col).length));
  map.style.height = (rows * 55 + 20) + 'px';
  const coords = new Map();
  data.nodes.forEach(node => {
    const colNodes = data.nodes.filter(n => n.col === node.col);
    coords.set(node.id, [12 + (76 * node.col / Math.max(maxCol, 1)), (colNodes.indexOf(node) + .5) * 100 / colNodes.length]);
  });
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  data.nodes.filter(n => n.parent).forEach(node => {
    const [x1, y1] = coords.get(node.id), [x2, y2] = coords.get(node.parent);
    const line = document.createElementNS(svg.namespaceURI, 'line');
    for (const [name, value] of Object.entries({ x1, y1, x2, y2 })) line.setAttribute(name, String(value));
    if (trail.has(node.id)) line.classList.add('inv-trail');
    svg.append(line);
  });
  map.append(svg);
  function visit(id, followed = false) {
    set({ pick: id, traces: followed ? [...new Set([...traces, pick])] : traces });
  }
  data.nodes.forEach(node => {
    const btn = button(node.label, 'node-' + node.id, () => visit(node.id), node.id === pick);
    const [x, y] = coords.get(node.id);
    btn.classList.add('inv-map-node');
    btn.style.left = x + '%'; btn.style.top = y + '%';
    map.append(btn);
  });
  scroll.append(map);
  const detail = el('div', 'inv-source');
  detail.append(el('strong', '', selected.label), el('p', '', selected.detail));
  if (selected.parent) {
    const parentLabel = data.nodes.find(n => n.id === selected.parent).label;
    detail.append(button('引用元「' + parentLabel + '」へ', 'follow', () => visit(selected.parent, true)));
  } else {
    detail.append(el('small', '', 'この記録に引用元の記載はありません。'));
  }
  root.append(el('p', 'inv-sub', '左にあるカードが元の記録。線で結ばれたカードを選んで読み比べよう。'), scroll, detail);
  compareQuestion(root, data, state, set, new Set(traces).size >= data.requiredTraces);
}

function graph(root, data, state, set) {
  const axis = state.axis === 'zoom' ? 'zoom' : 'full';
  const slice = state.slice === 'all' ? 'all' : 'excerpt';
  const unit = state.unit === 'percent' && data.denominator ? 'percent' : 'count';
  const panel = el('div', 'inv-graph-controls');
  function toggles(label, field, values, active) {
    const row = el('div', 'inv-controls');
    row.append(el('span', 'inv-control-label', label));
    values.forEach(([value, text]) => row.append(button(text, field + '-' + value, () => set({ [field]: value, ['changed_' + field]: Boolean(state['changed_' + field] || active !== value) }), value === active)));
    panel.append(row);
  }
  toggles('縦軸', 'axis', [['full', '0から'], ['zoom', '途中から']], axis);
  if (data.excerpt) toggles('表示する期間', 'slice', [['excerpt', '投稿の期間'], ['all', '全期間']], slice);
  if (data.denominator) toggles('単位', 'unit', [['count', '人数'], ['percent', '割合']], unit);
  const sample = button('調査の対象を' + (state.showSample ? '閉じる' : '開く'), 'sample', () => set({ showSample: !state.showSample, sampleRead: true }));
  sample.setAttribute('aria-expanded', String(Boolean(state.showSample)));
  const points = (data.excerpt && slice === 'excerpt') ? data.points.slice(...data.excerpt) : data.points;
  const unitLabel = unit === 'percent' ? '％' : data.unit;
  const lower = axis === 'zoom' ? data.lower : 0, upper = data.upper;
  const chart = el('figure', 'inv-figure');
  chart.append(el('figcaption', '', data.title + '（' + unitLabel + '）'));
  const plot = el('div', 'inv-plot');
  const ticks = el('div', 'inv-axis');
  const bars = el('div', 'inv-bars');
  [upper, (upper + lower) / 2, lower].forEach(t => ticks.append(el('span', '', Number(t.toFixed(1)))));
  points.forEach(([label, raw]) => {
    const value = unit === 'percent' ? raw * 100 / data.denominator : raw;
    const column = el('div', 'inv-column');
    const bar = el('span', 'inv-bar');
    bar.style.height = Math.max(0, Math.min(100, (value - lower) * 100 / (upper - lower))) + '%';
    bar.setAttribute('aria-hidden', 'true');
    column.append(bar, el('b', 'inv-bar-value', value + unitLabel), el('span', 'inv-bar-label', label));
    bars.append(column);
  });
  plot.append(ticks, bars);
  chart.append(plot);
  if (lower) chart.append(el('p', 'inv-sub', '縦軸は ' + lower + unitLabel + ' から。軸の範囲より小さい値は棒に表示されません。'));
  root.append(panel, chart, sample);
  if (state.showSample) root.append(el('p', 'inv-source', data.sample));
  const compared = data.excerpt ? state.changed_slice : state.changed_axis || state.changed_unit;
  compareQuestion(root, data, state, set, state.sampleRead && compared);
}

const sortLabels = ['事実', '意見', '予想・推測'];
function sort(root, data, state, set) {
  const values = Array.isArray(state.values) ? state.values : [];
  data.cards.forEach((item, i) => {
    const group = el('fieldset', 'inv-sort-card');
    group.append(el('legend', '', item.text));
    const options = el('div', 'inv-controls');
    sortLabels.forEach((label, n) => options.append(button(label, 'sort-' + i + '-' + n, () => {
      const next = [...values]; next[i] = n;
      set({ values: next, checked: false });
    }, values[i] === n)));
    group.append(options);
    if (state.checked) group.append(notice(values[i] === item.type ? item.why : item.hint, values[i] === item.type));
    root.append(group);
  });
  const correct = data.cards.every((card, i) => values[i] === card.type);
  const check = button('仕分けを確かめる', 'check-sort', () => set({ checked: true, completed: state.completed || correct }));
  check.disabled = !data.cards.every((_, i) => [0, 1, 2].includes(values[i]));
  root.append(check);
  if (state.checked && correct) root.append(notice(data.feedback, true));
}

function feed(root, data, state, set) {
  const history = indexList(state.tapped, data.posts.length);
  const count = tag => history.filter(id => data.posts[id].tag === tag).length;
  const balance = Math.min(4, Math.max(0, 2 + count(0) - count(1)));
  const personal = state.view !== 'all';
  const indices = data.posts.map((_, i) => i);
  const grouped = [0, 1].map(tag => indices.filter(i => data.posts[i].tag === tag)
    .sort((a, b) => Number(history.includes(a)) - Number(history.includes(b))));
  const shown = personal ? [...grouped[0].slice(0, balance), ...grouped[1].slice(0, 4 - balance)].sort((a, b) => a - b) : indices;
  const nav = el('div', 'inv-controls');
  nav.append(button('自分のおすすめ', 'personal', () => set({ view: 'personal' }), personal),
    button('町の全投稿', 'all', () => set({ view: 'all', compared: state.compared || history.length > 0 && balance !== 2 }), !personal));
  root.append(nav);
  const dist = [0, 1].map(tag => shown.filter(i => data.posts[i].tag === tag).length);
  root.append(notice(data.tags[0] + ' ' + dist[0] + '件 ／ ' + data.tags[1] + ' ' + dist[1] + '件'));
  const list = el('ul', 'inv-feed');
  shown.forEach(i => {
    const post = data.posts[i];
    const card = el('li', 'inv-feed-item');
    card.append(el('small', '', data.tags[post.tag]), el('p', '', post.text));
    const picked = history.includes(i);
    card.append(button(picked ? '気になるを取り消す' : 'この投稿が気になる', 'tap-' + i,
      () => set({ tapped: picked ? history.filter(id => id !== i) : [...history, i], view: 'personal' }), picked));
    list.append(card);
  });
  root.append(list);
  compareQuestion(root, data, state, set, state.compared);
}

const views = { photo, timeline, source, graph, sort, feed };
export async function renderTool(container, caseData, kind, state = {}, onChange = () => {}) {
  const token = Symbol();
  currentRender.set(container, token);
  let datasets;
  try {
    dataPromise ??= fetch(dataURL).then(response => {
      if (!response.ok) throw new Error(String(response.status));
      return response.json();
    }).catch(error => { dataPromise = undefined; throw error; });
    datasets = await dataPromise;
  } catch {
    if (currentRender.get(container) !== token) return;
    container.replaceChildren(notice('資料を読み込めませんでした。'), button('もう一度読み込む', 'retry', () => renderTool(container, caseData, kind, state, onChange)));
    return;
  }
  if (currentRender.get(container) !== token) return;
  const data = datasets[caseData.id]?.[kind];
  if (!data || !views[kind]) {
    container.replaceChildren(notice('この事件には、この種類の資料はありません。'));
    return;
  }
  let local = state && typeof state === 'object' ? { ...state } : {};
  function draw() {
    const focus = container.contains(document.activeElement) && document.activeElement.dataset.toolControl;
    const view = el('section', 'inv-tool');
    view.setAttribute('aria-label', toolNames[kind]);
    view.append(el('p', 'inv-task', data.prompt));
    views[kind](view, data, local, patch => {
      local = { ...local, ...patch };
      draw();
      onChange({ ...local });
    }, caseData);
    container.replaceChildren(view);
    addReadings(view);
    if (focus) {
      const next = [...view.querySelectorAll('[data-tool-control]')].find(node => node.dataset.toolControl === focus);
      if (next && !next.disabled) next.focus({ preventScroll: true });
      else if (next) next.parentElement.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
      else if (focus === 'follow') view.querySelector('.inv-map-node[aria-pressed="true"]')?.focus({ preventScroll: true });
      else if (focus.startsWith('tap-')) view.querySelector('[data-tool-control="personal"]')?.focus({ preventScroll: true });
    }
  }
  draw();
}
