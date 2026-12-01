import type { ISODate } from '../core/dates';

export type Rota =
  | { nome: 'home' }
  | { nome: 'ler'; data: ISODate }
  | { nome: 'historico'; mes?: string };

export function lerRota(hash = location.hash): Rota {
  const h = hash.replace(/^#\/?/, '');
  let m = /^ler\/(\d{4}-\d{2}-\d{2})$/.exec(h);
  if (m) return { nome: 'ler', data: m[1] };
  m = /^historico(?:\/(\d{4}-\d{2}))?$/.exec(h);
  if (m) return { nome: 'historico', mes: m[1] };
  return { nome: 'home' };
}

export function hrefDe(r: Rota): string {
  switch (r.nome) {
    case 'home':
      return '#/';
    case 'ler':
      return `#/ler/${r.data}`;
    case 'historico':
      return r.mes ? `#/historico/${r.mes}` : '#/historico';
  }
}

let aoMudar: () => void = () => {};
/** Registra a função que renderiza a rota atual. */
export function onRota(fn: () => void) {
  aoMudar = fn;
}

// Só a Leitura é empilhada (abas usam replace), então basta um marcador.
let empilhado = false;
window.addEventListener('popstate', () => {
  empilhado = false;
  aoMudar();
});

/** Empilha (o botão voltar do Android volta para cá). */
export function irPara(r: Rota) {
  history.pushState(null, '', hrefDe(r));
  empilhado = true;
  aoMudar();
}

/** Troca de tela sem empilhar histórico. */
export function trocarPara(r: Rota) {
  history.replaceState(null, '', hrefDe(r));
  aoMudar();
}

export const podeVoltar = () => empilhado;

/** Volta se a tela atual foi empilhada pelo app; senão vai para `fallback`. */
export function voltar(fallback: Rota) {
  if (empilhado) {
    history.back(); // dispara popstate → render
  } else {
    trocarPara(fallback);
  }
}
