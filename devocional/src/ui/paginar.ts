/**
 * Botões laterais para passar a página (capítulo da Bíblia, dia da lição).
 * Ficam presos nas bordas da tela, no meio da altura; somem enquanto a pessoa rola o texto
 * e voltam quando ela para.
 */
import { esc } from './dom';
import { icons } from './icons';

export interface Pagina {
  /** valor devolvido ao clicar */
  alvo: string;
  /** texto para leitores de tela, ex.: "Próximo capítulo: João 4" */
  rotulo: string;
}

export function botoesPaginaHTML(ant: Pagina | null, prox: Pagina | null): string {
  const b = (p: Pagina | null, dir: -1 | 1) =>
    p
      ? `<button type="button" class="pag ${dir < 0 ? 'pag-ant' : 'pag-prox'}" data-pag="${esc(p.alvo)}" data-pag-dir="${dir}"
          aria-label="${esc(p.rotulo)}">${dir < 0 ? icons.chevronLeft : icons.chevronRight}</button>`
      : '';
  return `<div class="pag-lados" data-pag-lados>${b(ant, -1)}${b(prox, 1)}</div>`;
}

/** Esconde os botões durante a rolagem. Devolve a função que desliga. */
export function ligarBotoesPagina(raiz: HTMLElement): () => void {
  let timer = 0;
  let ultimoY = window.scrollY;
  const aoRolar = () => {
    const lados = raiz.querySelector<HTMLElement>('[data-pag-lados]');
    if (!lados) return;
    const y = window.scrollY;
    if (Math.abs(y - ultimoY) > 4) lados.classList.add('rolando');
    ultimoY = y;
    clearTimeout(timer);
    timer = window.setTimeout(() => lados.classList.remove('rolando'), 450);
  };
  window.addEventListener('scroll', aoRolar, { passive: true });
  return () => {
    clearTimeout(timer);
    window.removeEventListener('scroll', aoRolar);
  };
}

/** Se o clique foi num botão lateral: { alvo, dir }. */
export function cliquePagina(t: HTMLElement): { alvo: string; dir: -1 | 1 } | null {
  const b = t.closest<HTMLElement>('[data-pag]');
  if (!b) return null;
  return { alvo: b.dataset.pag!, dir: b.dataset.pagDir === '-1' ? -1 : 1 };
}
