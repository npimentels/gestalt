/** Foto em tela cheia: toque para aproximar, setas para trocar de página. */
import { urlDaFoto } from '../core/armazem';
import { ic } from './icones';

let fechar: (() => void) | null = null;

export function fecharVisor(): boolean {
  if (!fechar) return false;
  fechar();
  return true;
}

export async function abrirVisor(fotos: string[], inicio = 0) {
  fecharVisor();
  let i = inicio;
  const wrap = document.createElement('div');
  wrap.className = 'visor';
  wrap.setAttribute('role', 'dialog');
  wrap.setAttribute('aria-label', 'Foto da página');
  document.body.appendChild(wrap);
  document.body.classList.add('no-scroll');

  const render = async () => {
    const url = await urlDaFoto(fotos[i]);
    wrap.innerHTML = `
      <div class="visor-bar">
        <span>${fotos.length > 1 ? `Foto ${i + 1} de ${fotos.length}` : 'Foto'}</span>
        <button type="button" class="icon-btn" data-v="fechar" aria-label="Fechar">${ic.close}</button>
      </div>
      <div class="visor-area"><img src="${url}" alt="Página fotografada" data-v="zoom" /></div>
      ${
        fotos.length > 1
          ? `<div class="visor-nav">
              <button type="button" class="icon-btn" data-v="ant" ${i === 0 ? 'disabled' : ''} aria-label="Foto anterior">${ic.chevronLeft}</button>
              <button type="button" class="icon-btn" data-v="prox" ${i === fotos.length - 1 ? 'disabled' : ''} aria-label="Próxima foto">${ic.chevronRight}</button>
            </div>`
          : ''
      }`;
  };

  fechar = () => {
    fechar = null;
    wrap.remove();
    document.body.classList.remove('no-scroll');
  };

  wrap.addEventListener('click', (e) => {
    const alvo = (e.target as HTMLElement).closest<HTMLElement>('[data-v]');
    if (!alvo) return;
    const v = alvo.dataset.v;
    if (v === 'fechar') fecharVisor();
    else if (v === 'zoom') {
      const area = wrap.querySelector<HTMLElement>('.visor-area')!;
      const img = alvo as HTMLImageElement;
      const r = img.getBoundingClientRect();
      const fx = (e.clientX - r.left) / r.width;
      const fy = (e.clientY - r.top) / r.height;
      area.classList.toggle('zoom');
      if (area.classList.contains('zoom')) {
        area.scrollLeft = fx * img.offsetWidth - area.clientWidth / 2;
        area.scrollTop = fy * img.offsetHeight - area.clientHeight / 2;
      }
    } else if (v === 'ant' && i > 0) {
      i--;
      void render();
    } else if (v === 'prox' && i < fotos.length - 1) {
      i++;
      void render();
    }
  });
  await render();
}
