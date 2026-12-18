// Ícones SVG inline (traço), 24×24.
const svg = (body: string, extra = '') =>
  `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"${extra}>${body}</svg>`;

export const icons = {
  home: svg('<path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z"/>'),
  // Devocionais: nascer do sol (o momento da manhã com Deus)
  devocionais: svg('<path d="M3 18h18M7 21h10"/><path d="M6.5 18a5.5 5.5 0 0 1 11 0"/><path d="M12 4.5V8M5 9.5l2.2 2.2M19 9.5l-2.2 2.2"/>'),
  menu: svg('<path d="M5 8h14M5 12h14M5 16h14"/>'),
  heart: svg(
    '<path class="heart-shape" d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  ),
  flame: svg(
    '<path class="flame-shape" d="M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-2.8 1.7-4.7 3.2-6.3.3 1.6 1.1 2.7 2.2 3.2-.3-3.3 1.2-6.3 3.6-8.2.3 2.6 1.6 4.3 3 6 1.1 1.4 1.9 3 1.9 5.2C19.4 18.4 16 21 12 21z"/>',
  ),
  back: svg('<path d="M15 5l-7 7 7 7"/>'),
  chevronLeft: svg('<path d="M14.5 6 8.5 12l6 6"/>'),
  chevronRight: svg('<path d="M9.5 6l6 6-6 6"/>'),
  arrowRight: svg('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  lock: svg('<rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  unlock: svg('<rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 7.7-1.5"/>'),
  close: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
  share: svg('<path d="M12 15V4M8 8l4-4 4 4"/><path d="M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/>'),
  restore: svg('<path d="M12 4v11M8 11l4 4 4-4"/><path d="M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/>'),
  info: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/>'),
  book: svg('<path d="M5 5.5A2.5 2.5 0 0 1 7.5 3H19v15H7.5A2.5 2.5 0 0 0 5 20.5z"/><path d="M5 20.5A2.5 2.5 0 0 1 7.5 18H19v3H7.5"/>'),
  // Bíblia: livro fechado com cruz
  bible: svg(
    '<path d="M6 4.5A1.5 1.5 0 0 1 7.5 3H19v16H7.5A1.5 1.5 0 0 0 6 20.5z"/><path d="M6 20.5A1.5 1.5 0 0 0 7.5 22H19v-3"/><path d="M12.5 7v7M10 9.5h5"/>',
  ),
  // Lição (Escola Sabatina): livro aberto
  licao: svg('<path d="M3 5.5c3-1.2 6-1 9 1 3-2 6-2.2 9-1V19c-3-1.2-6-1-9 1-3-2-6-2.2-9-1z"/><path d="M12 6.5V20"/>'),
  archive: svg('<rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9M10 13h4"/>'),
  cloudOff: svg('<path d="M7.5 18H17a4 4 0 0 0 1.3-7.8A6 6 0 0 0 7.1 8.3 4.9 4.9 0 0 0 7.5 18z"/><path d="M4 4l16 16"/>'),
  download: svg('<path d="M12 4v11M8 11l4 4 4-4"/><path d="M5 20h14"/>'),
  trophy: svg('<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7M10 17h4"/>'),
  user: svg('<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>'),
  moon: svg('<path d="M20 14.6A8.2 8.2 0 0 1 9.4 4a8.2 8.2 0 1 0 10.6 10.6z"/>'),
  sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>'),
  copy: svg('<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'),
  eraser: svg('<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/>'),
  nota: svg('<path d="M5 5.5A1.5 1.5 0 0 1 6.5 4h11A1.5 1.5 0 0 1 19 5.5v9a1.5 1.5 0 0 1-1.5 1.5H11l-4 4v-4h-.5A1.5 1.5 0 0 1 5 14.5z"/><path d="M8.5 8.5h7M8.5 12h4.5"/>'),
  pencil: svg('<path d="M15.5 4.5l4 4L9 19H5v-4z"/><path d="M13 7l4 4"/>'),
  check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  highlight: svg('<path d="M14.5 4.5l5 5L10 19H5v-5z"/><path d="M4 21h16"/>'),
  // "A" pequeno com menos / "A" grande com mais (tamanho do texto)
  textSmaller:
    '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3.5 18 8 7l4.5 11M5.2 14h5.6"/><path d="M15.5 12h5"/></svg>',
  textLarger:
    '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M2.5 20 8.5 4l6 16M4.8 14.5h7.4"/><path d="M16.5 9h5M19 6.5v5"/></svg>',
};
