/**
 * Foto ampliada (ex.: a imagem da lição no domingo). A própria foto cresce do lugar onde está
 * no texto até ocupar a tela; dá para ampliar com dois dedos ou dois toques e arrastar quando
 * ampliada. Tocar fora dela, no X, no voltar do Android ou arrastar para baixo devolve a foto
 * ao lugar dela no texto.
 */
import { icons } from './icons';
import { registrarCamada } from './layers';

const ZOOM_MAX = 4;
const ZOOM_DUPLO = 2.5;
const MOLA = 'cubic-bezier(0.22, 1, 0.36, 1)';

type Ponto = { x: number; y: number };
const dist = (a: Ponto, b: Ponto) => Math.hypot(a.x - b.x, a.y - b.y);
const meio = (a: Ponto, b: Ponto): Ponto => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const ponto = (t: Touch): Ponto => ({ x: t.clientX, y: t.clientY });

let aberta = false;

export function abrirFoto(origem: HTMLImageElement) {
  if (aberta || !origem.complete || !origem.naturalWidth) return;
  aberta = true;

  const raiz = document.createElement('div');
  raiz.className = 'foto-root';
  raiz.setAttribute('role', 'dialog');
  raiz.setAttribute('aria-modal', 'true');
  raiz.setAttribute('aria-label', 'Imagem ampliada');
  raiz.innerHTML = `
    <div class="foto-fundo"></div>
    <img class="foto-img" alt="${origem.alt.replace(/"/g, '&quot;')}" draggable="false">
    <button type="button" class="foto-fechar" aria-label="Fechar imagem">${icons.close}</button>
    <p class="foto-dica">Dois toques ou dois dedos para ampliar</p>`;
  const fundo = raiz.querySelector<HTMLElement>('.foto-fundo')!;
  const img = raiz.querySelector<HTMLImageElement>('.foto-img')!;
  img.src = origem.currentSrc || origem.src;

  // tamanho "encaixado" na tela, centralizado
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const proporcao = origem.naturalWidth / origem.naturalHeight;
  const w = Math.min(vw, (vh - 32) * proporcao);
  const h = w / proporcao;
  const base = { left: (vw - w) / 2, top: (vh - h) / 2 };
  Object.assign(img.style, { left: `${base.left}px`, top: `${base.top}px`, width: `${w}px`, height: `${h}px` });

  // estado do zoom: translate(x, y) scale(s), a partir do centro da foto
  let s = 1;
  let x = 0;
  let y = 0;
  const centro = () => ({ x: base.left + w / 2, y: base.top + h / 2 });

  const aplicar = (anima: string | false, raio?: number) => {
    img.style.transition = anima ? `transform ${anima}, border-radius ${anima}` : 'none';
    img.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
    if (raio !== undefined) img.style.borderRadius = `${raio}px`;
  };
  const opacidadeFundo = (o: number, anima = '') => {
    fundo.style.transition = anima ? `opacity ${anima}` : 'none';
    fundo.style.opacity = String(o);
  };

  /** Transformação que faz a foto ocupar exatamente o lugar da original no texto. */
  const noLugar = () => {
    const r = origem.getBoundingClientRect();
    const c = centro();
    return { s: r.width / w, x: r.left + r.width / 2 - c.x, y: r.top + r.height / 2 - c.y, visivel: r.bottom > 0 && r.top < vh };
  };

  /** Mantém a foto ampliada dentro da tela (centralizada no eixo em que ela cabe). */
  const limites = (sx: number, px: number, py: number) => {
    const fx = Math.max(0, (w * sx - vw) / 2);
    const fy = Math.max(0, (h * sx - vh) / 2);
    // o centro da foto parte de (base + w/2); com folga, ela pode andar até encostar na borda
    const cx = vw / 2 - centro().x;
    const cy = vh / 2 - centro().y;
    return { x: Math.min(cx + fx, Math.max(cx - fx, px)), y: Math.min(cy + fy, Math.max(cy - fy, py)) };
  };

  /** Zoom em torno de um ponto da tela (o ponto sob o dedo fica parado). */
  const zoomEm = (novo: number, f: Ponto, base0 = { s, x, y }) => {
    const c = centro();
    const k = novo / base0.s;
    s = novo;
    x = f.x - c.x - k * (f.x - c.x - base0.x);
    y = f.y - c.y - k * (f.y - c.y - base0.y);
  };

  // ---------- abrir ----------
  const ini = noLugar();
  s = ini.s;
  x = ini.x;
  y = ini.y;
  aplicar(false, 14 / ini.s);
  opacidadeFundo(0);
  document.body.appendChild(raiz);
  document.body.classList.add('no-scroll');
  origem.classList.add('foto-escondida');
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      s = 1;
      x = 0;
      y = 0;
      aplicar(`0.42s ${MOLA}`, 0);
      opacidadeFundo(1, '0.3s ease');
      raiz.classList.add('open');
    }),
  );
  setTimeout(() => raiz.classList.add('dica-some'), 2200);

  // ---------- fechar ----------
  const tirarCamada = registrarCamada(() => fechar());
  const onKey = (e: KeyboardEvent) => e.key === 'Escape' && fechar();
  document.addEventListener('keydown', onKey);
  let fechando = false;

  function fechar() {
    if (fechando) return;
    fechando = true;
    aberta = false;
    tirarCamada();
    document.removeEventListener('keydown', onKey);
    raiz.classList.remove('open');
    const alvo = noLugar();
    const acabar = () => {
      origem.classList.remove('foto-escondida');
      document.body.classList.remove('no-scroll');
      raiz.remove();
    };
    if (alvo.visivel) {
      // volta encolhendo para o lugar dela no texto
      s = alvo.s;
      x = alvo.x;
      y = alvo.y;
      aplicar(`0.36s ${MOLA}`, 14 / alvo.s);
      opacidadeFundo(0, '0.3s ease');
      setTimeout(acabar, 380);
    } else {
      img.style.transition = 'opacity 0.2s ease';
      img.style.opacity = '0';
      opacidadeFundo(0, '0.2s ease');
      setTimeout(acabar, 220);
    }
  }

  // ---------- toques ----------
  let gesto: 'nada' | 'arrastar' | 'pinca' | 'descer' = 'nada';
  let inicio: Ponto = { x: 0, y: 0 };
  let inicioEstado = { s, x, y };
  let pincaDist = 1;
  let pincaMeio: Ponto = { x: 0, y: 0 };
  let moveu = false;
  let ultimoToque = { t: 0, p: { x: 0, y: 0 } };
  let amostras: { t: number; y: number }[] = [];
  let ignorarClique = 0;

  raiz.addEventListener(
    'touchstart',
    (e) => {
      if (fechando) return;
      if (e.touches.length === 2) {
        const [a, b] = [ponto(e.touches[0]), ponto(e.touches[1])];
        gesto = 'pinca';
        pincaDist = dist(a, b) || 1;
        pincaMeio = meio(a, b);
        inicioEstado = { s, x, y };
        moveu = true;
        return;
      }
      if (e.touches.length !== 1) return;
      gesto = 'nada';
      moveu = false;
      inicio = ponto(e.touches[0]);
      inicioEstado = { s, x, y };
      amostras = [{ t: e.timeStamp, y: 0 }];
    },
    { passive: true },
  );

  raiz.addEventListener(
    'touchmove',
    (e) => {
      if (fechando) return;
      if (e.cancelable) e.preventDefault();
      if (gesto === 'pinca' && e.touches.length >= 2) {
        const [a, b] = [ponto(e.touches[0]), ponto(e.touches[1])];
        const m = meio(a, b);
        let novo = inicioEstado.s * (dist(a, b) / pincaDist);
        // passa um pouco dos limites com resistência, e volta ao soltar
        if (novo < 1) novo = 1 - (1 - novo) * 0.4;
        if (novo > ZOOM_MAX) novo = ZOOM_MAX + (novo - ZOOM_MAX) * 0.3;
        zoomEm(novo, pincaMeio, inicioEstado);
        x += m.x - pincaMeio.x;
        y += m.y - pincaMeio.y;
        aplicar(false);
        return;
      }
      if (e.touches.length !== 1) return;
      const p = ponto(e.touches[0]);
      const dx = p.x - inicio.x;
      const dy = p.y - inicio.y;
      if (gesto === 'nada') {
        if (Math.hypot(dx, dy) < 8) return;
        moveu = true;
        gesto = s > 1.01 ? 'arrastar' : 'descer';
      }
      if (gesto === 'arrastar') {
        const lim = limites(s, inicioEstado.x + dx, inicioEstado.y + dy);
        // além da borda anda pela metade (elástico)
        x = lim.x + (inicioEstado.x + dx - lim.x) * 0.35;
        y = lim.y + (inicioEstado.y + dy - lim.y) * 0.35;
        aplicar(false);
      } else if (gesto === 'descer') {
        x = dx * 0.5;
        y = dy;
        s = Math.max(0.75, 1 - Math.abs(dy) / 1400);
        aplicar(false);
        opacidadeFundo(Math.max(0.15, 1 - Math.abs(dy) / 380));
        amostras.push({ t: e.timeStamp, y: dy });
        if (amostras.length > 8) amostras.shift();
      }
    },
    { passive: false },
  );

  const soltar = (e: TouchEvent) => {
    if (fechando) return;
    if (gesto === 'pinca') {
      if (e.touches.length === 1) {
        // sobrou um dedo: continua arrastando a partir dele (ao soltar, a foto se ajeita)
        gesto = 'arrastar';
        inicio = ponto(e.touches[0]);
        inicioEstado = { s, x, y };
        return;
      }
      if (e.touches.length) return;
      gesto = 'nada';
      ignorarClique = e.timeStamp + 350;
      return assentar();
    }
    if (e.touches.length) return;
    const era = gesto;
    gesto = 'nada';
    if (era === 'arrastar') {
      ignorarClique = e.timeStamp + 350;
      return assentar();
    }
    if (era === 'descer') {
      ignorarClique = e.timeStamp + 350;
      const fim = amostras[amostras.length - 1];
      const ini0 = amostras.find((a) => fim.t - a.t <= 100) ?? amostras[0];
      const vel = fim.t > ini0.t && e.timeStamp - fim.t <= 80 ? Math.abs(fim.y - ini0.y) / (fim.t - ini0.t) : 0;
      if (Math.abs(y) > 110 || vel > 0.6) return fechar();
      s = 1;
      x = 0;
      y = 0;
      aplicar(`0.45s ${MOLA}`);
      opacidadeFundo(1, '0.3s ease');
      return;
    }
    // toque sem mover: dois toques seguidos ampliam (ou voltam ao normal)
    if (!moveu && e.changedTouches[0]) {
      const p = ponto(e.changedTouches[0]);
      const naFoto = (e.target as HTMLElement).closest('.foto-img');
      if (naFoto && e.timeStamp - ultimoToque.t < 300 && dist(p, ultimoToque.p) < 40) {
        ultimoToque = { t: 0, p };
        ignorarClique = e.timeStamp + 350;
        if (s > 1.01) {
          s = 1;
          x = 0;
          y = 0;
        } else {
          zoomEm(ZOOM_DUPLO, p);
          const lim = limites(s, x, y);
          x = lim.x;
          y = lim.y;
        }
        aplicar(`0.4s ${MOLA}`);
        return;
      }
      ultimoToque = { t: e.timeStamp, p };
    }
  };
  raiz.addEventListener('touchend', soltar);
  raiz.addEventListener('touchcancel', soltar);

  /** Depois de um gesto: volta para dentro dos limites de zoom e de posição. */
  function assentar() {
    if (s < 1.01) {
      s = 1;
      x = 0;
      y = 0;
    } else {
      if (s > ZOOM_MAX) zoomEm(ZOOM_MAX, { x: vw / 2, y: vh / 2 });
      const lim = limites(s, x, y);
      x = lim.x;
      y = lim.y;
    }
    aplicar(`0.4s ${MOLA}`);
  }

  // toque fora da foto (ou no X) fecha; na foto, não faz nada (dois toques ampliam)
  raiz.addEventListener('click', (e) => {
    if (e.timeStamp < ignorarClique) return;
    const t = e.target as HTMLElement;
    if (t.closest('.foto-fechar') || !t.closest('.foto-img')) fechar();
  });
}
