// Ícones da barra de baixo: o contorno aparece com a aba parada; a camada cheia
// ("f") e os recortes ("cut", na cor do fundo da pílula) entram quando ela abre.
const svg = (contorno: string, cheio: string, recorte = '') =>
  `<svg class="ni" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><g class="o">${contorno}</g><g class="f" fill="currentColor">${cheio}</g><g class="cut">${recorte}</g></svg>`;

const CASA =
  'M4 10.4a2 2 0 0 1 .74-1.55l6.31-5.15a1.5 1.5 0 0 1 1.9 0l6.31 5.15A2 2 0 0 1 20 10.4v8.1a2.5 2.5 0 0 1-2.5 2.5H15v-4.5a1.5 1.5 0 0 0-1.5-1.5h-3A1.5 1.5 0 0 0 9 16.5V21H6.5A2.5 2.5 0 0 1 4 18.5z';
const CAPA = 'M5 18.5v-13A2.5 2.5 0 0 1 7.5 3H18a1 1 0 0 1 1 1v12H7.5A2.5 2.5 0 0 0 5 18.5z';
const CRUZ = 'M12 6.3v6.4M9.6 8.6h4.8';
const ESQ = 'M12 6.3C9.6 4.7 6.6 4.3 3.6 5a.8.8 0 0 0-.6.8v12.3a.6.6 0 0 0 .75.6c2.8-.6 5.6-.2 8.25 1.5';
const DIR = 'M12 6.3c2.4-1.6 5.4-2 8.4-1.3a.8.8 0 0 1 .6.8v12.3a.6.6 0 0 1-.75.6c-2.8-.6-5.6-.2-8.25 1.5';
const FITA = 'M15.6 5.1v5.6l1.55-1.15 1.55 1.15V4.75';
const QUADROS =
  '<rect x="4" y="4" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="2"/><circle cx="16.75" cy="16.75" r="3.4"/>';

export const navIcones = {
  // Início: casinha
  home: svg(`<path d="${CASA}"/>`, `<path d="${CASA}"/>`),
  // Bíblia: livro fechado com cruz
  biblia: svg(`<path d="${CAPA}"/><path d="M5 18.5A2.5 2.5 0 0 0 7.5 21H19v-5"/><path d="${CRUZ}"/>`, `<path d="${CAPA}"/>`, `<path d="${CRUZ}"/>`),
  // Lição: livro aberto com fitinha
  licao: svg(
    `<path d="${ESQ}"/><path d="${DIR}"/><path d="M12 6.3v13.9"/><path d="${FITA}"/>`,
    `<path d="${ESQ}z"/><path d="${DIR}z"/>`,
    `<path d="M12 7v12.6"/><path class="fita" d="${FITA}"/>`,
  ),
  // Devocionais: sol nascendo
  devocionais: svg(
    '<path d="M3 17.5h18M7.5 20.5h9"/><path d="M7 17.5a5 5 0 0 1 10 0"/><g class="raios"><path d="M12 4.8v2.4M5.4 8.2l1.7 1.7M18.6 8.2l-1.7 1.7M2.6 13.5h2.1M19.3 13.5h2.1"/></g>',
    '<path d="M7 17.5a5 5 0 0 1 10 0z"/>',
  ),
  // Menu: quatro quadradinhos
  menu: svg(QUADROS, QUADROS),
};
