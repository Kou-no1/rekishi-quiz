/* Shared catalog and learning rules. All records are keyed by stable IDs. */
(() => {
  'use strict';
  const eras = [
    '弥生',
    '飛鳥',
    '奈良',
    '平安',
    '鎌倉',
    '室町',
    '安土桃山',
    '江戸',
    '明治',
    '大正',
    '昭和',
  ];
  const levels = ['すべて', '入門', '標準', '探究', '博士級'];
  const packs = globalThis.REKISHI_PACKS;
  const figures = [...globalThis.REKISHI_BASE, ...packs.flatMap((p) => p.figures)].map(
    ([id, name, reading, era, brief, bio]) => ({ id, name, reading, era, brief, bio })
  );
  const people = new Map(figures.map((f) => [f.id, f]));
  const allScope = Math.max(...people.keys());
  const questions = packs
    .flatMap((p) => p.questions)
    .map(
      ([
        id,
        era,
        difficulty,
        people,
        kind,
        prompt,
        options,
        answer,
        explanation,
        source,
        evidence,
      ]) => ({
        id,
        era,
        difficulty,
        people,
        kind,
        prompt,
        options,
        answer,
        explanation,
        source,
        evidence,
      })
    );
  const bank = new Map(questions.map((q) => [q.id, q]));
  const sources = Object.assign({}, ...packs.map((p) => p.sources));
  const warlords = [
    121, 122, 123, 124, 125, 126, 127, 128, 129, 130, 131, 132, 20, 21, 22, 46, 47, 63, 95, 97, 98,
    99,
  ];
  const warlordSet = new Set(warlords);
  const courses = new Map([
    [
      'sengoku',
      {
        id: 'sengoku',
        title: '戦国武将列伝',
        figures: warlords,
        cover: [121, 124],
        introduction:
          '伊達・毛利・島津から立花・今川・北条まで。合戦、築城、領国経営、外交を手がかりに、各地の武将の選択を読み解こう。',
        questions: questions.filter(
          (q) =>
            q.id.startsWith('sg') ||
            (['室町', '安土桃山'].includes(q.era) && warlordSet.has(q.people[0]))
        ),
      },
    ],
    [
      'hanawa',
      {
        id: 'hanawa',
        title: '塙保己一の探究',
        figures: [96],
        cover: [96],
        introduction:
          '本庄・児玉に生まれた塙保己一は、どうやって古い本を集め、後の世に届けたのだろう。写本の読み比べや木版での出版までたどろう。',
        questions: questions.filter((q) => q.people.includes(96)),
      },
    ],
  ]);
  // The redraw sheets contain original IDs 1–74, followed by new IDs 121–132.
  // The middle cohort retains its earlier illustrations and separate Wada Ei full portrait.
  function figureArt(id, full = false) {
    if (!people.has(id)) return null;
    if (id <= 74 || (id >= 121 && id <= 132)) {
      const index = id <= 74 ? id - 1 : 74 + id - 121;
      return {
        src: './game/art-v3/plate-' + Math.floor(index / 9) + (full ? '-full.webp' : '-faces.webp'),
        cell: index % 9,
      };
    }
    if (!full) return { src: './game/portraits/' + id + '.webp' };
    if (id === 107) return { src: './game/folios/107.webp' };
    const index = id - 75 - (id > 107 ? 1 : 0);
    return { src: './game/folios/' + Math.floor(index / 9) + '.webp', cell: index % 9 };
  }
  const stamps = [
    {
      id: 'sanada',
      name: '真田家・六文銭',
      mark: 'coin',
      group: '家紋',
      people: [95],
      goal: 3,
      about: '六枚の銭を二列に配した真田家の紋。',
      url: 'https://www.city.ueda.nagano.jp/soshiki/shoko/11716.html',
    },
    {
      id: 'tokugawa',
      name: '徳川家・三葉葵',
      mark: 'leaves',
      group: '家紋',
      people: [22, 23, 49, 50],
      goal: 3,
      about: '三枚の葵の葉を組み合わせた紋。水戸徳川家の印籠にもこの意匠が見られる。',
      url: 'https://online.bunka.go.jp/heritages/detail/239911',
    },
    {
      id: 'silk',
      name: '富岡の繭',
      mark: 'cocoon',
      group: '創作の記念印',
      people: [107],
      goal: 3,
      about: '和田英の学びと技術の伝習を、繭と一本の糸で表した印。',
    },
    {
      id: 'hanawa',
      name: '児玉の版木',
      mark: 'book',
      group: '創作の記念印',
      people: [96],
      goal: 3,
      about: '塙保己一が進めた古書の編纂を記念する印。',
    },
    ...eras.map((era, i) => ({
      id: 'era' + i,
      name: [
        '稲穂の印',
        '遣使の舟',
        '都の瓦',
        '平安の筆',
        '御家人の巻物',
        '能の扇',
        '城下の印',
        '街道の印',
        '文明の灯',
        'ことばの印',
        '平和の印',
      ][i],
      mark: ['rice', 'boat', 'tile', 'pen', 'book', 'fan', 'castle', 'road', 'lamp', 'pen', 'bird'][
        i
      ],
      era,
      group: '創作の記念印',
      goal: 5,
      about: era + '時代を探究した記念に、手帳へ押す印。',
    })),
  ];
  const gear = [
    { id: 'none', name: '身軽な旅装', level: 1, icon: 'walk' },
    { id: 'book', name: '旅の手帳', level: 2, icon: 'book' },
    { id: 'pen', name: '筆入れ', level: 4, icon: 'pen' },
    { id: 'bag', name: '史料かばん', level: 8, icon: 'bag' },
  ];
  const titles = globalThis.REKISHI_TITLES.map((t) => ({
    ...t,
    test(s) {
      const g = t.goal;
      return (
        (!g.eraCount || s.eras.filter((n) => n >= g.perEra).length >= g.eraCount) &&
        ['total', 'sources', 'hard', 'compare'].every((key) => !g[key] || s[key] >= g[key])
      );
    },
  }));
  const legacyTitles = [
    'れきしみならい',
    'れきしたんけん家',
    'れきしツウ',
    'れきしはかせ',
    'れきしマスター',
  ];
  const storageKey = 'rekishi.notebook.v2';
  let cache = null,
    durable = true;
  const safeRead = (key, fallback) => {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  };
  function freshProfile(name = '探究員') {
    return {
      name,
      hair: 0,
      color: 0,
      equipment: 'none',
      title: '',
      coverStamp: '',
      collected: [],
      titles: [],
      stamps: [],
      records: {},
      xp: 0,
      legacyTitle: '',
      ruby: true,
      muted: false,
    };
  }
  function load() {
    const disk = durable ? safeRead(storageKey, null) : null;
    if (disk?.version === 2 && disk.profiles?.[disk.active]) {
      cache = disk;
      return cache;
    }
    if (cache) return cache;
    const p = freshProfile();
    const old = safeRead('rekishi.collected.v1', []);
    p.collected = Array.isArray(old)
      ? [...new Set(old.map(Number).filter((n) => people.has(n) && n <= 74))]
      : [];
    p.muted = !!safeRead('rekishi.muted.v1', false);
    if (p.collected.length) {
      const best = Math.max(
        ...[42, 56, 74].map((n) => p.collected.filter((id) => id <= n).length / n)
      );
      p.legacyTitle =
        legacyTitles[best >= 1 ? 4 : best >= 0.75 ? 3 : best >= 0.5 ? 2 : best >= 0.25 ? 1 : 0];
    }
    cache = { version: 2, active: 'first', profiles: { first: p } };
    save(cache);
    return cache;
  }
  function save(d) {
    cache = d;
    try {
      localStorage.setItem(storageKey, JSON.stringify(d));
      durable = true;
    } catch {
      durable = false;
    }
  }
  function transaction(fn) {
    const run = () => {
      const d = load();
      const result = fn(d);
      save(d);
      return result;
    };
    return globalThis.navigator?.locks?.request
      ? navigator.locks.request(storageKey, run)
      : Promise.resolve(run());
  }
  const requiredXP = (level) => 15 * level * (level - 1);
  const getLevel = (xp) => Math.floor((1 + Math.sqrt(1 + (4 * Math.max(0, xp)) / 15)) / 2);
  function stats(profile) {
    const result = {
      total: 0,
      eras: eras.map(() => 0),
      sources: 0,
      hard: 0,
      compare: 0,
      byPerson: {},
      wrong: 0,
    };
    for (const [id, r] of Object.entries(profile.records)) {
      if (r.lastCorrect === false) result.wrong++;
      if (!r.correctAt) continue;
      const q = bank.get(id);
      result.total++;
      if (!q) continue;
      result.eras[eras.indexOf(q.era)]++;
      if (q.kind === 'source' || q.kind === 'compare') result.sources++;
      if (q.difficulty === 4) {
        result.hard++;
        if (q.kind === 'compare') result.compare++;
      }
      for (const pid of new Set(q.people)) result.byPerson[pid] = (result.byPerson[pid] || 0) + 1;
    }
    return result;
  }
  function stampProgress(stamp, profile, summary) {
    if (stamp.era) return summary.eras[eras.indexOf(stamp.era)];
    return questions.filter(
      (q) => profile.records[q.id]?.correctAt && q.people.some((id) => stamp.people.includes(id))
    ).length;
  }
  function unlock(profile) {
    const summary = stats(profile),
      earned = [];
    for (const t of titles)
      if (!profile.titles.includes(t.id) && t.test(summary)) {
        profile.titles.push(t.id);
        earned.push(t.name);
      }
    for (const s of stamps)
      if (!profile.stamps.includes(s.id) && stampProgress(s, profile, summary) >= s.goal) {
        profile.stamps.push(s.id);
        earned.push(s.name);
      }
    return earned;
  }
  function record(p, q, correct, time = Date.now()) {
    const r = p.records[q.id] || { attempts: 0 };
    let gain = 0;
    if (!r.firstAt) {
      r.firstAt = time;
      gain += 2;
    }
    if (correct && !r.correctAt) {
      r.correctAt = time;
      gain += 4 + q.difficulty * 4;
    } else if (correct && !r.reviewAt && time - r.correctAt >= 86400000) {
      r.reviewAt = time;
      gain += 4;
    }
    r.attempts++;
    r.lastAt = time;
    r.lastCorrect = correct;
    p.records[q.id] = r;
    const newPeople = [];
    if (correct)
      for (const id of q.people) {
        if (!p.collected.includes(id)) {
          p.collected.push(id);
          newPeople.push(id);
        }
      }
    p.xp += gain;
    return { gain, newPeople, earned: unlock(p) };
  }
  function shuffle(a) {
    const list = [...a];
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }
  function sample(pool, count, p) {
    const fresh = shuffle(pool.filter((q) => !p.records[q.id]));
    const wrong = shuffle(pool.filter((q) => p.records[q.id]?.lastCorrect === false));
    const other = shuffle(pool.filter((q) => p.records[q.id]?.lastCorrect === true));
    const review = [...wrong, ...other];
    const n = Math.min(pool.length, count);
    if (n === pool.length) return shuffle(pool);
    const selected = [
      ...fresh.slice(0, Math.ceil(n * 0.6)),
      ...review.slice(0, Math.floor(n * 0.4)),
    ];
    const ids = new Set(selected.map((q) => q.id));
    return shuffle([
      ...selected,
      ...[...fresh, ...review].filter((q) => !ids.has(q.id)).slice(0, n - selected.length),
    ]);
  }
  function legacyQuestion(f, mode, scope = allScope) {
    const eligible = figures.filter((person) => person.id <= scope);
    const rivals = eligible.filter((x) => x.id !== f.id && x.era === f.era);
    const options = [
      f,
      ...shuffle(rivals),
      ...shuffle(eligible.filter((x) => x.id !== f.id && x.era !== f.era)),
    ].slice(0, 4);
    const what = mode === 'whoDid';
    return {
      id: 'base-' + f.id,
      era: f.era,
      difficulty: 1,
      people: [f.id],
      kind: 'choice',
      prompt: what ? f.name + 'は、主に何をした人？' : 'この説明に当てはまる人物は？',
      evidence: what ? '' : f.brief,
      options: options.map((o) => (what ? o.brief : o.name)),
      answer: 0,
      explanation:
        f.name + '（' + f.reading + '）｜' + f.brief.replace(/[。．]+$/, '') + '。' + f.bio,
      source: '',
      portrait: what ? f.id : 0,
      optionPeople: what ? null : options.map((o) => o.id),
    };
  }
  globalThis.Rekishi = {
    eras,
    levels,
    allScope,
    courses,
    figureArt,
    people,
    figures,
    questions,
    bank,
    sources,
    titles,
    stamps,
    gear,
    freshProfile,
    load,
    transaction,
    save,
    unlock,
    stats,
    stampProgress,
    record,
    requiredXP,
    getLevel,
    shuffle,
    sample,
    legacyQuestion,
    storageKey,
    isDurable: () => durable,
  };
})();
