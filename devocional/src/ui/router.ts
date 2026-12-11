import type { ISODate } from '../core/dates';

export type Rota =
  | { nome: 'home' }
  | { nome: 'ler'; data: ISODate }
  | { nome: 'historico' }
  | { nome: 'biblia' }
  | { nome: 'grifos' }
  | { nome: 'livro'; livro: string }
  | { nome: 'capitulo'; livro: string; cap: number; verso?: number };

export function lerRota(hash = location.hash): Rota {
  const h = hash.replace(/^#\/?/, '');
  let m = /^ler\/(\d{4}-\d{2}-\d{2})$/.exec(h);
  if (m) return { nome: 'ler', data: m[1] };
  if (/^historico(?:\/\d{4}-\d{2})?$/.test(h)) return { nome: 'historico' }; // mês antigo na URL: só existe o atual
  if (h === 'biblia') return { nome: 'biblia' };
  if (h === 'biblia/grifos') return { nome: 'grifos' };
  m = /^biblia\/([1-3A-Z]{3})(?:\/(\d+)(?:\/(\d+))?)?$/.exec(h);
  if (m) {
    if (!m[2]) return { nome: 'livro', livro: m[1] };
    return { nome: 'capitulo', livro: m[1], cap: Number(m[2]), verso: m[3] ? Number(m[3]) : undefined };
  }
  return { nome: 'home' };
}

export function hrefDe(r: Rota): string {
  switch (r.nome) {
    case 'home':
      return '#/';
    case 'ler':
      return `#/ler/${r.data}`;
    case 'historico':
      return '#/historico';
    case 'biblia':
      return '#/biblia';
    case 'grifos':
      return '#/biblia/grifos';
    case 'livro':
      return `#/biblia/${r.livro}`;
    case 'capitulo':
      return `#/biblia/${r.livro}/${r.cap}${r.verso ? `/${r.verso}` : ''}`;
  }
}

let aoMudar: () => void = () => {};
/** Registra a função que renderiza a rota atual. */
export function onRota(fn: () => void) {
  aoMudar = fn;
}

// Só a Leitura e a Bíblia aberta pela tela inicial são empilhadas (abas usam replace),
// então basta um marcador.
let empilhado = false;
// A Bíblia foi aberta pela tela inicial (versículo do dia / continuar): voltar leva ao início.
let doInicio = false;
window.addEventListener('popstate', () => {
  empilhado = false;
  doInicio = false;
  aoMudar();
});

/** Empilha (o botão voltar do Android volta para cá). */
export function irPara(r: Rota) {
  history.pushState(null, '', hrefDe(r));
  empilhado = true;
  aoMudar();
}

/** Abre um capítulo a partir da tela inicial; o voltar (da tela e do Android) retorna ao início,
 * mesmo depois de avançar ou recuar capítulos. */
export function abrirDoInicio(r: Extract<Rota, { nome: 'capitulo' }>) {
  doInicio = true; // antes de renderizar: a tela já nasce sabendo para onde voltar
  irPara(r);
}

/** A tela atual é a Bíblia aberta pela tela inicial? */
export const veioDoInicio = () => doInicio;

/** Troca de tela sem empilhar histórico. */
export function trocarPara(r: Rota) {
  // trocar de capítulo mantém o caminho de volta; qualquer outra tela o desfaz
  if (r.nome !== 'capitulo') doInicio = false;
  history.replaceState(null, '', hrefDe(r));
  aoMudar();
}


/** Volta se a tela atual foi empilhada pelo app; senão vai para `fallback`. */
export function voltar(fallback: Rota) {
  if (empilhado) {
    history.back(); // dispara popstate → render
  } else {
    trocarPara(fallback);
  }
}

/** Tela "acima" na hierarquia (usada pelo botão voltar dentro da Bíblia e do Android). */
export function rotaPai(r: Rota): Rota | null {
  switch (r.nome) {
    case 'home':
      return null;
    case 'grifos':
    case 'livro':
      return { nome: 'biblia' };
    case 'capitulo':
      return { nome: 'livro', livro: r.livro };
    default:
      return { nome: 'home' };
  }
}

/** Aba da barra inferior a que a rota pertence. */
export function abaDe(r: Rota): 'home' | 'biblia' | 'historico' {
  if (r.nome === 'historico') return 'historico';
  if (r.nome === 'biblia' || r.nome === 'grifos' || r.nome === 'livro' || r.nome === 'capitulo') return 'biblia';
  return 'home';
}
