import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { setTema, state, type Tema } from '../core/state';

const mq = window.matchMedia('(prefers-color-scheme: dark)');

function resolver(t: Tema): 'light' | 'dark' {
  if (t === 'auto') return mq.matches ? 'dark' : 'light';
  return t === 'escuro' ? 'dark' : 'light';
}

export function aplicarTema() {
  const efetivo = resolver(state.tema);
  const root = document.documentElement;
  if (root.dataset.theme !== efetivo) root.dataset.theme = efetivo;
  const cor = getComputedStyle(root).getPropertyValue('--bg').trim();
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', cor);
  if (Capacitor.isNativePlatform()) {
    // Style.Dark = ícones claros (para fundo escuro)
    StatusBar.setStyle({ style: efetivo === 'dark' ? Style.Dark : Style.Light }).catch(() => {});
  }
}

export function iniciarTema() {
  aplicarTema();
  mq.addEventListener('change', () => state.tema === 'auto' && aplicarTema());
}

/**
 * Botão da tela inicial: troca entre claro e escuro (a partir do tema que está na tela, mesmo no "Auto").
 * As cores mudam com uma transição curta, só durante a troca.
 */
export async function alternarTema() {
  const proximo: Tema = resolver(state.tema) === 'dark' ? 'claro' : 'escuro';
  const root = document.documentElement;
  const suave = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (suave) root.classList.add('trocando-tema');
  await setTema(proximo);
  aplicarTema();
  if (suave) setTimeout(() => root.classList.remove('trocando-tema'), 450);
}
