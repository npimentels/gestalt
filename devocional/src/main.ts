import '@fontsource/lora/latin-400.css';
import '@fontsource/lora/latin-400-italic.css';
import '@fontsource/lora/latin-600.css';
import './styles/main.css';

import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { SplashScreen } from '@capacitor/splash-screen';
import { iniciarDayWatch } from './core/daywatch';
import { aplicarEscala } from './core/textsize';
import { carregarEstado, state } from './core/state';
import { esconderBalao } from './ui/feedback';
import { historyView } from './ui/history';
import { homeView } from './ui/home';
import { fecharMenu, menuAberto, montarMenu } from './ui/menu';
import { atualizarNav, montarNav } from './ui/nav';
import { readerView } from './ui/reader';
import { lerRota, onRota, voltar, type Rota } from './ui/router';
import { iniciarTema } from './ui/theme';
import type { View } from './ui/view';

const app = document.getElementById('app')!;
let desmontar: (() => void) | null = null;

function viewDe(r: Rota): View {
  switch (r.nome) {
    case 'ler':
      return readerView(r.data);
    case 'historico':
      return historyView(r.mes);
    default:
      return homeView;
  }
}

function renderRota() {
  const r = lerRota();
  esconderBalao();
  fecharMenu();
  desmontar?.();
  window.scrollTo(0, 0);
  desmontar = viewDe(r).mount(app);
  atualizarNav(r);
}

async function iniciar() {
  await carregarEstado();
  aplicarEscala(state.tamanhoTexto);
  iniciarTema();
  document.body.append(montarNav(), montarMenu());
  onRota(renderRota);
  renderRota();
  iniciarDayWatch();

  if (Capacitor.isNativePlatform()) {
    App.addListener('backButton', () => {
      if (menuAberto()) return fecharMenu();
      const r = lerRota();
      if (r.nome === 'home') return App.exitApp();
      voltar({ nome: 'home' });
    });
    requestAnimationFrame(() => SplashScreen.hide({ fadeOutDuration: 200 }).catch(() => {}));
  }
}

void iniciar();
