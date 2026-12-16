/** Painel que sobe de baixo (ou aparece no topo, quando tem campo de texto e o teclado vai abrir). */
import { registrarCamada } from './layers';

export interface Folha {
  el: HTMLElement;
  fechar: () => void;
}

export function abrirFolha(opts: {
  html: string;
  rotulo: string;
  /** 'baixo' (padrão) ou 'topo' (fica acima do teclado). */
  posicao?: 'baixo' | 'topo';
  aoClicar?: (alvo: HTMLElement, folha: Folha) => void;
  aoFechar?: () => void;
}): Folha {
  const raiz = document.createElement('div');
  raiz.className = `folha-root folha-${opts.posicao ?? 'baixo'}`;
  raiz.innerHTML = `
    <div class="folha-veu" data-folha-fechar></div>
    <div class="folha-painel" role="dialog" aria-modal="true" aria-label="${opts.rotulo}" tabindex="-1">
      ${opts.posicao === 'topo' ? '' : '<div class="folha-alca" aria-hidden="true"></div>'}
      ${opts.html}
    </div>`;
  const painel = raiz.querySelector<HTMLElement>('.folha-painel')!;
  let aberta = true;
  const tirarCamada = registrarCamada(() => fechar());
  const onKey = (e: KeyboardEvent) => e.key === 'Escape' && fechar();

  function fechar() {
    if (!aberta) return;
    aberta = false;
    tirarCamada();
    document.removeEventListener('keydown', onKey);
    raiz.classList.remove('open');
    document.body.classList.remove('no-scroll');
    setTimeout(() => raiz.remove(), 260);
    opts.aoFechar?.();
  }

  const folha: Folha = { el: painel, fechar };
  raiz.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-folha-fechar]')) return fechar();
    opts.aoClicar?.(t, folha);
  });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(raiz);
  document.body.classList.add('no-scroll');
  requestAnimationFrame(() => requestAnimationFrame(() => raiz.classList.add('open')));
  painel.focus({ preventScroll: true });
  return folha;
}
