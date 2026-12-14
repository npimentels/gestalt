/** Navegação simples pelo histórico do WebView (o botão Voltar do Android usa history.back). */
export type Rota =
  | { tela: 'inicio' }
  | { tela: 'rascunho'; id: string }
  | { tela: 'previa'; id: string }
  | { tela: 'config' };

let ouvinte: (r: Rota) => void = () => {};

export const rotaAtual = (): Rota => (history.state?.tela ? (history.state as Rota) : { tela: 'inicio' });

export function ir(r: Rota) {
  history.pushState(r, '');
  ouvinte(r);
}

export function trocar(r: Rota) {
  history.replaceState(r, '');
  ouvinte(r);
}

export function voltar() {
  if (rotaAtual().tela === 'inicio') return false;
  history.back();
  return true;
}

export function aoNavegar(fn: (r: Rota) => void) {
  ouvinte = fn;
  window.addEventListener('popstate', () => fn(rotaAtual()));
  if (!history.state?.tela) history.replaceState({ tela: 'inicio' }, '');
}
