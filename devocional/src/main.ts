import '@fontsource/noto-serif/latin-400.css';
import '@fontsource/noto-serif/latin-400-italic.css';
import '@fontsource/noto-serif/latin-600.css';
import './styles/main.css';

import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { SplashScreen } from '@capacitor/splash-screen';
import { iniciarDayWatch } from './core/daywatch';
import { aplicarEscala } from './core/textsize';
import { carregarEstado, state } from './core/state';
import { carregarOnline } from './core/sincronia';
import { abrirLink, atualizarOnline } from './ui/online-ui';
import { atualizarCpb, ligarCpb } from './ui/cpb-ui';
import { esconderBalao } from './ui/feedback';
import { devocionaisView } from './ui/devocionais';
import { homeView } from './ui/home';
import { fecharMenu, menuAberto, montarMenu } from './ui/menu';
import { atualizarNav, montarNav } from './ui/nav';
import { readerView } from './ui/reader';
import { lerRota, onRota, profundidade, rotaPai, rotaRetorno, tomarDirecao, trocarPara, voltar, type Rota } from './ui/router';
import { fecharCamadaTopo } from './ui/layers';
import { bibliaView, grifosView } from './ui/biblia/inicio';
import { livroView } from './ui/biblia/livro';
import { capituloView } from './ui/biblia/capitulo';
import { iniciarTema } from './ui/theme';
import { licaoView, trimestreView } from './ui/licao/inicio';
import { trimestresView } from './ui/licao/trimestres';
import { semanaView } from './ui/licao/semana';
import { estudoView } from './ui/licao/estudo';
import { prepararLicao } from './ui/licao/sincronizar';
import type { View } from './ui/view';

const app = document.getElementById('app')!;
let desmontar: (() => void) | null = null;

function viewDe(r: Rota): View {
  switch (r.nome) {
    case 'ler':
      return readerView(r.data);
    case 'devocionais':
      return devocionaisView();
    case 'biblia':
      return bibliaView;
    case 'grifos':
      return grifosView;
    case 'livro':
      return livroView(r.livro);
    case 'capitulo':
      return capituloView(r.livro, r.cap, r.verso);
    case 'licao':
      return licaoView;
    case 'trimestres':
      return trimestresView;
    case 'trimestre':
      return trimestreView(r.q);
    case 'semana':
      return semanaView(r.q, r.l);
    case 'estudo':
      return estudoView(r.q, r.l, r.d);
    default:
      return homeView;
  }
}

const LICAO = new Set<Rota['nome']>(['licao', 'trimestres', 'trimestre', 'semana', 'estudo']);
let anterior: Rota | null = null;

/** Direção da animação: entrar numa tela mais "funda" desliza da direita; voltar, da esquerda; trocar de aba, sobe suave. */
function direcao(de: Rota | null, para: Rota): 'avancar' | 'voltar' | 'aba' {
  const dica = tomarDirecao();
  if (dica) return dica;
  if (!de) return 'aba';
  const a = profundidade(de);
  const b = profundidade(para);
  if (b === 0 && a === 0) return 'aba';
  if (b > a) return 'avancar';
  if (b < a) return 'voltar';
  return 'aba';
}

function renderRota() {
  const r = lerRota();
  document.documentElement.dataset.nav = direcao(anterior, r);
  anterior = r;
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
  // devocionais do site da CPB: hoje, os dias que faltam no mês e os próximos (ver core/cpb-sync.ts)
  void atualizarCpb();
  ligarCpb();
  // guarda a lição da semana para ler sem internet (depois que a tela inicial já apareceu)
  setTimeout(() => void prepararLicao(), 1500);

  if (Capacitor.isNativePlatform()) {
    App.addListener('backButton', () => {
      if (menuAberto()) return fecharMenu();
      if (fecharCamadaTopo()) return;
      const r = lerRota();
      const pai = rotaPai(r);
      if (!pai) return App.exitApp();
      if (r.nome === 'ler') return voltar(pai); // a Leitura é empilhada (pode ter vindo da aba Devocionais)
      if ((r.nome === 'capitulo' || LICAO.has(r.nome)) && rotaRetorno()) return voltar(rotaRetorno()!);
      if (LICAO.has(r.nome)) return voltar(pai); // telas da lição são empilhadas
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
    App.addListener('resume', () => {
      void atualizarOnline();
      void atualizarCpb();
      void prepararLicao();
    });
    requestAnimationFrame(() => SplashScreen.hide({ fadeOutDuration: 200 }).catch(() => {}));
  }
}

void iniciar();
