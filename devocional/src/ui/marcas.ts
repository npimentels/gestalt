/**
 * Grifos no texto da lição (lado do DOM): posição da seleção no texto corrido e pintura dos trechos.
 * O texto corrido é a soma dos nós de texto do estudo, pulando o que o app acrescenta ([data-fora]).
 */
import type { MarcaLicao } from '../core/licao-notas';
import { icons } from './icons';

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
export function pintarMarcas(raiz: HTMLElement, marcas: MarcaLicao[], destacar: string[] = []) {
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
      mark.className = `lg hl-${m.cor}${destacar.includes(m.id) ? ' lg-novo' : ''}`;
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

const BLOCOS = 'p, li, h2, h3, h4, blockquote, .pergunta > div';

/** Onde caiu um toque: posição no texto corrido e os limites do bloco (parágrafo, item…) tocado. */
export function pontoDoToque(raiz: HTMLElement, x: number, y: number): { pos: number; bIni: number; bFim: number } | null {
  const d = document as Document & {
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
  };
  let no: Node | null = null;
  let off = 0;
  const cp = d.caretPositionFromPoint?.(x, y);
  if (cp) {
    no = cp.offsetNode;
    off = cp.offset;
  } else {
    const r = document.caretRangeFromPoint?.(x, y);
    if (r) {
      no = r.startContainer;
      off = r.startOffset;
    }
  }
  if (!no || no.nodeType !== Node.TEXT_NODE || !raiz.contains(no)) return null;
  if (no.parentElement?.closest('[data-fora]')) return null;
  const bloco = no.parentElement?.closest<HTMLElement>(BLOCOS);
  if (!bloco || !raiz.contains(bloco)) return null;
  const nos = nosDeTexto(raiz);
  const pos = posicao(raiz, nos, no, off);
  const bIni = posicao(raiz, nos, bloco, 0);
  const bFim = posicao(raiz, nos, bloco, bloco.childNodes.length);
  if (pos < 0 || bFim <= bIni) return null;
  return { pos: Math.min(Math.max(pos, bIni), bFim - 1), bIni, bFim };
}

/** Range do DOM para [ini, fim) do texto corrido. */
export function rangeDe(raiz: HTMLElement, ini: number, fim: number): Range | null {
  let soma = 0;
  const r = document.createRange();
  let comecou = false;
  for (const t of nosDeTexto(raiz)) {
    const a = soma;
    const b = soma + t.data.length;
    if (!comecou && ini < b) {
      r.setStart(t, ini - a);
      comecou = true;
    }
    if (comecou && fim <= b) {
      r.setEnd(t, fim - a);
      return r;
    }
    soma = b;
  }
  return null;
}

type HighlightRegistry = { set(nome: string, h: unknown): void; delete(nome: string): void };
const destaques = (): HighlightRegistry | null =>
  (globalThis as unknown as { CSS?: { highlights?: HighlightRegistry } }).CSS?.highlights ?? null;

/** Mostra as frases tocadas (sem mexer no DOM), com a API de destaques do CSS quando existe. */
export function mostrarSelecao(raiz: HTMLElement, faixas: { ini: number; fim: number }[]) {
  const reg = destaques();
  const H = (globalThis as unknown as { Highlight?: new (...r: Range[]) => unknown }).Highlight;
  if (!reg || !H) return;
  const ranges = faixas.map((f) => rangeDe(raiz, f.ini, f.fim)).filter((r): r is Range => !!r);
  if (ranges.length) reg.set('lg-sel', new H(...ranges));
  else reg.delete('lg-sel');
}
