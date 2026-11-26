const paths = {
  search: '<circle cx="10.7" cy="10.7" r="6.8"/><path d="m16 16 5.2 5.2"/>',
  logo: '<path d="M14.5 14.8 21 21"/><circle cx="10" cy="10" r="7"/><path d="M6 10a4 4 0 0 1 4-4"/>',
  folder:
    '<path d="M3 7V5a1 1 0 0 1 1-1h5l2.5 3H20a1 1 0 0 1 1 1v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"/><path d="M3 9h18"/>',
  chart: '<path d="M3 3v17h18M7 16v-4m5 4V7m5 9V9"/>',
  school: '<path d="m2 9 10-5 10 5-10 5L2 9ZM6 11v6q6 5 12 0v-6m4-2v7"/>',
  settings:
    '<path d="m9 3-.8 2.1-2.4 1-2-.6-1.7 3 1.5 1.6v2.8l-1.5 1.6 1.7 3 2-.6 2.4 1L9 21h4.5l.8-2.1 2.4-1 2 .6 1.7-3-1.5-1.6v-2.8l1.5-1.6-1.7-3-2 .6-2.4-1-.8-2.1Z"/><circle cx="11.3" cy="12" r="3.1"/>',
  book: '<path d="M3 4h6a4 4 0 0 1 3 2 4 4 0 0 1 3-2h6v15h-5a6 6 0 0 0-4 2 6 6 0 0 0-4-2H3V4Zm9 2v15"/>',
  pin: '<path d="M19 9c0 5-7 12-7 12S5 14 5 9a7 7 0 0 1 14 0Z"/><circle cx="12" cy="9" r="2.2"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  badge: '<path d="m12 2 8 4v6c0 5-8 10-8 10S4 17 4 12V6l8-4Z"/><path d="m8.5 12 2.4 2.5 4.8-5"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  filter: '<path d="M3 6h18M6 12h12m-9 6h6"/>',
  image:
    '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="m3 17 5-4 4 3 4-6 5 6"/>',
  file: '<path d="M5 3h9l5 5v13H5V3Zm9 0v6h5M8 13h8m-8 4h6"/>',
  heart: '<path d="M12 20 4 12C-2 5 7 0 12 7c5-7 14-2 8 5Z"/>',
  message: '<path d="M21 14a3 3 0 0 1-3 3H9l-6 4V6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3Z"/>',
  share: '<path d="m4 15 5-5h7V5l6 6-6 6v-4H9l-5 4Z"/>',
  bulb: '<path d="M8 15a7 7 0 1 1 8 0l-1 3H9l-1-3Zm2 6h4"/>',
  network:
    '<circle cx="12" cy="5" r="2.5"/><circle cx="5" cy="18" r="2.5"/><circle cx="19" cy="18" r="2.5"/><path d="m11 8-5 8m7-8 5 8"/>',
  layers: '<path d="m3 8 9-5 9 5-9 5-9-5Zm0 5 9 5 9-5M3 17l9 5 9-5"/>',
  clipboard:
    '<rect x="5" y="5" width="14" height="16" rx="2"/><rect x="8" y="2" width="8" height="5" rx="2"/><path d="M9 12h6m-6 4h5"/>',
  close: '<path d="m5 5 14 14M19 5 5 19"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  back: '<path d="m14 5-7 7 7 7"/>',
  chevron: '<path d="m8 10 4 4 4-4"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
  moon: '<path d="M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z"/>',
  volume: '<path d="M3 9h4l5-4v14l-5-4H3Zm13-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/>',
  target: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/><circle cx="12" cy="12" r="3"/>',
  spark: '<path d="m12 2 2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2Z"/>',
  link: '<path d="m9 15 6-6m-4-2 2-2a5 5 0 0 1 7 7l-2 2M6 10l-2 2a5 5 0 1 0 7 7l2-2"/>',
  flag: '<path d="M4 21V3m0 1c5-4 9 4 15 0v10c-6 4-10-4-15 0"/>',
  brief:
    '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M8 7V3h8v4M2 12q10 5 20 0m-10 0v4"/>',
}
export function icon(name, size = 20) {
  return (
    '<svg aria-hidden="true" class="icon" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
    (paths[name] || paths.file) +
    '</svg>'
  )
}
