import '@fontsource/literata/latin-400.css';
import '@fontsource/literata/latin-400-italic.css';
import '@fontsource/literata/latin-600.css';
import '../../devocional/src/styles/main.css';
import './styles/editor.css';

import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { fecharVisor } from './ui/visor';
import { carregar, processar } from './core/editor';
import { configView } from './ui/config';
import { inicioView } from './ui/inicio';
import { previaView } from './ui/previa';
import { rascunhoView } from './ui/rascunho';
import { aoNavegar, rotaAtual, voltar, type Rota } from './ui/rotas';

const app = document.getElementById('app')!;
let desmontar: (() => void) | null = null;
let ultima = '';

function mostrar(r: Rota) {
  fecharVisor();
  desmontar?.();
  const chave = JSON.stringify(r);
  const nova = chave !== ultima;
  ultima = chave;
  switch (r.tela) {
    case 'rascunho':
      desmontar = rascunhoView(app, r.id);
      break;
    case 'previa':
      desmontar = previaView(app, r.id);
      break;
    case 'config':
      desmontar = configView(app);
      break;
    default:
      desmontar = inicioView(app);
  }
  if (nova) app.querySelector('.screen')?.classList.add('enter');
}

// tema segue o sistema
const mq = matchMedia('(prefers-color-scheme: dark)');
const tema = () => {
  document.documentElement.dataset.theme = mq.matches ? 'dark' : 'light';
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', mq.matches ? '#131210' : '#F6F4EF');
};
mq.addEventListener('change', tema);
tema();

void carregar().then(() => {
  aoNavegar((r) => {
    mostrar(r);
    if (r.tela !== 'inicio') window.scrollTo(0, 0);
  });
  mostrar(rotaAtual());
});

if (Capacitor.isNativePlatform()) {
  void App.addListener('backButton', () => {
    if (fecharVisor()) return;
    if (document.querySelector('.dialog-backdrop')) {
      document.querySelector<HTMLElement>('.dialog-backdrop [data-r="0"]')?.click();
      return;
    }
    if (!voltar()) void App.exitApp();
  });
  // volta do segundo plano: continua a fila (ex.: a internet voltou)
  void App.addListener('resume', () => void processar());
}
