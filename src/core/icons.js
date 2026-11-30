/**
 * Conjunto de icones em linha (SVG, traco de 1.75px, grelha 24).
 *
 * Mantem-se aqui em vez de um sprite externo para que a aplicacao continue
 * a funcionar sem rede, que e o cenario normal em campo.
 */

const paths = {
  home: '<path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z"/>',
  clipboard:
    '<rect x="5" y="4.5" width="14" height="16" rx="2.5"/><path d="M9 4.5h6v2.5H9z"/><path d="m9 12 2 2 4-4"/>',
  ball: '<circle cx="12" cy="12" r="8.2"/><path d="M4.4 9.2c4.1.6 7.3 3.7 7.9 7.9M19.6 9.2c-4.1.6-7.3 3.7-7.9 7.9"/>',
  chart: '<path d="M5 20V12M10 20V5M15 20v-6M20 20v-9"/>',
  target:
    '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  racket:
    '<ellipse cx="13.5" cy="9" rx="5.5" ry="6.5" transform="rotate(32 13.5 9)"/><path d="m9 14-4.5 6"/><path d="M9.3 4.8c2.6 2 5.2 4 7.8 6M8 8.6c2.6 2 5.2 4 7.8 6"/>',
  serve: '<path d="M4 18c4-6 9-9 15-9"/><circle cx="18" cy="6" r="2.2"/><path d="M4 18h5"/>',
  run: '<circle cx="14.5" cy="5" r="2"/><path d="m8 20 3-5-2.5-3 1.5-4 3.5 2 2.5 2.5M6 11l3-2M14 13l2.5 2 .5 5"/>',
  net: '<rect x="3" y="8" width="18" height="9" rx="1"/><path d="M3 11h18M3 14h18M8 8v9M13 8v9M18 8v9"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-1.3 5.5"/><path d="M20 5v6h-6"/>',
  strategy:
    '<path d="M5 19 19 5M5 5l3.5 3.5M19 19l-3.5-3.5"/><circle cx="5" cy="19" r="1.6"/><circle cx="19" cy="5" r="1.6"/><circle cx="5" cy="5" r="1.6"/><circle cx="19" cy="19" r="1.6"/>',
  flask: '<path d="M10 3h4M11 3v6L5.5 18.5A1.6 1.6 0 0 0 7 21h10a1.6 1.6 0 0 0 1.5-2.5L13 9V3"/><path d="M8 15h8"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7"/>',
  plus: '<circle cx="12" cy="12" r="8.5"/><path d="M12 8.5v7M8.5 12h7"/>',
  undo: '<path d="M4 9h9a5 5 0 0 1 0 10h-3"/><path d="M4 9l4-4M4 9l4 4"/>',
  layers: '<path d="m12 3 8.5 4.5L12 12 3.5 7.5z"/><path d="m4.5 12 7.5 4 7.5-4M4.5 16.5 12 20.5l7.5-4"/>',
  flag: '<path d="M6 21V4M6 5h11l-2 3.5L17 12H6"/>',
  calendar:
    '<rect x="4" y="5.5" width="16" height="15" rx="2.5"/><path d="M4 10h16M9 3.5v4M15 3.5v4"/>',
  court: '<rect x="3" y="6" width="18" height="12" rx="1.5"/><path d="M12 6v12M3 12h18M7 9v6M17 9v6"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.2 5.2l1.6 1.6M17.2 17.2l1.6 1.6M18.8 5.2l-1.6 1.6M6.8 17.2l-1.6 1.6"/>',
  roof: '<path d="M3 11 12 5l9 6"/><path d="M5 11v9h14v-9"/>',
  users:
    '<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 20c0-3 2.5-5 5.5-5s5.5 2 5.5 5"/><path d="M16 5.6a3.2 3.2 0 0 1 0 6M17.5 15.4c2 .7 3.3 2.4 3.3 4.6"/>',
  trophy:
    '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 5.5H5.5V7a3 3 0 0 0 3 3M16 5.5h2.5V7a3 3 0 0 1-3 3"/><path d="M12 13v3.5M9 20h6l-.5-3.5h-5z"/>',
  cross: '<circle cx="12" cy="12" r="8.5"/><path d="m9 9 6 6M15 9l-6 6"/>',
  handshake: '<path d="m3 11 3-3 4 3 2-1.5 2 1.5 4-3 3 3-4.5 6-3-2.5-2 1.5-2-1.5L7.5 17z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M4.5 7.5l2 1.2M17.5 15.3l2 1.2M4.5 16.5l2-1.2M17.5 8.7l2-1.2"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  trend: '<path d="M4 17 10 11l3.5 3.5L20 7"/><path d="M15 7h5v5"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  download: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5"/><path d="M4.5 19.5h15"/>',
  upload: '<path d="M12 15.5V4.5M7.5 9 12 4.5 16.5 9"/><path d="M4.5 19.5h15"/>',
  warning: '<path d="M12 4 2.8 20h18.4z"/><path d="M12 10v4.5M12 17.2v.6"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8v.6"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m14.5 5.5 4 4"/>',
  trash: '<path d="M5 7h14M10 7V4.5h4V7M6.5 7l1 13h9l1-13"/>',
  brain:
    '<path d="M9.5 4.5A3 3 0 0 0 6.6 8 3 3 0 0 0 5 13a3 3 0 0 0 2 3.4A3 3 0 0 0 12 19V4.8a3 3 0 0 0-2.5-.3z"/><path d="M14.5 4.5A3 3 0 0 1 17.4 8 3 3 0 0 1 19 13a3 3 0 0 1-2 3.4A3 3 0 0 1 12 19"/>',
  spark: '<path d="M12 3.5 13.8 9l5.7 1.6-4.4 3.8 1 5.6-4.1-2.7-4.1 2.7 1-5.6L4.5 10.6 10.2 9z"/>',
  list: '<path d="M8 7h12M8 12h12M8 17h12M4 7h.01M4 12h.01M4 17h.01"/>',
};

/**
 * Devolve o SVG de um icone.
 * @param {keyof typeof paths} name
 * @param {{ size?: number, className?: string }} [options]
 */
export function icon(name, options = {}) {
  const body = paths[name];
  if (!body) return '';
  const size = options.size ? ` width="${options.size}" height="${options.size}"` : '';
  const cls = options.className ? ` class="${options.className}"` : '';
  return (
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" ` +
    `stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"${size}${cls}>${body}</svg>`
  );
}

export const iconNames = Object.keys(paths);
