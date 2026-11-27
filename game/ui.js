(() => {
  const paths = {
    home: '<path d="m3 10 9-7 9 7v10h-6v-6H9v6H3z"/>',
    book: '<path d="M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1zM12 6v14"/>',
    search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="m16 8-3 5-5 3 3-5z"/>',
    flag: '<path d="M5 21V3m0 1q4-3 8 0t7 0v9q-4 3-8 0t-7 0"/>',
    person: '<circle cx="12" cy="7.5" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
    stamp: '<path d="M4 16h16v5H4zM7 16l2-3c2-2 0-4 0-6a3 3 0 0 1 6 0c0 2-2 4 0 6l2 3"/>',
    arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
    back: '<path d="m14 5-7 7 7 7"/>',
    chev: '<path d="m9 5 7 7-7 7"/>',
    clock: '<circle cx="12" cy="13" r="8"/><path d="M12 8v5l3 2M9 2h6"/>',
    again: '<path d="M4 11a8 8 0 1 1 1 8M4 5v6h6"/>',
    trophy: '<path d="M7 3h10v5q0 6-5 7-5-1-5-7zM7 5H3v2q0 4 5 4m9-6h4v2q0 4-5 4m-4 4v5m-4 1h8"/>',
    volume: '<path d="m3 9 4 0 5-4v14l-5-4H3zM16 8q4 4 0 8m2-11q7 7 0 14"/>',
    mute: '<path d="m3 9 4 0 5-4v14l-5-4H3zM16 9l6 6m0-6-6 6"/>',
    check: '<path d="m4 12 5 5L20 6"/>',
    close: '<path d="m6 6 12 12m0-12L6 18"/>',
    pen: '<path d="m4 20 2-6L16 4l4 4L10 18zM13 7l4 4"/>',
    bag: '<path d="M3 8h18v12H3zM8 8V5h8v3M3 13q9 4 18 0"/>',
    walk: '<path d="m13 7-3 6 5 3 2 5m-7-8-4 7m7-11 4 4 4-1"/><circle cx="15" cy="4" r="2"/>',
    stack: '<path d="m2 8 10-5 10 5-10 5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
    lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3"/>',
    external: '<path d="M13 3h8v8m0-8L10 14M9 5H4v15h15v-5"/>',
    settings:
      '<path d="M3 7h18M3 17h18"/><circle fill="currentColor" cx="8" cy="7" r="2"/><circle fill="currentColor" cx="16" cy="17" r="2"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
    menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  };
  const icon = (name, size = 20) =>
    '<svg aria-hidden="true" class="icon" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
    (paths[name] || paths.book) +
    '</svg>';
  const esc = (v) =>
    String(v ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
    );
  const crestPaths = {
    coin:
      '<defs><mask id="coinholes"><rect width="60" height="60" fill="white"/>' +
      [16, 30, 44]
        .flatMap((x) =>
          [23, 37].map(
            (y) =>
              '<rect x="' + (x - 2) + '" y="' + (y - 2) + '" width="4" height="4" fill="black"/>'
          )
        )
        .join('') +
      '</mask></defs><g fill="currentColor" mask="url(#coinholes)">' +
      [16, 30, 44]
        .flatMap((x) => [23, 37].map((y) => '<circle cx="' + x + '" cy="' + y + '" r="6.2"/>'))
        .join('') +
      '</g>',
    leaves:
      '<g fill="currentColor">' +
      [0, 120, 240]
        .map(
          (a) =>
            '<g transform="rotate(' +
            a +
            ' 30 30)"><path d="M30 29C10 20 18 8 28 14Q33 5 39 12Q44 20 30 29Z"/><path fill="none" stroke="#f5e9c8" d="m30 26 2-10"/></g>'
        )
        .join('') +
      '</g>',
    cocoon:
      '<ellipse cx="29" cy="29" rx="12" ry="17" transform="rotate(32 29 29)"/><path d="M17 31q8-3 16 6m-13-13q9-1 17 6M19 40q-8 8 8 6t15 1"/>',
    rice: '<path d="M18 47 40 12m-8 15q-13 0-10-11 10 2 10 11Zm-7 10q-12 0-10-11 10 2 10 11Zm4-6q12 5 14-6-9-3-14 6Z"/>',
    boat: '<path d="M10 37h40l-8 9H18zM29 12v25m0-24 14 19H30m-5-17-11 17h11z"/>',
    tile: '<circle cx="30" cy="30" r="16"/><path d="M30 17q14 10 0 23-14-13 0-23zM17 30h26"/>',
    pen: '<path d="m16 43 4-12 16-18 7 7-17 18zM16 46h28"/>',
    book: '<path d="M13 16q10-4 17 2 8-6 17-2v27q-11-4-17 2-8-6-17-2zM30 18v27"/>',
    fan: '<path d="M30 45 9 25q21-24 42 0zM30 45l-8-24m8 24 9-24m-9 24V19"/>',
    castle: '<path d="m14 28 16-9 16 9H14zm4 13v-8h24v8m-28 3h32M19 32h23m-17-12v-5h10v5"/>',
    road: '<path d="M12 43h36M14 38l10-13 6 8 9-17 10 22M16 16l5 2"/>',
    lamp: '<path d="M20 43h20l-3-5H23zM22 37l-3-18h22l-3 18M23 19v-4q7-7 14 0v4m-7 5v8"/>',
    bird: '<path d="M11 34q11 1 17-6l-3-12q9 3 12 10l9-4-5 9q-7 15-18 12l-10 2 6-8z"/>',
  };
  const stampIcon = (mark) =>
    '<svg aria-hidden="true" viewBox="0 0 60 60" class="stamp-art" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.1"><circle cx="30" cy="30" r="27"/>' +
    (crestPaths[mark] || crestPaths.book) +
    '</svg>';
  globalThis.RUI = { icon, esc, stampIcon };
})();
