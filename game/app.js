(() => {
  'use strict';
  const C = Rekishi,
    { esc: E, icon: I, stampIcon } = RUI;
  const root = document.getElementById('app'),
    note = document.getElementById('announce');
  const navItems = [
    ['home', 'home', 'ホーム'],
    ['setup', 'compass', 'クイズ'],
    ['people', 'book', '人物図鑑'],
    ['stamps', 'stamp', '収集帳'],
    ['profile', 'person', '探究員'],
  ];
  const current = () => {
    const d = C.load();
    return d.profiles[d.active];
  };
  const avatar = (p) => './game/art/avatar-' + (p.hair * 3 + p.color) + '.webp';
  const typeNames = {
    choice: '四択・三択',
    source: '史料を読む',
    compare: '史料を比べる',
    order: '並べ替え',
  };
  const activeTitle = (p) =>
    C.titles.find((t) => t.id === p.title)?.name ||
    (p.title === 'legacy' ? p.legacyTitle : '') ||
    '探究員';
  const h = (name, body, more = '') =>
    '<div class="section-head"><h2>' + name + '</h2>' + more + '</div>' + body;
  const link = (route, label, ico) =>
    '<a class="textlink" href="#' + route + '">' + label + I(ico || 'chev', 15) + '</a>';
  const chip = (text, on, action, val) =>
    '<button class="chip' +
    (on ? ' on' : '') +
    '" aria-pressed="' +
    !!on +
    '" data-act="' +
    action +
    '" data-val="' +
    E(val) +
    '">' +
    E(text) +
    '</button>';
  const readerName = (f) =>
    E(f.name) + (current().ruby ? ' <small class="reading">' + E(f.reading) + '</small>' : '');
  function figureImage(id, cls = '', alt = '', full = false) {
    const art = C.figureArt(id, full);
    if (!art) return '';
    if (art.cell === undefined) {
      return (
        '<img loading="lazy" decoding="async" class="' +
        E(cls) +
        '" src="' +
        art.src +
        '" alt="' +
        E(alt) +
        '">'
      );
    }
    const access = alt ? 'role="img" aria-label="' + E(alt) + '"' : 'aria-hidden="true"';
    const x = (art.cell % 3) * 50,
      y = Math.floor(art.cell / 3) * 50;
    return (
      '<span ' +
      access +
      ' class="art-cell ' +
      E(cls) +
      '" style="background-image:url(' +
      art.src +
      ');background-position:' +
      x +
      '% ' +
      y +
      '%"></span>'
    );
  }
  const label = (t) => '<span class="tag">' + E(t) + '</span>';
  const count = (n) => new Intl.NumberFormat('ja-JP').format(n);
  const speak = (t) => {
    note.textContent = t;
  };
  const localDay = () =>
    new Intl.DateTimeFormat('ja-JP', {
      timeZone: 'Asia/Tokyo',
      month: 'long',
      day: 'numeric',
      weekday: 'short',
    }).format(new Date());
  let prefs = { eras: [], tier: 0, scope: C.allScope, amount: 5, mode: 'bank', person: 0 };
  let dict = { era: 'すべて', filter: 'すべて', query: '' },
    filterStamp = 'すべて',
    round = null,
    busy = false,
    timerId = 0;
  const sessionKey = 'rekishi.round.v2';
  try {
    round = JSON.parse(sessionStorage.getItem(sessionKey));
  } catch {}
  if (round && (!Array.isArray(round.queue) || round.profile !== C.load().active)) round = null;
  const persistRound = () => {
    try {
      if (round) sessionStorage.setItem(sessionKey, JSON.stringify(round));
      else sessionStorage.removeItem(sessionKey);
    } catch {}
  };
  const nav = (s) => {
    if (location.hash === '#' + s) render();
    else location.hash = s;
  };
  const route = () => decodeURIComponentSafe(location.hash.slice(1)) || 'home';
  function decodeURIComponentSafe(value) {
    try {
      return decodeURIComponent(value);
    } catch {
      return '';
    }
  }
  const navBar = (where) =>
    navItems
      .map(
        ([id, ico, text]) =>
          '<a href="#' +
          id +
          '" class="' +
          (id === where ? 'active' : '') +
          '" ' +
          (id === where ? 'aria-current="page"' : '') +
          '>' +
          I(ico, 20) +
          '<span>' +
          text +
          '</span></a>'
      )
      .join('');
  function shell(main, where, title = '') {
    const p = current(),
      sel = where === 'person' ? 'people' : where;
    return (
      '<div class="layout"><aside class="rail"><a class="brand" href="#home"><img src="./game/art/mark.svg" alt=""><span>歴史探究手帳<small>れきし人物クイズ</small></span></a><nav aria-label="メインメニュー">' +
      navBar(sel) +
      '</nav><a href="#profile" class="rail-profile"><img src="' +
      avatar(p) +
      '" alt=""><div><b>' +
      E(p.name) +
      '</b><small>レベル ' +
      C.getLevel(p.xp) +
      '</small></div></a></aside><div class="work"><header class="top"><a class="top-brand" href="#home"><img src="./game/art/mark.svg" alt="">歴史探究手帳</a><span class="crumb">' +
      (title || 'れきし人物クイズ') +
      '</span><div class="tools"><button class="iconbtn" data-act="sound" aria-label="効果音を' +
      (p.muted ? 'オン' : 'オフ') +
      'にする" title="効果音">' +
      I(p.muted ? 'mute' : 'volume') +
      '</button><a class="top-avatar" href="#profile" aria-label="探究員の設定"><img src="' +
      avatar(p) +
      '" alt=""></a></div></header><main id="main" tabindex="-1">' +
      main +
      '</main></div></div><nav class="bottomnav" aria-label="モバイルメニュー">' +
      navBar(sel) +
      '</nav>'
    );
  }
  const head = (title, desc = '') =>
    '<div class="pagehead"><h1>' + title + '</h1>' + (desc ? '<p>' + desc + '</p>' : '') + '</div>';
  function xpBar(p) {
    const l = C.getLevel(p.xp),
      from = C.requiredXP(l),
      to = C.requiredXP(l + 1);
    return (
      '<div class="xp-numbers"><b>Lv. ' +
      l +
      '</b><span>次まで ' +
      count(to - p.xp) +
      ' XP</span></div><progress class="xp" value="' +
      (p.xp - from) +
      '" max="' +
      (to - from) +
      '" aria-label="次のレベルまでの進み具合"></progress>'
    );
  }
  function personTile(f, p) {
    return (
      '<a class="person-card" href="#person/' +
      f.id +
      '"><div class="portrait">' +
      figureImage(f.id) +
      (p.collected.includes(f.id)
        ? '<i aria-label="図鑑登録済み">' + I('check', 13) + '</i>'
        : '') +
      '</div><span class="era-label">' +
      E(f.era) +
      '</span><strong>' +
      E(f.name) +
      '</strong>' +
      (p.ruby ? '<small>' + E(f.reading) + '</small>' : '') +
      '</a>'
    );
  }
  function home() {
    const p = current(),
      s = C.stats(p);
    const feature = [20, 10, 86, 112].map((id) => C.people.get(id)).filter(Boolean);
    const next = C.titles.find((t) => !p.titles.includes(t.id));
    const resume =
      round && !round.finished
        ? '<button class="resume" data-act="resume">' +
          I('again') +
          ' 前回の続き（' +
          round.results.length +
          '問回答）' +
          I('arrow') +
          '</button>'
        : '';
    const hero =
      '<div class="hero"><div class="hero-body"><div class="date">' +
      I('sun', 15) +
      localDay() +
      '</div><h1>きょうの<span>5</span>問</h1><p>人物と出会う、今日の歴史クイズ。</p><button class="primary" data-act="daily">探究をはじめる ' +
      I('arrow', 17) +
      '</button></div></div>';
    const shortcuts =
      '<div class="modes"><a href="#setup" class="mode"><i class="mint">' +
      I('compass', 25) +
      '</i><div><b>条件を選ぶ</b><small>時代・難易度を指定</small></div>' +
      I('chev', 16) +
      '</a><button data-act="review" class="mode"><i class="coral">' +
      I('again', 25) +
      '</i><div><b>まちがい直し</b><small>復習できる問題 ' +
      s.wrong +
      '問</small></div>' +
      I('chev', 16) +
      '</button><button data-act="sprint" class="mode"><i class="gold">' +
      I('clock', 25) +
      '</i><div><b>60秒チャレンジ</b><small>短い一問一答に挑戦</small></div>' +
      I('chev', 16) +
      '</button></div>';
    const profile =
      '<article class="paper status"><div class="smallhead">' +
      I('person', 17) +
      'わたしの探究手帳</div><div class="identity"><img src="' +
      avatar(p) +
      '" alt=""><div><small>' +
      E(activeTitle(p)) +
      '</small><h3>' +
      E(p.name) +
      '</h3></div></div>' +
      xpBar(p) +
      '<dl class="numbers"><div><dt>出会った人物</dt><dd>' +
      p.collected.length +
      '<small> / ' +
      C.figures.length +
      '人</small></dd></div><div><dt>集めた印</dt><dd>' +
      p.stamps.length +
      '<small> / ' +
      C.stamps.length +
      '枚</small></dd></div></dl>' +
      link('profile', '探究員をみる') +
      '</article>';
    const goal =
      '<article class="paper goal"><i class="gold">' +
      I('trophy', 23) +
      '</i><div><small>' +
      (next ? '次の称号' : '最高称号') +
      '</small><b>' +
      E((next || C.titles.at(-1)).name) +
      '</b><p>' +
      E(next?.hint || 'すべての称号を獲得しました') +
      '</p></div></article>';
    return shell(
      resume +
        '<div class="homegrid"><div>' +
        hero +
        '<button type="button" class="mb-share" data-share-url="https://manabitane.jp/rekishi-quiz/" data-share-title="れきし人物クイズ" data-share-kind="material" hidden>この教材を共有</button>' +
        h('クイズを選ぶ', shortcuts) +
        h('テーマ別の探究', courseCards()) +
        h(
          '注目の人物',
          '<div class="peoplegrid featured">' +
            feature.map((f) => personTile(f, p)).join('') +
            '</div>',
          link('people', '図鑑へ')
        ) +
        '</div><div class="home-aside">' +
        profile +
        goal +
        '<article class="paper census"><b>問題の収録数</b><p><strong>' +
        count(C.questions.length) +
        '</strong> 問<span>／ ' +
        C.eras.length +
        '時代</span></p></article></div></div>',
      'home',
      'ホーム'
    );
  }
  const courseTiers = new Map();
  function courseCards() {
    return (
      '<div class="course-grid">' +
      Array.from(
        C.courses.values(),
        (c) =>
          '<a class="course-card ' +
          c.id +
          '" href="#course/' +
          c.id +
          '"><div><small>' +
          (c.id === 'hanawa' ? '本庄・児玉' : '全国の武将') +
          '</small><h3>' +
          E(c.title) +
          '</h3><span>' +
          c.questions.length +
          '問 ' +
          I('chev', 13) +
          '</span></div>' +
          '<div class="course-faces" aria-hidden="true">' +
          c.cover.map((id) => figureImage(id, 'course-face')).join('') +
          '</div></a>'
      ).join('') +
      '</div>'
    );
  }
  function coursePage(key) {
    const c = C.courses.get(key);
    if (!c) return setup();
    const p = current(),
      tier = courseTiers.get(key) || 0;
    const pool = c.questions.filter((q) => !tier || q.difficulty === tier);
    const cleared = c.questions.filter((q) => p.records[q.id]?.correctAt).length;
    const lengths = [...new Set([5, 10, pool.length].filter((n) => n > 0 && n <= pool.length))];
    const buttons = lengths
      .map(
        (n, i) =>
          '<button class="' +
          (i === 0 ? 'primary' : 'outline') +
          '" data-act="course-start" data-val="' +
          n +
          '">' +
          (n === pool.length ? '全' : '') +
          n +
          '問に挑戦 ' +
          I('arrow', 15) +
          '</button>'
      )
      .join('');
    const settings =
      '<div class="paper settings course-play">' +
      block('難易度', C.levels.map((v, i) => chip(v, tier === i, 'course-level', i)).join('')) +
      '<div class="course-start"><b>' +
      pool.length +
      '問が対象</b><div class="end-actions">' +
      buttons +
      '</div></div></div>';
    const roster = c.figures.map((id) => personTile(C.people.get(id), p)).join('');
    return shell(
      '<a class="textlink" href="#home">' +
        I('back', 15) +
        ' ホーム</a>' +
        '<section class="course-intro ' +
        key +
        '"><div><h1>' +
        E(c.title) +
        '</h1><p>' +
        E(c.introduction) +
        '</p>' +
        '<small>正解した問題　' +
        cleared +
        ' / ' +
        c.questions.length +
        '問</small>' +
        '<progress aria-label="このコースで正解した問題" value="' +
        cleared +
        '" max="' +
        c.questions.length +
        '"></progress></div>' +
        '<div class="course-portraits" aria-hidden="true">' +
        c.cover.map((id) => figureImage(id, 'course-face')).join('') +
        '</div></section>' +
        settings +
        h(
          key === 'hanawa' ? '人物カード' : '登場する武将',
          '<div class="peoplegrid course-roster">' + roster + '</div>'
        ),
      'setup',
      c.title
    );
  }
  function filterPool(f = prefs) {
    return C.questions.filter(
      (q) =>
        (!f.person || q.people.includes(f.person)) &&
        (!f.eras.length || f.eras.includes(q.era)) &&
        (!f.tier || q.difficulty === f.tier) &&
        (f.scope === C.allScope || (q.people.length > 0 && q.people.every((id) => id <= f.scope)))
    );
  }
  function legacyPool(f = prefs) {
    return C.figures.filter(
      (p) =>
        (!f.person || f.person === p.id) &&
        (!f.eras.length || f.eras.includes(p.era)) &&
        p.id <= f.scope
    );
  }
  function block(title, body) {
    return (
      '<fieldset><legend>' + title + '</legend><div class="chips">' + body + '</div></fieldset>'
    );
  }
  function setup() {
    const f = prefs,
      isBank = f.mode === 'bank',
      pool = isBank ? filterPool() : legacyPool();
    const who = f.person ? C.people.get(f.person) : null;
    const form =
      '<div class="paper settings">' +
      (who
        ? '<div class="selection">人物指定　<b>' +
          E(who.name) +
          '</b>' +
          chip('解除', false, 'set-person', 0) +
          '</div>'
        : '') +
      block(
        '出題形式',
        [
          ['bank', '探究クイズ'],
          ['whoDid', '人物 → 業績'],
          ['whoIs', '業績 → 人物'],
          ['mix', '人物と業績ミックス'],
        ]
          .map(([v, t]) => chip(t, v === f.mode, 'set-mode', v))
          .join('')
      ) +
      block(
        '人物の範囲',
        [
          [C.allScope, 'すべての人物'],
          [42, '小6基本・42人'],
          [56, '小学＋α・56人'],
          [74, '旧版全員・74人'],
        ]
          .map(([v, t]) => chip(t, f.scope === v, 'set-scope', v))
          .join('')
      ) +
      block(
        '時代',
        ['すべて', ...C.eras]
          .map((v) => chip(v, v === 'すべて' ? !f.eras.length : f.eras.includes(v), 'set-era', v))
          .join('')
      ) +
      (isBank
        ? block('難易度', C.levels.map((v, i) => chip(v, f.tier === i, 'set-tier', i)).join(''))
        : '') +
      block(
        '問題数',
        [
          [5, '5問'],
          [10, '10問'],
          [9999, '全問'],
        ]
          .map(([v, t]) => chip(t, f.amount === v, 'set-amount', v))
          .join('')
      ) +
      '<div class="startrow"><div><b>' +
      pool.length +
      (isBank ? '問' : '人') +
      'が対象</b><small>' +
      (pool.length
        ? '今回の出題は ' + Math.min(f.amount, pool.length) + '問'
        : '時代・難易度・人物の条件を広げてください') +
      '</small></div><button class="primary" data-act="start" ' +
      (!pool.length ? 'disabled' : '') +
      '>この条件ではじめる ' +
      I('arrow', 16) +
      '</button></div></div>';
    return shell(
      head('クイズを選ぶ', '好きな時代、学んだ範囲、問いの難しさを組み合わせられます。') +
        courseCards() +
        form,
      'setup',
      'クイズ'
    );
  }
  function peopleList() {
    const p = current(),
      s = dict.query.trim(),
      normalized = (x) =>
        x
          .normalize('NFKC')
          .toLowerCase()
          .replace(/\s/g, '')
          .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96));
    const found = C.figures.filter(
      (f) =>
        (dict.era === 'すべて' || f.era === dict.era) &&
        (dict.filter === 'すべて' || p.collected.includes(f.id)) &&
        normalized(f.name + f.reading).includes(normalized(s))
    );
    return (
      '<p class="countnote">' +
      found.length +
      '人を表示</p><div class="peoplegrid">' +
      found.map((f) => personTile(f, p)).join('') +
      '</div>' +
      (!found.length ? '<p class="empty">条件に合う人物がいません。</p>' : '')
    );
  }
  function peoplePage() {
    return shell(
      head(
        '人物図鑑',
        C.figures.length + '人の足跡をたどる。人物カードから、その人の問題に挑戦できます。'
      ) +
        '<div class="dict-tools"><label class="search">' +
        I('search') +
        '<input id="find-person" type="search" value="' +
        E(dict.query) +
        '" placeholder="名前・よみがなで検索" aria-label="人物検索"></label><label>時代 <select id="dict-era">' +
        ['すべて', ...C.eras]
          .map((v) => '<option ' + (v === dict.era ? 'selected' : '') + '>' + v + '</option>')
          .join('') +
        '</select></label></div><div class="chips">' +
        ['すべて', '登録済み'].map((v) => chip(v, dict.filter === v, 'dict-filter', v)).join('') +
        '</div><div id="people-results">' +
        peopleList() +
        '</div>',
      'people',
      '人物図鑑'
    );
  }
  function folio(f) {
    return figureImage(f.id, 'folio', f.name + 'の人物イラスト', true);
  }
  function detail(id) {
    const f = C.people.get(+id),
      p = current();
    if (!f) return peoplePage();
    const qs = C.questions.filter((q) => q.people.includes(f.id));
    const related = new Set(qs.flatMap((q) => q.people).filter((x) => x !== f.id));
    for (const n of C.figures.filter((n) => n.era === f.era && n.id !== f.id)) related.add(n.id);
    return shell(
      '<a href="#people" class="textlink">' +
        I('back', 15) +
        ' 人物図鑑</a><div class="person-detail paper"><div class="bigportrait">' +
        '<button class="art-open" data-act="view-folio" data-val="' +
        f.id +
        '" aria-label="' +
        E(f.name) +
        'のイラストを大きく見る">' +
        folio(f) +
        '</button>' +
        '<small>創作人物画　ちゃっぴー（ChatGPT）</small></div><div>' +
        label(f.era) +
        '<h1>' +
        readerName(f) +
        '</h1><p class="person-deed">' +
        E(f.brief) +
        '</p><p>' +
        E(f.bio) +
        '</p><p class="countnote">' +
        (p.collected.includes(f.id) ? '図鑑に登録済み' : '関連問題に正解すると図鑑に登録') +
        ' ・ 関連問題 ' +
        qs.length +
        '問</p><button class="primary" data-act="person-quiz" data-val="' +
        f.id +
        '">この人物に挑戦 ' +
        I('arrow', 16) +
        '</button>' +
        (f.id === 96
          ? link(
              'course/hanawa',
              '塙保己一の全' + C.courses.get('hanawa').questions.length + '問へ'
            )
          : C.courses.get('sengoku').figures.includes(f.id)
            ? link('course/sengoku', '戦国武将列伝へ')
            : '') +
        '</div></div>' +
        h(
          'つながりのある人物',
          '<div class="peoplegrid featured">' +
            [...related]
              .slice(0, 4)
              .map((i) => personTile(C.people.get(i), p))
              .join('') +
            '</div>'
        ),
      'person',
      '人物図鑑'
    );
  }
  function stampPage() {
    const p = current(),
      s = C.stats(p);
    const cards = C.stamps
      .filter((x) => filterStamp === 'すべて' || x.group === filterStamp)
      .map((x) => {
        const has = p.stamps.includes(x.id),
          n = Math.min(x.goal, C.stampProgress(x, p, s));
        const linked = x.people?.map((id) => C.people.get(id).name).join('・') || x.era + '時代';
        return (
          '<article class="sealcard ' +
          (has ? 'owned' : '') +
          '"><div class="seal-art">' +
          stampIcon(x.mark) +
          '</div><div><small>' +
          x.group +
          '</small><h3>' +
          x.name +
          '</h3><p>' +
          x.about +
          '</p><small>' +
          E(linked) +
          'に関する ' +
          n +
          ' / ' +
          x.goal +
          '問</small>' +
          (x.url
            ? '<a class="citation" href="' +
              x.url +
              '" target="_blank" rel="noopener">家紋の典拠 ' +
              I('external', 12) +
              '</a>'
            : '') +
          (has
            ? '<button class="chip" data-act="wear-stamp" data-val="' +
              x.id +
              '">' +
              (p.coverStamp === x.id ? '表紙に装着中' : '表紙に飾る') +
              '</button>'
            : '<button class="textlink" data-act="stamp-quiz" data-val="' +
              x.id +
              '">関連問題に挑戦 ' +
              I('chev', 13) +
              '</button>') +
          '</div></article>'
        );
      })
      .join('');
    return shell(
      head('印の収集帳', '人物・時代にまつわる問題に正解して、家紋と創作の記念印を集めよう。') +
        '<div class="chips">' +
        ['すべて', '家紋', '創作の記念印']
          .map((v) => chip(v, v === filterStamp, 'stamp-filter', v))
          .join('') +
        '</div><div class="sealgrid">' +
        cards +
        '</div>',
      'stamps',
      '収集帳'
    );
  }
  function profilePage() {
    const d = C.load(),
      p = current(),
      l = C.getLevel(p.xp),
      seal = C.stamps.find((s) => s.id === p.coverStamp),
      equipped = C.gear.find((g) => g.id === p.equipment);
    const cover =
      '<div class="profile-cover"><div class="player-art"><img src="' +
      avatar(p) +
      '" alt="自分の探究員">' +
      (equipped?.id !== 'none'
        ? '<span title="' + E(equipped.name) + '">' + I(equipped.icon) + '</span>'
        : '') +
      '</div><div class="player-data"><small>' +
      E(activeTitle(p)) +
      '</small><h2>' +
      E(p.name) +
      '</h2>' +
      xpBar(p) +
      '<p>' +
      count(p.xp) +
      ' XP 獲得</p></div>' +
      (seal
        ? '<div class="wornseal" title="' + seal.name + '">' + stampIcon(seal.mark) + '</div>'
        : '') +
      '</div>';
    const nameField =
      '<form id="rename"><label>探究員の名前<input name="name" required maxlength="18" value="' +
      E(p.name) +
      '" autocomplete="off"></label><button class="chip" type="submit">名前を保存</button></form>';
    const equip = C.gear
      .map(
        (g) =>
          '<button class="chip' +
          (p.equipment === g.id ? ' on' : '') +
          '" data-act="gear" data-val="' +
          g.id +
          '" ' +
          (l < g.level ? 'disabled' : '') +
          '>' +
          I(l < g.level ? 'lock' : g.icon, 14) +
          E(g.name) +
          (l < g.level ? ' · Lv.' + g.level : '') +
          '</button>'
      )
      .join('');
    const titles = C.titles
      .map(
        (t) =>
          '<div class="title-row"><i>' +
          I(p.titles.includes(t.id) ? 'trophy' : 'lock') +
          '</i><div><b>' +
          t.name +
          '</b><small>' +
          t.hint +
          '</small></div>' +
          (p.titles.includes(t.id)
            ? chip(p.title === t.id ? '装着中' : '名乗る', p.title === t.id, 'wear-title', t.id)
            : '') +
          '</div>'
      )
      .join('');
    const profileSelection =
      '<form id="switch-profile"><label>使う探究手帳<select id="switcher">' +
      Object.entries(d.profiles)
        .map(
          ([id, u]) =>
            '<option value="' +
            E(id) +
            '" ' +
            (id === d.active ? 'selected' : '') +
            '>' +
            E(u.name) +
            '</option>'
        )
        .join('') +
      '</select></label></form><form id="new-profile"><label>別の探究員を追加<input name="name" maxlength="18" required placeholder="新しい探究員の名前" autocomplete="off"></label><button class="chip" type="submit">追加</button></form>';
    return shell(
      head('わたしの探究員') +
        cover +
        '<div class="profilegrid"><div>' +
        h(
          '身じたく',
          '<div class="paper settings">' +
            nameField +
            block(
              '髪型',
              ['ショート', 'ボブ', 'くせ毛・眼鏡']
                .map((v, i) => chip(v, p.hair === i, 'hair', i))
                .join('')
            ) +
            block(
              '上着の色',
              ['藍', '茜', '若草'].map((v, i) => chip(v, p.color === i, 'color', i)).join('')
            ) +
            block('装備', equip) +
            '</div>'
        ) +
        h(
          '端末の設定',
          '<div class="paper settings">' +
            block(
              '人物名のよみがな',
              [chip('表示', p.ruby, 'ruby', 1), chip('かくす', !p.ruby, 'ruby', 0)].join('')
            ) +
            profileSelection +
            '<small class="countnote">' +
            (C.isDurable()
              ? '記録はこのブラウザに保存されます。'
              : 'このブラウザでは記録を保存できません。画面を閉じると今回の記録が消えます。') +
            '</small></div>'
        ) +
        '</div><div>' +
        h(
          '称号',
          '<div class="paper title-list">' +
            titles +
            (p.legacyTitle
              ? '<div class="title-row"><div><b>' +
                E(p.legacyTitle) +
                '</b><small>旧版の記念称号</small></div>' +
                chip(
                  p.title === 'legacy' ? '装着中' : '名乗る',
                  p.title === 'legacy',
                  'wear-title',
                  'legacy'
                ) +
                '</div>'
              : '') +
            '</div>'
        ) +
        '</div></div>',
      'profile',
      '探究員'
    );
  }
  const makeId = () =>
    globalThis.crypto?.randomUUID?.() ||
    Date.now().toString(36) + Math.random().toString(36).slice(2);
  const resolveQ = (key) => {
    if (key.startsWith('base:')) {
      const [, id, mode, scope] = key.split(':');
      return C.legacyQuestion(C.people.get(+id), mode, Number(scope) || C.allScope);
    }
    return C.bank.get(key);
  };
  function prepare() {
    if (!round || round.finished || round.current) return;
    let q = resolveQ(round.queue[round.idx]);
    if (!q) {
      finish();
      return;
    }
    let permutation = C.shuffle(q.options.map((_, i) => i));
    if (q.kind === 'order' && permutation.join() === q.answer.join())
      permutation.push(permutation.shift());
    round.current = { q, permutation, picked: [], receipt: null };
    persistRound();
  }
  function begin(keys, name, timed = false) {
    if (!keys.length) {
      showMessage('該当する問題がありません', '条件を変更すると出題できる問題が増えます。');
      return;
    }
    round = {
      id: makeId(),
      profile: C.load().active,
      name,
      queue: keys,
      idx: 0,
      results: [],
      initialLevel: C.getLevel(current().xp),
      finished: false,
      timed,
      endsAt: timed ? Date.now() + 60000 : 0,
      current: null,
    };
    round.combo = 0;
    round.bestCombo = 0;
    round.points = 0;
    prepare();
    nav('quiz');
  }
  function startFiltered() {
    if (prefs.mode === 'bank')
      begin(
        C.sample(filterPool(), prefs.amount, current()).map((q) => q.id),
        '条件別クイズ'
      );
    else {
      const fs = C.shuffle(legacyPool()).slice(0, prefs.amount);
      begin(
        fs.map(
          (f) =>
            'base:' +
            f.id +
            ':' +
            (prefs.mode === 'mix' ? (Math.random() < 0.5 ? 'whoDid' : 'whoIs') : prefs.mode) +
            ':' +
            prefs.scope
        ),
        '人物と業績'
      );
    }
  }
  async function daily() {
    const day = new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'Asia/Tokyo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
    const keys = await C.transaction((d) => {
      const p = d.profiles[d.active];
      if (
        p.daily?.day === day &&
        p.daily.keys.length === 5 &&
        p.daily.keys.every((id) => C.bank.has(id))
      )
        return p.daily.keys;
      const l = C.getLevel(p.xp),
        tier = l < 3 ? 1 : l < 7 ? 2 : 3;
      const keys = C.sample(
        C.questions.filter((q) => q.difficulty <= tier),
        5,
        p
      ).map((q) => q.id);
      p.daily = { day, keys };
      return keys;
    });
    begin(keys, 'きょうの5問');
  }
  function retryKey(k) {
    if (k.startsWith('base-'))
      return current().records[k]?.legacyKey || 'base:' + k.slice(5) + ':whoIs';
    return C.bank.has(k) ? k : null;
  }
  function review() {
    const arr = Object.entries(current().records)
      .filter(([, r]) => r.lastCorrect === false)
      .sort((a, b) => a[1].lastAt - b[1].lastAt)
      .map(([id]) => retryKey(id))
      .filter(Boolean);
    if (!arr.length) {
      showMessage('まちがい直しは0問です', '一度まちがえた問題は、ここからもう一度挑戦できます。');
      return;
    }
    begin(arr.slice(0, 10), 'まちがい直し');
  }
  function sprint() {
    begin(
      C.shuffle(
        C.questions.filter(
          (q) => q.kind === 'choice' && q.difficulty <= 2 && q.prompt.length <= 72 && !q.evidence
        )
      ).map((q) => q.id),
      '60秒チャレンジ',
      true
    );
  }
  function finish() {
    if (!round) return;
    round.finished = true;
    persistRound();
    clearInterval(timerId);
    nav('result');
  }
  function timer() {
    if (!round?.timed || round.finished || route() !== 'quiz') return;
    const sec = Math.max(0, Math.ceil((round.endsAt - Date.now()) / 1000));
    const node = document.querySelector('#clock');
    if (node) node.textContent = '残り ' + sec + ' 秒';
    if (!sec && !busy) finish();
  }
  const correctLabel = (q) =>
    q.kind === 'order' ? q.answer.map((i) => q.options[i]).join(' → ') : q.options[q.answer];
  const sourceLink = (q) => {
    const src = C.sources[q.source];
    return src && /^https?:\/\//.test(src[1])
      ? '<a class="citation" href="' +
          E(src[1]) +
          '" target="_blank" rel="noopener">出典　' +
          E(src[0]) +
          ' ' +
          I('external', 13) +
          '</a>'
      : '';
  };
  function evidenceCard(q, material) {
    if (!material) return '';
    const split =
      q.kind === 'compare'
        ? material.match(/^[\s　]*資料[ＡA][：:　\s]*(.+?)\n+資料[ＢB][：:　\s]*([\s\S]+)$/s)
        : null;
    const paragraph = (value) => E(value.trim()).replace(/\n/g, '<br>');
    const body = split
      ? '<div class="source-pair">' +
        ['A', 'B']
          .map(
            (letter, i) =>
              '<div><small>資料 ' + letter + '</small><p>' + paragraph(split[i + 1]) + '</p></div>'
          )
          .join('') +
        '</div>'
      : '<p>' + paragraph(material) + '</p>';
    return (
      '<div class="evidence"><b>' +
      I('book', 16) +
      ' ' +
      (q.source ? '資料メモ（教材用の要約・説明）' : '手がかり') +
      '</b>' +
      body +
      '</div>'
    );
  }
  function quiz() {
    if (!round || round.profile !== C.load().active) return setup();
    if (round.finished) return result();
    prepare();
    const c = round.current;
    if (!c) return home();
    const q = c.q,
      r = c.receipt,
      order = q.kind === 'order';
    const picks = c.permutation
      .map((v, i) => {
        const chosen = order ? c.picked.includes(v) : r?.selected === v;
        const cls =
          r && !order
            ? q.answer === v
              ? ' right'
              : chosen
                ? ' wrong'
                : ''
            : chosen
              ? ' picked'
              : '';
        return (
          '<button class="answer' +
          cls +
          '" data-act="' +
          (order ? 'order' : 'answer') +
          '" data-val="' +
          v +
          '" ' +
          (r ? 'disabled' : '') +
          '><span class="answer-key">' +
          (order && chosen ? c.picked.indexOf(v) + 1 : String.fromCharCode(65 + i)) +
          '</span>' +
          (q.optionPeople ? figureImage(q.optionPeople[v], 'choiceportrait') : '') +
          '<span>' +
          E(q.options[v]) +
          '</span>' +
          (r && !order && (q.answer === v || chosen)
            ? I(q.answer === v ? 'check' : 'close', 17)
            : '') +
          '</button>'
        );
      })
      .join('');
    const scoreMode = round.timed || q.id.startsWith('base-');
    const feedback = r
      ? '<div class="feedback ' +
        (r.correct ? 'correct' : 'incorrect') +
        '" id="feedback" tabindex="-1"><div class="feedback-title">' +
        I(r.correct ? 'check' : 'book') +
        '<b>' +
        (r.correct ? '正解！' : '答えをたしかめよう') +
        '</b><small>+' +
        r.gain +
        ' XP</small></div><p><b>答え　' +
        E(correctLabel(q)) +
        '</b></p><p>' +
        E(q.explanation) +
        '</p>' +
        sourceLink(q) +
        (r.newPeople.length
          ? '<p class="discovery">' +
            I('book', 15) +
            ' 図鑑に登録　' +
            r.newPeople.map((id) => E(C.people.get(id).name)).join('・') +
            '</p>'
          : '') +
        (scoreMode && round.combo >= 2
          ? '<p class="discovery">' +
            round.combo +
            '問連続正解！　今回のスコア ' +
            round.points +
            '点</p>'
          : '') +
        (r.earned.length
          ? '<p class="discovery">' +
            I('stamp', 15) +
            ' 新しく獲得　' +
            r.earned.map(E).join('・') +
            '</p>'
          : '') +
        '<button class="primary" data-act="next">' +
        (round.idx + 1 >= round.queue.length ? '結果を見る' : '次の問題へ') +
        ' ' +
        I('arrow', 16) +
        '</button></div>'
      : '';
    const raw = Array.isArray(q.evidence) ? q.evidence.join('\n') : q.evidence;
    const material = q.kind === 'compare' ? raw.replace(/\s*[／/]?\s*(資料[ＢB])/g, '\n$1') : raw;
    return shell(
      '<div class="quizwrap"><div class="quiztop"><button class="textlink" data-act="leave">' +
        I('back', 15) +
        ' 中断</button><strong>' +
        E(round.name) +
        '</strong><span>' +
        (round.timed
          ? '<b id="clock">残り ' +
            Math.max(0, Math.ceil((round.endsAt - Date.now()) / 1000)) +
            ' 秒</b>'
          : round.idx + 1 + ' / ' + round.queue.length + ' 問') +
        '</span></div><progress class="route-progress" max="' +
        round.queue.length +
        '" value="' +
        (round.idx + (r ? 1 : 0)) +
        '" aria-label="出題の進み具合"></progress><article class="paper question"><div class="question-meta">' +
        label(q.era) +
        label(C.levels[q.difficulty]) +
        label(typeNames[q.kind]) +
        '</div>' +
        (q.portrait ? figureImage(q.portrait, 'quizportrait') : '') +
        '<h1>' +
        E(q.prompt) +
        '</h1>' +
        evidenceCard(q, material) +
        (order
          ? '<p class="orderhelp">並べたい順にタップ。選んだ項目をもう一度押すと外せます。</p><div class="sequence">' +
            (c.picked.length
              ? c.picked
                  .map((v, i) => '<span>' + (i + 1) + '　' + E(q.options[v]) + '</span>')
                  .join('')
              : 'ここに選んだ順番が入ります') +
            '</div>'
          : '') +
        '<div class="answers">' +
        picks +
        '</div>' +
        (order && !r
          ? '<button class="primary" data-act="submit-order" ' +
            (c.picked.length !== q.options.length ? 'disabled' : '') +
            '>この順で答える</button>'
          : '') +
        feedback +
        '</article></div>',
      'quiz',
      'クイズ'
    );
  }
  async function answer(selected) {
    if (busy || !round || round.finished || round.current.receipt) return;
    if (round.timed && Date.now() >= round.endsAt) {
      finish();
      return;
    }
    const activeRound = round,
      c = round.current,
      q = c.q,
      token = round.id + '-' + round.idx;
    busy = true;
    let receipt;
    try {
      const correct =
        q.kind === 'order' ? selected.join() === q.answer.join() : selected === q.answer;
      receipt = await C.transaction((d) => {
        const p = d.profiles[activeRound.profile],
          existing = p.records[q.id];
        if (existing?.lastToken === token) return existing.lastReceipt;
        const result = { qid: q.id, selected, correct, ...C.record(p, q, correct) };
        if (q.id.startsWith('base-'))
          p.records[q.id].legacyKey = activeRound.queue[activeRound.idx];
        p.records[q.id].lastToken = token;
        p.records[q.id].lastReceipt = result;
        return result;
      });
      c.receipt = receipt;
      activeRound.results.push(receipt);
      activeRound.combo = receipt.correct ? (activeRound.combo || 0) + 1 : 0;
      activeRound.bestCombo = Math.max(activeRound.bestCombo || 0, activeRound.combo);
      if (receipt.correct)
        activeRound.points = (activeRound.points || 0) + 100 + 20 * (activeRound.combo - 1);
      persistRound();
      beep(receipt.correct);
    } finally {
      busy = false;
    }
    render();
    document.querySelector('#feedback')?.focus({ preventScroll: true });
    document.querySelector('#feedback')?.scrollIntoView({ block: 'nearest' });
    speak(receipt.correct ? '正解' : '答えを確認しましょう');
  }
  function result() {
    if (!round || round.profile !== C.load().active) return home();
    const all = round.results,
      n = all.length,
      correct = all.filter((x) => x.correct).length,
      wrong = all.filter((x) => !x.correct),
      xp = all.reduce((a, r) => a + r.gain, 0);
    const earned = [...new Set(all.flatMap((r) => r.earned))],
      ids = [...new Set(all.flatMap((r) => r.newPeople))],
      p = current(),
      l = C.getLevel(p.xp);
    const featuredIds = new Set(
      all
        .filter((r) => r.correct)
        .flatMap(
          (r) =>
            C.bank.get(r.qid)?.people || (r.qid.startsWith('base-') ? [Number(r.qid.slice(5))] : [])
        )
    );
    const extension = C.questions.find(
      (q) => q.difficulty >= 3 && !p.records[q.id] && q.people.some((id) => featuredIds.has(id))
    );
    const isScoreRound = round.timed || round.queue.some((key) => key.startsWith('base:'));
    const newItems = C.gear.filter((g) => g.level > round.initialLevel && g.level <= l);
    return shell(
      '<div class="quizwrap">' +
        head('今回の探究記録', E(round.name)) +
        '<div class="paper results"><div class="finish-icon">' +
        I('flag', 30) +
        '</div><h2>' +
        (!n ? 'チャレンジ終了' : correct === n ? '全問正解！' : 'おつかれさま！') +
        '</h2><div class="result-numbers"><div><small>正解</small><b>' +
        correct +
        ' <em>/ ' +
        n +
        '問</em></b></div><div><small>獲得経験値</small><b>+' +
        xp +
        ' <em>XP</em></b></div></div>' +
        xpBar(p) +
        (isScoreRound
          ? '<p>今回のスコア ' +
            count(round.points || 0) +
            '点 ・ 最高 ' +
            (round.bestCombo || 0) +
            '問連続正解</p>'
          : '') +
        (l > round.initialLevel
          ? '<p class="unlocked">レベル ' +
            l +
            ' にアップ！ ' +
            newItems.map((g) => '「' + g.name + '」を解放').join('・') +
            '</p>'
          : '') +
        (earned.length
          ? '<p class="unlocked">新しい称号・印　' + earned.map(E).join('・') + '</p>'
          : '') +
        '<div class="end-actions">' +
        (wrong.length
          ? '<button class="primary" data-act="retry-round">まちがえた ' +
            wrong.length +
            '問を解き直す</button>'
          : '') +
        '<a class="outline" href="#home">ホームへ</a><a class="outline" href="#profile">探究員を見る</a></div></div>' +
        (ids.length
          ? h(
              '新しく出会った人物',
              '<div class="peoplegrid featured">' +
                ids.map((i) => personTile(C.people.get(i), p)).join('') +
                '</div>'
            )
          : '') +
        (extension
          ? h(
              'もう一歩の探究',
              '<article class="paper follow"><div>' +
                label(extension.era) +
                ' ' +
                label(C.levels[extension.difficulty]) +
                '</div><p>' +
                E(extension.prompt) +
                '</p><button class="textlink" data-act="related" data-val="' +
                E(extension.id) +
                '">この1問に挑戦 ' +
                I('arrow', 15) +
                '</button></article>'
            )
          : '') +
        '</div>',
      'result',
      '探究の結果'
    );
  }
  function showFolio(f) {
    document.getElementById('notice')?.remove();
    const dialog = document.createElement('dialog');
    dialog.id = 'notice';
    dialog.className = 'art-dialog';
    dialog.innerHTML =
      '<h2>' + E(f.name) + '</h2>' + folio(f) + '<button class="primary">閉じる</button>';
    root.append(dialog);
    dialog.querySelector('button').onclick = () => dialog.close();
    dialog.addEventListener('close', () => dialog.remove());
    dialog.showModal();
  }
  function showMessage(title, message) {
    document.getElementById('notice')?.remove();
    const dialog = document.createElement('dialog');
    dialog.id = 'notice';
    dialog.innerHTML =
      '<h2>' + E(title) + '</h2><p>' + E(message) + '</p><button class="primary">閉じる</button>';
    root.append(dialog);
    dialog.querySelector('button').onclick = () => dialog.close();
    dialog.addEventListener('close', () => dialog.remove());
    dialog.showModal();
  }
  let audio = null;
  function beep(correct) {
    if (current().muted) return;
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)();
      audio.resume().catch(() => {});
      const o = audio.createOscillator(),
        g = audio.createGain(),
        t = audio.currentTime;
      o.type = 'sine';
      o.frequency.setValueAtTime(correct ? 570 : 260, t);
      o.frequency.setValueAtTime(correct ? 770 : 220, t + 0.08);
      g.gain.setValueAtTime(0.045, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.23);
      o.connect(g);
      g.connect(audio.destination);
      o.start();
      o.stop(t + 0.24);
    } catch {}
  }
  function render() {
    const focused = document.activeElement?.closest('[data-act]');
    const focusKey = focused ? { act: focused.dataset.act, val: focused.dataset.val } : null;
    clearInterval(timerId);
    const [path, val] = route().split('/');
    let out;
    switch (path) {
      case 'course':
        out = coursePage(val);
        break;
      case 'setup':
        out = setup();
        break;
      case 'quiz':
        out = quiz();
        break;
      case 'result':
        out = result();
        break;
      case 'people':
        out = peoplePage();
        break;
      case 'person':
        out = detail(val);
        break;
      case 'stamps':
        out = stampPage();
        break;
      case 'profile':
        out = profilePage();
        break;
      default:
        out = home();
    }
    root.innerHTML = out;
    if (focusKey) {
      const match = Array.from(root.querySelectorAll('[data-act]')).find(
        (el) => el.dataset.act === focusKey.act && el.dataset.val === focusKey.val && !el.disabled
      );
      match?.focus({ preventScroll: true });
    }
    if (path === 'quiz' && round?.timed && !round.finished) {
      timerId = setInterval(timer, 200);
      timer();
    }
  }
  async function edit(fn) {
    await C.transaction((d) => fn(d.profiles[d.active], d));
    render();
  }
  root.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    const a = b.dataset.act,
      v = b.dataset.val;
    if (a === 'course-level' || a === 'course-start') {
      const key = route().split('/')[1],
        course = C.courses.get(key);
      if (!course) return;
      if (a === 'course-level') {
        courseTiers.set(key, Number(v));
        render();
      } else {
        const tier = courseTiers.get(key) || 0,
          pool = course.questions.filter((q) => !tier || q.difficulty === tier);
        begin(
          C.sample(pool, Number(v), current()).map((q) => q.id),
          course.title
        );
      }
      return;
    }
    if (a === 'set-era') {
      if (v === 'すべて') prefs.eras = [];
      else if (prefs.eras.includes(v)) prefs.eras = prefs.eras.filter((x) => x !== v);
      else prefs.eras = [...prefs.eras, v];
      if (prefs.eras.length === C.eras.length) prefs.eras = [];
      render();
      return;
    }
    if (a.startsWith('set-')) {
      const key = a.slice(4);
      prefs[key] = ['tier', 'scope', 'amount', 'person'].includes(key) ? +v : v;
      render();
      return;
    }
    if (a === 'view-folio' && C.people.has(+v)) showFolio(C.people.get(+v));
    if (a === 'related' && C.bank.has(v)) begin([v], 'もう一歩の探究');
    if (a === 'daily') await daily();
    if (a === 'start') startFiltered();
    if (a === 'resume') nav('quiz');
    if (a === 'review') review();
    if (a === 'sprint') sprint();
    if (a === 'leave') nav('home');
    if (a === 'answer') await answer(+v);
    if (a === 'order' && round && !round.current.receipt) {
      const arr = round.current.picked,
        idx = arr.indexOf(+v);
      if (idx === -1) arr.push(+v);
      else arr.splice(idx, 1);
      persistRound();
      render();
    }
    if (a === 'submit-order' && round?.current.picked.length === round.current.q.options.length)
      await answer([...round.current.picked]);
    if (a === 'next' && round?.current.receipt) {
      if (round.idx + 1 >= round.queue.length || (round.timed && Date.now() >= round.endsAt)) {
        finish();
        return;
      }
      round.idx++;
      round.current = null;
      prepare();
      render();
      scrollTo(0, 0);
      document.querySelector('.question h1')?.scrollIntoView({ block: 'nearest' });
    }
    if (a === 'retry-round') {
      const keys = [
        ...new Set(
          round.results
            .filter((x) => !x.correct)
            .map((x) => retryKey(x.qid))
            .filter(Boolean)
        ),
      ];
      begin(keys, 'この回のまちがい直し');
    }
    if (a === 'dict-filter') {
      dict.filter = v;
      render();
    }
    if (a === 'stamp-filter') {
      filterStamp = v;
      render();
    }
    if (a === 'person-quiz') {
      prefs = { ...prefs, mode: 'bank', person: +v, scope: C.allScope, tier: 0, eras: [] };
      nav('setup');
    }
    if (a === 'stamp-quiz') {
      const s = C.stamps.find((x) => x.id === v);
      const pool = C.questions.filter((q) =>
        s.era ? q.era === s.era : q.people.some((id) => s.people.includes(id))
      );
      begin(
        C.sample(pool, 5, current()).map((q) => q.id),
        s.name + 'の関連問題'
      );
    }
    if (a === 'sound')
      await edit((p) => {
        p.muted = !p.muted;
      });
    if (a === 'ruby')
      await edit((p) => {
        p.ruby = !!+v;
      });
    if (a === 'hair' || a === 'color')
      await edit((p) => {
        p[a] = +v;
      });
    if (a === 'gear')
      await edit((p) => {
        if (C.gear.some((g) => g.id === v && g.level <= C.getLevel(p.xp))) p.equipment = v;
      });
    if (a === 'wear-title')
      await edit((p) => {
        if (p.titles.includes(v) || (v === 'legacy' && p.legacyTitle)) p.title = v;
      });
    if (a === 'wear-stamp')
      await edit((p) => {
        if (p.stamps.includes(v)) p.coverStamp = v;
      });
  });
  root.addEventListener('input', (e) => {
    if (e.target.id === 'find-person') {
      dict.query = e.target.value;
      document.getElementById('people-results').innerHTML = peopleList();
    }
  });
  root.addEventListener('change', async (e) => {
    if (e.target.id === 'dict-era') {
      dict.era = e.target.value;
      render();
    }
    if (e.target.id === 'switcher') {
      const v = e.target.value;
      await C.transaction((d) => {
        if (d.profiles[v]) d.active = v;
      });
      round = null;
      persistRound();
      render();
    }
  });
  root.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = (new FormData(e.target).get('name') || '').trim().slice(0, 18);
    if (!name) return;
    if (e.target.id === 'rename')
      await edit((p) => {
        p.name = name;
      });
    if (e.target.id === 'new-profile') {
      await C.transaction((d) => {
        const id = makeId();
        d.profiles[id] = C.freshProfile(name);
        d.active = id;
      });
      round = null;
      persistRound();
      render();
    }
  });
  window.addEventListener('hashchange', () => {
    render();
    window.scrollTo(0, 0);
    document.getElementById('main')?.focus({ preventScroll: true });
  });
  window.addEventListener('storage', (e) => {
    if (e.key === C.storageKey) {
      if (round && round.profile !== C.load().active) {
        round = null;
        persistRound();
        nav('home');
      } else if (!busy) render();
    }
  });
  C.transaction((d) => Object.values(d.profiles).forEach(C.unlock)).then(render);
})();
