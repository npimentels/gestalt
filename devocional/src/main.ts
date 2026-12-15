import '@fontsource/literata/latin-400.css';
import '@fontsource/literata/latin-400-italic.css';
import '@fontsource/literata/latin-600.css';
import './styles/main.css';

import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { SplashScreen } from '@capacitor/splash-screen';
import { iniciarDayWatch } from './core/daywatch';
import { aplicarEscala } from './core/textsize';
import { carregarEstado, state } from './core/state';
import { carregarOnline } from './core/sincronia';
import { abrirLink, atualizarOnline } from './ui/online-ui';
import { esconderBalao } from './ui/feedback';
import { historyView } from './ui/history';
import { homeView } from './ui/home';
import { fecharMenu, menuAberto, montarMenu } from './ui/menu';
import { atualizarNav, montarNav } from './ui/nav';
import { readerView } from './ui/reader';
import { lerRota, onRota, rotaPai, trocarPara, veioDoInicio, voltar, type Rota } from './ui/router';
import { fecharCamadaTopo } from './ui/layers';
import { bibliaView, grifosView } from './ui/biblia/inicio';
import { livroView } from './ui/biblia/livro';
import { capituloView } from './ui/biblia/capitulo';
import { iniciarTema } from './ui/theme';
import type { View } from './ui/view';

const app = document.getElementById('app')!;
let desmontar: (() => void) | null = null;

function viewDe(r: Rota): View {
  switch (r.nome) {
    case 'ler':
      return readerView(r.data);
    case 'historico':
      return historyView();
    case 'biblia':
      return bibliaView;
    case 'grifos':
      return grifosView;
    case 'livro':
      return livroView(r.livro);
    case 'capitulo':
      return capituloView(r.livro, r.cap, r.verso);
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
  await carregarOnline();
  aplicarEscala(state.tamanhoTexto);
  iniciarTema();
  document.body.append(montarNav(), montarMenu());
  onRota(renderRota);
  renderRota();
  iniciarDayWatch();
  void atualizarOnline();

  if (Capacitor.isNativePlatform()) {
    App.addListener('backButton', () => {
      if (menuAberto()) return fecharMenu();
      if (fecharCamadaTopo()) return;
      const r = lerRota();
      const pai = rotaPai(r);
      if (!pai) return App.exitApp();
      if (r.nome === 'ler') return voltar(pai); // a Leitura é empilhada (pode ter vindo do histórico)
      if (r.nome === 'capitulo' && veioDoInicio()) return voltar({ nome: 'home' });
      trocarPara(pai);
    });
    // link "Conectar o app" vindo do Devocional Editor
    App.addListener('appUrlOpen', ({ url }) => void abrirLink(url));
    App.getLaunchUrl()
      .then((r) => {
        if (r?.url) void abrirLink(r.url);
      })
      .catch(() => {});
    // voltou ao app: confere se chegou devocional novo (no máximo a cada 10 min)
    App.addListener('resume', () => void atualizarOnline());
    requestAnimationFrame(() => SplashScreen.hide({ fadeOutDuration: 200 }).catch(() => {}));
  }
}

void iniciar();
