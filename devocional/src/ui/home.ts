import { formatDiaMes, weekday, type ISODate } from '../core/dates';
import { carregarLivro, citar, devocionalDoDia, type Devocional } from '../core/content';
import { avisoCpb } from '../core/cpb-sync';
import { ativoNoPrazo, calcularSequencia, PUBLICOS_ATIVOS, PUBLICO_LABEL, STATUS_LABEL, statusAtividade } from '../core/reading';
import { saudacao } from '../core/saudacao';
import { alternarFavorito, isFavorito, licaoEstudada, licaoNoPrazo, setPublico, state, subscribe } from '../core/state';
import { capitalize as capitalizar, esc, html, reducedMotion, replayClass } from './dom';
import { mostrarBalao } from './feedback';
import { icons } from './icons';
import { carregarPainel, continuarBibliaHTML, versiculoDoDiaHTML } from './home-biblia';
import { abrirDoInicio, irPara, trocarPara } from './router';
import type { View } from './view';
import { jornadaHTML, mesDe, mudarMes, type MesVisto } from './jornada';
import { abrirNome } from './nome';
import { abrirSequencia } from './sequencia';
import { alternarTema } from './theme';
import { abrirCardLicao, atualizarCardLicao, cardLicaoInicial, detalheLicao } from './licao/card';
import { aoChegarNovidade, aoMudarDownload, andamentoDownload } from './licao/sincronizar';

// Pergunta o nome só uma vez por abertura do app (e só se nunca perguntou).
let nomeJaPedido = false;

function saudacaoHTML(): string {
  const s = saudacao();
  return state.nome ? `${s}, <span class="greet-nome">${esc(state.nome)}</span>` : `${s}!`;
}

// Lembra se o foguinho já estava aceso, para animar só quando acende.
let foguinhoAceso: { dia: ISODate; aceso: boolean } | null = null;

/** Título de seção da tela inicial: ícone, nome e um detalhe à direita (ex.: "Adulto", "Lição 12"). */
const tituloSecao = (icone: string, nome: string, detalhe: string, attr = '') =>
  `<h2 class="sec-tit"><span class="sec-ic" aria-hidden="true">${icone}</span><span>${nome}</span><small ${attr}>${esc(detalhe)}</small></h2>`;

function cardHTML(dev: Devocional | null, data: ISODate): string {
  if (!dev) {
    return html`
      <div class="empty">
        <div class="empty-icon">${icons.book}</div>
        <p class="empty-title">Ainda não há devocional cadastrado para este dia</p>
        <p class="empty-sub">${esc(avisoCpb() ?? 'Com internet, ele chega sozinho do site da CPB.')}</p>
      </div>`;
  }
  const fav = isFavorito(data);
  return html`
    <div class="card-top">
      <span class="tag">${esc(dev.categoria)}</span>
      <button type="button" class="icon-btn fav ${fav ? 'on' : ''}" data-fav
        aria-label="${fav ? 'Remover dos favoritos' : 'Favoritar'}" aria-pressed="${fav}">${icons.heart}</button>
    </div>
    <h2 class="dev-title">${esc(dev.titulo)}</h2>
    <p class="verse">${esc(citar(dev.versiculo))}</p>
    <p class="ref">${esc(dev.referencia)}</p>
    <button type="button" class="btn btn-primary btn-block" data-ler>
      Ler devocional ${icons.arrowRight}
    </button>`;
}

export const homeView: View = {
  mount(el) {
    let ativo = true;
    let hojeRender = '';
    let publicoRender = state.publico;
    let leiturasRender = state.leituras;
    let importadosRender = state.importados;
    let cpbRender = state.cpb;
    let cpbMetaRender = state.cpbMeta;
    let nomeRender = state.nome;
    let estudosRender = state.estudos;
    let edicaoRender = state.edicao;
    let mesVisto: MesVisto = mesDe(state.hoje);

    const render = async (animar: boolean) => {
      const hoje = state.hoje;
      hojeRender = hoje;
      publicoRender = state.publico;
      leiturasRender = state.leituras;
      importadosRender = state.importados;
      cpbRender = state.cpb;
      cpbMetaRender = state.cpbMeta;
      nomeRender = state.nome;
      estudosRender = state.estudos;
      edicaoRender = state.edicao;
      if (mesVisto.ano * 12 + mesVisto.mes > mesDe(hoje).ano * 12 + mesDe(hoje).mes) mesVisto = mesDe(hoje);
      const [livro, painel] = await Promise.all([
        carregarLivro(state.publico),
        carregarPainel(hoje, state.bibliaPos),
      ]);
      if (!ativo) return;
      const dev = devocionalDoDia(livro, hoje);
      const seq = calcularSequencia(state.leituras, hoje, licaoNoPrazo());
      const aceso = ativoNoPrazo(hoje, state.leituras, licaoNoPrazo());
      const acendeu =
        aceso && !(foguinhoAceso && foguinhoAceso.dia === hoje && foguinhoAceso.aceso);
      foguinhoAceso = { dia: hoje, aceso };

      el.innerHTML = html`
        <section class="screen home ${animar ? 'enter' : ''}">
          <header class="home-head">
            <div class="greet-box">
              <p class="greet-date">${capitalizar(weekday(hoje))}, ${formatDiaMes(hoje)}</p>
              <h1 class="greet" data-greet>${saudacaoHTML()}</h1>
            </div>
            <div class="head-acoes">
              <button type="button" class="tema-btn" data-tema-btn aria-label="Trocar tema (claro ou escuro)">
                <span class="tema-lua">${icons.moon}</span><span class="tema-sol">${icons.sun}</span>
              </button>
              <button type="button" class="streak ${aceso ? 'lit' : ''}" data-streak
                aria-label="Sequência de ${seq} ${seq === 1 ? 'dia seguido' : 'dias seguidos'}">
                <span class="flame">${icons.flame}</span><span class="streak-n">${seq}</span>
              </button>
            </div>
          </header>

          <div class="pills" role="tablist" aria-label="Público">
            ${PUBLICOS_ATIVOS.map(
              (p) => `<button type="button" role="tab" class="pill ${p === state.publico ? 'active' : ''}"
                aria-selected="${p === state.publico}" data-publico="${p}">${PUBLICO_LABEL[p]}</button>`,
            ).join('')}
          </div>

          ${tituloSecao(icons.devocionais, 'Devocional de hoje', PUBLICO_LABEL[state.publico], 'data-sec-publico')}
          <article class="card dev-card" data-card>${cardHTML(dev, hoje)}</article>

          ${tituloSecao(icons.licao, 'Escola Sabatina', detalheLicao(), 'data-sec-licao')}
          ${cardLicaoInicial()}

          ${tituloSecao(icons.bible, 'Bíblia', painel.vdia ? 'Versículo do dia' : '')}
          ${versiculoDoDiaHTML(painel.vdia)}
          ${continuarBibliaHTML(painel.pos, hoje)}

          ${tituloSecao(icons.flame, 'Sua jornada', '')}
          <section class="card journey" aria-label="Sua jornada" data-jornada>${jornadaHTML(hoje, mesVisto, animar)}</section>
        </section>`;

      void atualizarCardLicao(el, () => ativo);

      if (!state.nomePerguntado && !nomeJaPedido) {
        nomeJaPedido = true;
        setTimeout(() => ativo && abrirNome(true), 600);
      }

      if (acendeu && !reducedMotion()) {
        const f = el.querySelector('.streak .flame');
        if (f) setTimeout(() => replayClass(f, 'bounce'), 250);
      }
    };

    const trocarPublico = async () => {
      publicoRender = state.publico;
      el.querySelectorAll<HTMLElement>('[data-publico]').forEach((b) => {
        const on = b.dataset.publico === state.publico;
        b.classList.toggle('active', on);
        b.setAttribute('aria-selected', String(on));
      });
      const pub = el.querySelector('[data-sec-publico]');
      if (pub) pub.textContent = PUBLICO_LABEL[state.publico];
      const card = el.querySelector<HTMLElement>('[data-card]');
      if (!card) return;
      const livro = await carregarLivro(state.publico);
      if (!ativo) return;
      const trocar = () => {
        card.innerHTML = cardHTML(devocionalDoDia(livro, state.hoje), state.hoje);
        card.classList.remove('swap-out');
        replayClass(card, 'swap-in');
      };
      if (reducedMotion()) return trocar();
      card.classList.add('swap-out');
      setTimeout(trocar, 120);
    };

    el.onclick = async (e) => {
      const t = e.target as HTMLElement;
      const pub = t.closest<HTMLElement>('[data-publico]');
      if (pub) {
        await setPublico(pub.dataset.publico as typeof state.publico);
        return;
      }
      const fav = t.closest<HTMLElement>('[data-fav]');
      if (fav) {
        const on = await alternarFavorito(state.hoje);
        fav.classList.toggle('on', on);
        fav.setAttribute('aria-pressed', String(on));
        fav.setAttribute('aria-label', on ? 'Remover dos favoritos' : 'Favoritar');
        if (on) replayClass(fav, 'bounce');
        return;
      }
      const es = t.closest<HTMLElement>('[data-es]');
      if (es && !es.classList.contains('es-carregando')) {
        abrirCardLicao(es.dataset.es ?? '');
        return;
      }
      if (t.closest('[data-ler]')) {
        irPara({ nome: 'ler', data: state.hoje });
        return;
      }
      const vdia = t.closest<HTMLElement>('[data-vdia]')?.dataset.vdia;
      if (vdia) {
        const [livro, cap, verso] = vdia.split('.');
        abrirDoInicio({ nome: 'capitulo', livro, cap: Number(cap), verso: Number(verso) });
        return;
      }
      if (t.closest('[data-continuar-biblia]')) {
        const p = state.bibliaPos;
        if (p) abrirDoInicio({ nome: 'capitulo', livro: p.livro, cap: p.cap, verso: p.verso });
        else trocarPara({ nome: 'biblia' });
        return;
      }
      const mes = t.closest<HTMLButtonElement>('[data-mes]');
      if (mes) {
        if (mes.disabled) return;
        mesVisto = mudarMes(mesVisto, Number(mes.dataset.mes), state.hoje);
        const j = el.querySelector<HTMLElement>('[data-jornada]');
        if (j) j.innerHTML = jornadaHTML(state.hoje, mesVisto, false);
        return;
      }
      const dia = t.closest<HTMLElement>('[data-dia]');
      if (dia) {
        const d = dia.dataset.dia!;
        const st = statusAtividade(d, state.hoje, state.leituras, licaoNoPrazo(), licaoEstudada());
        if (st === 'futuro') return mostrarBalao(dia, 'Ainda não chegou');
        // o devocional de dias passados abre só dentro do mês atual (como na aba Devocionais)
        if (d.slice(0, 7) !== state.hoje.slice(0, 7)) return mostrarBalao(dia, STATUS_LABEL[st]);
        const livro = await carregarLivro(state.publico);
        if (devocionalDoDia(livro, d)) irPara({ nome: 'ler', data: d });
        else mostrarBalao(dia, 'Sem conteúdo cadastrado');
        return;
      }
      if (t.closest('[data-streak]')) abrirSequencia();
      if (t.closest('[data-tema-btn]')) void alternarTema();
    };

    const unsub = subscribe(() => {
      if (state.hoje !== hojeRender) void render(true);
      // leituras substituídas (restauração de backup): redesenha sem animar
      else if (state.leituras !== leiturasRender || state.importados !== importadosRender || state.cpb !== cpbRender || state.cpbMeta !== cpbMetaRender || state.estudos !== estudosRender) void render(false);
      else if (state.edicao !== edicaoRender) {
        edicaoRender = state.edicao;
        void atualizarCardLicao(el, () => ativo);
      }
      else if (state.nome !== nomeRender) {
        nomeRender = state.nome;
        const g = el.querySelector('[data-greet]');
        if (g) g.innerHTML = saudacaoHTML();
      }
      else if (state.publico !== publicoRender) void trocarPublico();
    });

    void render(true);

    // o trimestre terminou de baixar (ou chegou novidade): o card pode mudar
    let baixava = andamentoDownload().baixando;
    const unsubD = aoMudarDownload(() => {
      const agora = andamentoDownload().baixando;
      if (baixava && !agora) void atualizarCardLicao(el, () => ativo);
      baixava = agora;
    });
    const unsubN = aoChegarNovidade(() => void atualizarCardLicao(el, () => ativo));

    // a saudação acompanha a hora (ex.: app aberto de manhã e retomado à tarde)
    const onVis = () => {
      const g = el.querySelector('[data-greet]');
      if (document.visibilityState === 'visible' && g) g.innerHTML = saudacaoHTML();
    };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      ativo = false;
      document.removeEventListener('visibilitychange', onVis);
      unsub();
      unsubD();
      unsubN();
      el.onclick = null;
    };
  },
};
