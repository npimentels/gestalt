import type { ISODate } from '../core/dates';

export type Rota =
  | { nome: 'home' }
  | { nome: 'ler'; data: ISODate }
  | { nome: 'devocionais' }
  | { nome: 'biblia' }
  | { nome: 'grifos' }
  | { nome: 'livro'; livro: string }
  | { nome: 'capitulo'; livro: string; cap: number; verso?: number }
  | { nome: 'licao' }
  | { nome: 'trimestres' }
  | { nome: 'trimestre'; q: string }
  | { nome: 'semana'; q: string; l: string }
  | { nome: 'estudo'; q: string; l: string; d: string };

export function lerRota(hash = location.hash): Rota {
  const h = hash.replace(/^#\/?/, '');
  let m = /^ler\/(\d{4}-\d{2}-\d{2})$/.exec(h);
  if (m) return { nome: 'ler', data: m[1] };
  // "historico" era o nome antigo da aba (e um mês antigo na URL: só existe o atual)
  if (h === 'devocionais' || /^historico(?:\/\d{4}-\d{2})?$/.test(h)) return { nome: 'devocionais' };
  if (h === 'biblia') return { nome: 'biblia' };
  if (h === 'biblia/grifos') return { nome: 'grifos' };
  if (h === 'licao') return { nome: 'licao' };
  if (h === 'licao/trimestres') return { nome: 'trimestres' };
  m = /^licao\/t\/([\w-]{1,40})(?:\/([\w-]{1,40})(?:\/([\w-]{1,40}))?)?$/.exec(h);
  if (m) {
    if (!m[2]) return { nome: 'trimestre', q: m[1] };
    if (!m[3]) return { nome: 'semana', q: m[1], l: m[2] };
    return { nome: 'estudo', q: m[1], l: m[2], d: m[3] };
  }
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
    case 'devocionais':
      return '#/devocionais';
    case 'biblia':
      return '#/biblia';
    case 'grifos':
      return '#/biblia/grifos';
    case 'livro':
      return `#/biblia/${r.livro}`;
    case 'capitulo':
      return `#/biblia/${r.livro}/${r.cap}${r.verso ? `/${r.verso}` : ''}`;
    case 'licao':
      return '#/licao';
    case 'trimestres':
      return '#/licao/trimestres';
    case 'trimestre':
      return `#/licao/t/${r.q}`;
    case 'semana':
      return `#/licao/t/${r.q}/${r.l}`;
    case 'estudo':
      return `#/licao/t/${r.q}/${r.l}/${r.d}`;
  }
}

let aoMudar: () => void = () => {};
/** Registra a função que renderiza a rota atual. */
export function onRota(fn: () => void) {
  aoMudar = fn;
}

// Telas empilhadas (Leitura, Bíblia aberta pela tela inicial ou pela lição, estudo aberto pela tela inicial):
// para cada uma guardamos a rota de "retorno" que valia antes, e o popstate a restaura.
let retorno: Rota | null = null;
const pilha: (Rota | null)[] = [];
window.addEventListener('popstate', () => {
  retorno = pilha.pop() ?? null;
  aoMudar();
});

/** Empilha (o botão voltar do Android volta para cá). */
export function irPara(r: Rota) {
  pilha.push(retorno);
  history.pushState(null, '', hrefDe(r));
  aoMudar();
}

/**
 * Abre uma tela "de fora" (capítulo da Bíblia pela tela inicial ou pela lição, estudo pela tela inicial):
 * o voltar (da tela e do Android) retorna a `origem`, mesmo depois de avançar capítulos ou dias.
 */
export function abrirComRetorno(r: Rota, origem: Rota) {
  pilha.push(retorno);
  retorno = origem; // antes de renderizar: a tela já nasce sabendo para onde voltar
  history.pushState(null, '', hrefDe(r));
  aoMudar();
}

export const abrirDoInicio = (r: Rota) => abrirComRetorno(r, { nome: 'home' });

/** A tela atual foi aberta "de fora"? */
export const veioDoInicio = () => retorno !== null;
/** Para onde o voltar leva quando a tela foi aberta "de fora". */
export const rotaRetorno = () => retorno;

/** Troca de tela sem empilhar histórico. */
export function trocarPara(r: Rota) {
  // trocar de capítulo ou de dia mantém o caminho de volta; qualquer outra tela o desfaz
  if (r.nome !== 'capitulo' && r.nome !== 'estudo') retorno = null;
  // numa aba principal não há mais nada empilhado para "voltar"
  if (profundidade(r) === 0) pilha.length = 0;
  history.replaceState(null, '', hrefDe(r));
  aoMudar();
}

/** Volta se a tela atual foi empilhada pelo app; senão vai para `fallback`. */
export function voltar(fallback: Rota) {
  if (pilha.length) {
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
    case 'trimestres':
      return { nome: 'licao' };
    case 'trimestre':
      return { nome: 'trimestres' };
    case 'semana':
      return { nome: 'trimestre', q: r.q };
    case 'estudo':
      return { nome: 'semana', q: r.q, l: r.l };
    default:
      return { nome: 'home' };
  }
}

/** Aba da barra inferior a que a rota pertence. */
export function abaDe(r: Rota): 'home' | 'biblia' | 'licao' | 'devocionais' {
  if (r.nome === 'devocionais' || r.nome === 'ler') return 'devocionais';
  if (r.nome === 'licao' || r.nome === 'trimestres' || r.nome === 'trimestre' || r.nome === 'semana' || r.nome === 'estudo') return 'licao';
  if (r.nome === 'biblia' || r.nome === 'grifos' || r.nome === 'livro' || r.nome === 'capitulo') return 'biblia';
  return 'home';
}

/** Profundidade da tela (para a direção da animação de troca de tela). */
export function profundidade(r: Rota): number {
  switch (r.nome) {
    case 'home':
    case 'biblia':
    case 'licao':
    case 'devocionais':
      return 0;
    case 'grifos':
    case 'livro':
    case 'trimestres':
      return 1;
    case 'trimestre':
      return 2;
    case 'capitulo':
    case 'semana':
      return 3;
    case 'ler':
    case 'estudo':
      return 4;
  }
}

// Dica de direção para a próxima troca de tela (ex.: dia seguinte/anterior no estudo).
let dica: 'avancar' | 'voltar' | null = null;
export const sugerirDirecao = (d: 'avancar' | 'voltar') => {
  dica = d;
};
export function tomarDirecao(): 'avancar' | 'voltar' | null {
  const d = dica;
  dica = null;
  return d;
}
