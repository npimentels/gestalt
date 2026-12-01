import { icons } from './icons';
import { abrirMenu } from './menu';
import { trocarPara, type Rota } from './router';

let nav: HTMLElement;

export function montarNav(): HTMLElement {
  nav = document.createElement('nav');
  nav.className = 'bottom-nav';
  nav.setAttribute('aria-label', 'Navegação principal');
  nav.innerHTML = `
    <button type="button" data-tab="home" aria-label="Início">${icons.home}</button>
    <button type="button" data-tab="historico" aria-label="Histórico">${icons.history}</button>
    <button type="button" data-tab="menu" aria-label="Menu" aria-haspopup="dialog">${icons.menu}</button>`;
  nav.addEventListener('click', (e) => {
    const tab = (e.target as HTMLElement).closest<HTMLElement>('[data-tab]')?.dataset.tab;
    if (tab === 'home') trocarPara({ nome: 'home' });
    else if (tab === 'historico') trocarPara({ nome: 'historico' });
    else if (tab === 'menu') abrirMenu();
  });
  return nav;
}

export function atualizarNav(r: Rota) {
  nav.classList.toggle('hidden', r.nome === 'ler');
  nav.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => {
    const on = b.dataset.tab === r.nome;
    b.classList.toggle('active', on);
    if (on) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
}
