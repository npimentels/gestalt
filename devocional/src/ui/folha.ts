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
  const veu = raiz.querySelector<HTMLElement>('.folha-veu')!;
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
    // só sai da tela depois de terminar de descer (antes cortava o fim da animação)
    const tirar = () => raiz.remove();
    painel.addEventListener('transitionend', (e) => e.target === painel && e.propertyName === 'transform' && tirar());
    setTimeout(tirar, 500);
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
  if (opts.posicao !== 'topo') arrastavel(raiz, painel, veu, fechar);
  requestAnimationFrame(() => requestAnimationFrame(() => raiz.classList.add('open')));
  painel.focus({ preventScroll: true });
  return folha;
}

/** Elástico: quanto mais puxa, menos anda (como no fim de uma lista). */
const elastico = (d: number, limite: number) => (d * 0.55 * limite) / (limite + 0.55 * d);

/**
 * A folha de baixo acompanha o dedo: puxando para baixo ela desce e o fundo clareia; ao soltar,
 * fecha se passou de ~1/3 da altura ou se o gesto foi rápido, senão volta com uma molinha.
 * Para cima ela só estica um pouco. Com o conteúdo rolado, o dedo rola o texto até chegar ao topo.
 */
function arrastavel(raiz: HTMLElement, painel: HTMLElement, veu: HTMLElement, fechar: () => void) {
  let inicioY = 0;
  let inicioX = 0;
  let naAlca = false;
  let estado: 'parado' | 'decidindo' | 'arrastando' | 'rolando' = 'parado';
  let y = 0;
  let altura = 1;
  let amostras: { t: number; y: number }[] = [];
  let ignorarClique = 0;

  const posicionar = (v: number) => {
    y = v;
    painel.style.transform = `translate(-50%, ${v}px)`;
    veu.style.opacity = String(v > 0 ? Math.max(0, 1 - v / altura) : 1);
  };

  painel.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length !== 1 || !raiz.classList.contains('open')) return;
      const t = e.touches[0];
      inicioY = t.clientY;
      inicioX = t.clientX;
      naAlca = t.clientY - painel.getBoundingClientRect().top < 44;
      estado = 'decidindo';
      amostras = [{ t: e.timeStamp, y: 0 }];
    },
    { passive: true },
  );

  painel.addEventListener(
    'touchmove',
    (e) => {
      if (estado === 'parado' || estado === 'rolando') return;
      const t = e.touches[0];
      const dy = t.clientY - inicioY;
      if (estado === 'decidindo') {
        const dx = t.clientX - inicioX;
        if (Math.abs(dy) < 6 && Math.abs(dx) < 6) return;
        const noTopo = painel.scrollTop <= 0;
        const rola = painel.scrollHeight > painel.clientHeight + 1;
        const vertical = Math.abs(dy) > Math.abs(dx);
        // desce: no topo do conteúdo (ou pela alça); sobe: pela alça, ou se não há o que rolar
        const pega = vertical && (dy > 0 ? noTopo || naAlca : naAlca || !rola);
        if (!pega) {
          estado = 'rolando';
          return;
        }
        estado = 'arrastando';
        altura = painel.offsetHeight || 1;
        painel.classList.add('arrastando');
        veu.style.transition = 'none';
      }
      if (e.cancelable) e.preventDefault();
      mover(t.clientY, e.timeStamp);
    },
    { passive: false },
  );

  // o painel fica exatamente sob o dedo (conta desde o ponto onde ele tocou)
  const mover = (dedoY: number, quando: number) => {
    const d = dedoY - inicioY;
    posicionar(d >= 0 ? d : -elastico(-d, 120));
    amostras.push({ t: quando, y: d });
    if (amostras.length > 8) amostras.shift();
  };

  const soltar = (e: TouchEvent) => {
    const era = estado;
    estado = 'parado';
    if (era !== 'arrastando') return;
    // o Android junta movimentos: o último trecho do gesto pode chegar só no "soltar"
    const ultimo = e.changedTouches[0];
    const antes = amostras[amostras.length - 1];
    if (ultimo && e.type === 'touchend' && Math.abs(ultimo.clientY - inicioY - antes.y) > 0.5) mover(ultimo.clientY, e.timeStamp);
    ignorarClique = e.timeStamp + 350;
    painel.classList.remove('arrastando');
    // velocidade nos últimos ~100 ms do movimento (px/ms, positivo = para baixo);
    // se o dedo ficou parado um instante antes de soltar, não conta como "peteleco"
    const fim = amostras[amostras.length - 1];
    const ini = amostras.find((a) => fim.t - a.t <= 100) ?? amostras[0];
    const vel = fim.t > ini.t && e.timeStamp - fim.t <= 80 ? (fim.y - ini.y) / (fim.t - ini.t) : 0;
    const fecha = y > 0 && (y > altura * 0.35 || (vel > 0.5 && y > 16));
    if (fecha) {
      // termina de descer no embalo do dedo
      const resta = altura * 1.05 - y;
      const ms = Math.round(Math.min(320, Math.max(160, resta / Math.max(vel, 1.2))));
      painel.style.transition = `transform ${ms}ms cubic-bezier(0.2, 0.7, 0.3, 1)`;
      veu.style.transition = `opacity ${ms}ms ease`;
      painel.style.transform = 'translate(-50%, 105%)';
      veu.style.opacity = '0';
      fechar();
      return;
    }
    // volta para o lugar com uma molinha
    painel.style.transition = 'transform 0.5s cubic-bezier(0.3, 1.35, 0.5, 1)';
    veu.style.transition = 'opacity 0.3s ease';
    painel.style.transform = '';
    veu.style.opacity = '';
    y = 0;
    const limpar = (ev: TransitionEvent) => {
      if (ev.target !== painel || ev.propertyName !== 'transform') return;
      painel.removeEventListener('transitionend', limpar);
      if (estado !== 'arrastando') {
        painel.style.transition = '';
        veu.style.transition = '';
      }
    };
    painel.addEventListener('transitionend', limpar);
  };
  painel.addEventListener('touchend', soltar);
  painel.addEventListener('touchcancel', soltar);

  // um arrasto não vira toque num botão da folha
  raiz.addEventListener(
    'click',
    (e) => {
      if (e.timeStamp < ignorarClique) {
        e.stopPropagation();
        e.preventDefault();
      }
    },
    true,
  );
}
