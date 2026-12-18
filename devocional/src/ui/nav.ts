import { abrirMenu } from './menu';
import { navIcones } from './nav-icones';
import { abaDe, trocarPara, type Rota } from './router';

let nav: HTMLElement;

// Nas telas de leitura a barra se recolhe enquanto a pessoa lê (rolando para baixo)
// e volta ao rolar para cima, no começo e no fim do texto.
const LEITURA = new Set<Rota['nome']>(['ler', 'capitulo', 'estudo']);
let emLeitura = false;
let ultimoY = 0;
let acumulado = 0;

function aoRolar() {
  if (!emLeitura) return;
  const y = Math.max(0, window.scrollY);
  const d = y - ultimoY;
  ultimoY = y;
  // muda de direção: recomeça a contar
  if ((d > 0 && acumulado < 0) || (d < 0 && acumulado > 0)) acumulado = 0;
  acumulado += d;
  const fim = window.innerHeight + y >= document.documentElement.scrollHeight - 120;
  if (y < 80 || fim || acumulado < -24) nav.classList.remove('recolhida');
  else if (acumulado > 24) nav.classList.add('recolhida');
}

export function montarNav(): HTMLElement {
  nav = document.createElement('nav');
  nav.className = 'bottom-nav';
  nav.setAttribute('aria-label', 'Navegação principal');
  // A aba aberta se alarga numa pílula com o nome; as outras mostram só o ícone.
  const aba = (tab: keyof typeof navIcones, nome: string, extra = '') =>
    `<button type="button" data-tab="${tab}" aria-label="${nome}"${extra}><span class="nv-ic">${navIcones[tab]}</span><span class="nv-nome" aria-hidden="true">${nome}</span></button>`;
  nav.innerHTML = [
    aba('home', 'Início'),
    aba('biblia', 'Bíblia'),
    aba('licao', 'Lição'),
    aba('devocionais', 'Devocional'),
    aba('menu', 'Menu', ' aria-haspopup="dialog"'),
  ].join('');
  window.addEventListener('scroll', aoRolar, { passive: true });
  nav.addEventListener('click', (e) => {
    const tab = (e.target as HTMLElement).closest<HTMLElement>('[data-tab]')?.dataset.tab;
    if (tab === 'home') trocarPara({ nome: 'home' });
    else if (tab === 'biblia') trocarPara({ nome: 'biblia' });
    else if (tab === 'licao') trocarPara({ nome: 'licao' });
    else if (tab === 'devocionais') trocarPara({ nome: 'devocionais' });
    else if (tab === 'menu') abrirMenu();
  });
  return nav;
}

export function atualizarNav(r: Rota) {
  emLeitura = LEITURA.has(r.nome);
  ultimoY = window.scrollY;
  acumulado = 0;
  nav.classList.remove('recolhida'); // ao abrir uma tela, a barra aparece
  const aba = abaDe(r);
  nav.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => {
    const on = b.dataset.tab === aba;
    b.classList.toggle('active', on);
    if (on) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
}
