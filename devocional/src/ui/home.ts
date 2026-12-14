import { formatDiaMes, weekday, type ISODate } from '../core/dates';
import { carregarLivro, citar, devocionalDoDia, type Devocional } from '../core/content';
import {
  calcularSequencia,
  lidoNoPrazo,
  PUBLICOS,
  PUBLICO_LABEL,
  STATUS_LABEL,
  statusDoDia,
  ultimosDias,
} from '../core/reading';
import { alternarFavorito, isFavorito, setPublico, state, subscribe } from '../core/state';
import { esc, html, reducedMotion, replayClass } from './dom';
import { mostrarBalao } from './feedback';
import { icons } from './icons';
import { carregarPainel, continuarBibliaHTML, versiculoDoDiaHTML } from './home-biblia';
import { abrirDoInicio, irPara, trocarPara } from './router';
import type { View } from './view';

// Lembra se o foguinho já estava aceso, para animar só quando acende.
let foguinhoAceso: { dia: ISODate; aceso: boolean } | null = null;

function cardHTML(dev: Devocional | null, data: ISODate): string {
  if (!dev) {
    return html`
      <div class="empty">
        <div class="empty-icon">${icons.book}</div>
        <p class="empty-title">Ainda não há devocional cadastrado para este dia</p>
        <p class="empty-sub">Experimente outro público ou volte amanhã.</p>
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

function jornadaHTML(hoje: ISODate): string {
  const dias = ultimosDias(hoje, 10);
  const quadrados = dias
    .map((d, i) => {
      const st = statusDoDia(d, hoje, state.leituras);
      const extra = d === hoje ? ' is-today' : '';
      return `<button type="button" class="sq sq-${st}${extra}" style="--i:${i}" data-dia="${d}"
        aria-label="${esc(formatDiaMes(d))}: ${STATUS_LABEL[st]}"></button>`;
    })
    .join('');
  return html`
    <div class="journey-head">
      <h3>Sua jornada</h3>
      <span class="muted">Últimos 10 dias</span>
    </div>
    <div class="journey-track">
      <div class="journey-line" aria-hidden="true"></div>
      ${quadrados}
    </div>
    <div class="legend" aria-hidden="true">
      <span><i class="dot sq-prazo"></i>No prazo</span>
      <span><i class="dot sq-atrasado"></i>Atrasado</span>
      <span><i class="dot sq-nao_lido"></i>Não lido</span>
    </div>`;
}

export const homeView: View = {
  mount(el) {
    let ativo = true;
    let hojeRender = '';
    let publicoRender = state.publico;
    let leiturasRender = state.leituras;
    let importadosRender = state.importados;

    const render = async (animar: boolean) => {
      const hoje = state.hoje;
      hojeRender = hoje;
      publicoRender = state.publico;
      leiturasRender = state.leituras;
      importadosRender = state.importados;
      const [livro, painel] = await Promise.all([
        carregarLivro(state.publico),
        carregarPainel(hoje, state.bibliaPos),
      ]);
      if (!ativo) return;
      const dev = devocionalDoDia(livro, hoje);
      const seq = calcularSequencia(state.leituras, hoje);
      const aceso = lidoNoPrazo(hoje, state.leituras);
      const acendeu =
        aceso && !(foguinhoAceso && foguinhoAceso.dia === hoje && foguinhoAceso.aceso);
      foguinhoAceso = { dia: hoje, aceso };

      el.innerHTML = html`
        <section class="screen home ${animar ? 'enter' : ''}">
          <header class="home-head">
            <div>
              <p class="weekday">${weekday(hoje)}</p>
              <h1 class="date-big">${formatDiaMes(hoje)}</h1>
            </div>
            <button type="button" class="streak ${aceso ? 'lit' : ''}" data-streak
              aria-label="Sequência de ${seq} ${seq === 1 ? 'dia lido' : 'dias lidos'}">
              <span class="flame">${icons.flame}</span><span class="streak-n">${seq}</span>
            </button>
          </header>

          <div class="pills" role="tablist" aria-label="Público">
            ${PUBLICOS.map(
              (p) => `<button type="button" role="tab" class="pill ${p === state.publico ? 'active' : ''}"
                aria-selected="${p === state.publico}" data-publico="${p}">${PUBLICO_LABEL[p]}</button>`,
            ).join('')}
          </div>

          <article class="card dev-card" data-card>${cardHTML(dev, hoje)}</article>

          ${versiculoDoDiaHTML(painel.vdia)}
          ${continuarBibliaHTML(painel.pos, hoje)}

          <section class="card journey" aria-label="Sua jornada">${jornadaHTML(hoje)}</section>
        </section>`;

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
      const sq = t.closest<HTMLElement>('[data-dia]');
      if (sq) {
        const st = statusDoDia(sq.dataset.dia!, state.hoje, state.leituras);
        mostrarBalao(sq, STATUS_LABEL[st]);
        return;
      }
      const streak = t.closest<HTMLElement>('[data-streak]');
      if (streak) {
        const n = calcularSequencia(state.leituras, state.hoje);
        mostrarBalao(streak, `Sequência de ${n} ${n === 1 ? 'dia lido' : 'dias lidos'}!`);
      }
    };

    const unsub = subscribe(() => {
      if (state.hoje !== hojeRender) void render(true);
      // leituras substituídas (restauração de backup): redesenha sem animar
      else if (state.leituras !== leiturasRender || state.importados !== importadosRender) void render(false);
      else if (state.publico !== publicoRender) void trocarPublico();
    });

    void render(true);

    return () => {
      ativo = false;
      unsub();
      el.onclick = null;
    };
  },
};
