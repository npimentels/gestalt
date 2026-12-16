/**
 * Grifos no texto da lição (lado do DOM): posição da seleção no texto corrido e pintura dos trechos.
 * O texto corrido é a soma dos nós de texto do estudo, pulando o que o app acrescenta ([data-fora]).
 */
import type { MarcaLicao } from '../../core/licao-notas';
import { icons } from '../icons';

function nosDeTexto(raiz: HTMLElement): Text[] {
  const r: Text[] = [];
  const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement?.closest('[data-fora]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  for (let n = w.nextNode(); n; n = w.nextNode()) r.push(n as Text);
  return r;
}

export const textoCorrido = (raiz: HTMLElement) => nosDeTexto(raiz).map((n) => n.data).join('');

/** Posição (no texto corrido) de um ponto do DOM. */
function posicao(raiz: HTMLElement, nos: Text[], no: Node, off: number): number {
  const r = document.createRange();
  r.setStart(raiz, 0);
  try {
    r.setEnd(no, off);
  } catch {
    return -1;
  }
  let total = 0;
  for (const t of nos) {
    if (!r.intersectsNode(t)) break; // os nós estão em ordem: daqui em diante, tudo fica depois do ponto
    if (t === no) return total + Math.min(off, t.data.length);
    total += t.data.length;
  }
  return total;
}

/** Seleção atual dentro de `raiz`, em posições do texto corrido (ou null). */
export function selecaoEm(raiz: HTMLElement): { ini: number; fim: number } | null {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
  const r = sel.getRangeAt(0);
  if (!raiz.contains(r.commonAncestorContainer)) return null;
  const nos = nosDeTexto(raiz);
  const ini = posicao(raiz, nos, r.startContainer, r.startOffset);
  const fim = posicao(raiz, nos, r.endContainer, r.endOffset);
  if (ini < 0 || fim < 0 || fim <= ini) return null;
  return { ini, fim };
}

/** Tira os grifos pintados (volta ao texto original). */
function despintar(raiz: HTMLElement) {
  raiz.querySelectorAll('.lg-nota').forEach((b) => b.remove());
  raiz.querySelectorAll('mark.lg').forEach((m) => m.replaceWith(...Array.from(m.childNodes)));
  raiz.normalize();
}

/** Pinta os grifos (já localizados e sem sobreposição) e o ícone de comentário no fim de cada um. */
export function pintarMarcas(raiz: HTMLElement, marcas: MarcaLicao[], destacar?: string) {
  despintar(raiz);
  if (!marcas.length) return;
  const nos = nosDeTexto(raiz);
  // limites de cada nó no texto corrido
  const ini: number[] = [];
  let soma = 0;
  for (const t of nos) {
    ini.push(soma);
    soma += t.data.length;
  }
  // do fim para o começo: dividir um nó não mexe nas posições dos anteriores
  for (const m of [...marcas].sort((a, b) => b.ini - a.ini)) {
    let ultima: HTMLElement | null = null;
    for (let i = nos.length - 1; i >= 0; i--) {
      const t = nos[i];
      const a = Math.max(m.ini, ini[i]);
      const b = Math.min(m.fim, ini[i] + t.data.length);
      if (a >= b) continue;
      let alvo = t;
      if (b - ini[i] < alvo.data.length) alvo.splitText(b - ini[i]);
      if (a - ini[i] > 0) alvo = alvo.splitText(a - ini[i]);
      const mark = document.createElement('mark');
      mark.className = `lg hl-${m.cor}${m.id === destacar ? ' lg-novo' : ''}`;
      mark.dataset.g = m.id;
      alvo.replaceWith(mark);
      mark.appendChild(alvo);
      ultima ??= mark;
    }
    if (ultima && m.nota) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'lg-nota';
      b.dataset.fora = '';
      b.dataset.g = m.id;
      b.setAttribute('aria-label', 'Ver comentário');
      b.innerHTML = icons.nota;
      ultima.after(b);
    }
  }
}
