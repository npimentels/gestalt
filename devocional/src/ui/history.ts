import { datesOfMonth, fromISO, MESES, weekdayShort } from '../core/dates';
import { carregarLivro, devocionalDoDia } from '../core/content';
import { STATUS_LABEL, statusDoDia } from '../core/reading';
import { isFavorito, state, subscribe } from '../core/state';
import { esc, html } from './dom';
import { mostrarBalao } from './feedback';
import { icons } from './icons';
import { irPara } from './router';
import type { View } from './view';

/**
 * Calendário do mês atual: os devocionais já liberados do mês podem ser abertos.
 * Quando o mês vira, o calendário passa para o novo mês (os anteriores não ficam acessíveis).
 */
export function historyView(): View {
  return {
    mount(el) {
      let ativo = true;
      let hojeRender = '';
      let dadosRender: unknown[] = [];

      const render = async (animar: boolean) => {
        hojeRender = state.hoje;
        dadosRender = [state.leituras, state.favoritos, state.importados];
        const hoje = state.hoje;
        const [y, m] = hoje.split('-').map(Number);
        const livro = await carregarLivro(state.publico);
        if (!ativo) return;

        const linhas = datesOfMonth(y, m)
          .map((d) => {
            const st = statusDoDia(d, hoje, state.leituras);
            const futuro = st === 'futuro';
            const dev = devocionalDoDia(livro, d);
            const titulo = futuro
              ? '<span class="muted">Ainda não disponível</span>'
              : dev
                ? esc(dev.titulo)
                : '<span class="muted">Não cadastrado</span>';
            const fav = !futuro && isFavorito(d);
            const label = `${fromISO(d).getDate()} de ${MESES[m - 1]}, ${
              futuro ? 'ainda não disponível' : `${STATUS_LABEL[st]}${dev ? `, ${dev.titulo}` : ', sem conteúdo'}`
            }${fav ? ', favorito' : ''}`;
            return html`
              <li>
                <button type="button" class="day-row ${futuro ? 'is-future' : ''} ${d === hoje ? 'is-today' : ''}"
                  data-dia="${d}" ${futuro ? 'disabled' : ''} aria-label="${esc(label)}">
                  <span class="sq sq-${st} sq-sm" aria-hidden="true"></span>
                  <span class="day-num">${fromISO(d).getDate()}<small>${weekdayShort(d)}</small></span>
                  <span class="day-title">${titulo}</span>
                  ${fav ? `<span class="day-icon fav-mini" aria-hidden="true">${icons.heart}</span>` : ''}
                  ${futuro ? `<span class="day-icon" aria-hidden="true">${icons.lock}</span>` : ''}
                </button>
              </li>`;
          })
          .join('');

        el.innerHTML = html`
          <section class="screen history ${animar ? 'enter' : ''}">
            <h1 class="screen-title">Histórico</h1>
            <div class="month-head">
              <h2 class="month-label">${MESES[m - 1]} de ${y}</h2>
              <p class="screen-sub">Toque em um dia para reler o devocional. No dia 1º, o calendário passa para o próximo mês.</p>
            </div>
            <ul class="card day-list">${linhas}</ul>
          </section>`;
      };

      el.onclick = async (e) => {
        const t = e.target as HTMLElement;
        const row = t.closest<HTMLButtonElement>('[data-dia]');
        if (!row || row.disabled) return;
        const d = row.dataset.dia!;
        const livro = await carregarLivro(state.publico);
        if (devocionalDoDia(livro, d)) {
          irPara({ nome: 'ler', data: d });
        } else {
          mostrarBalao(row.querySelector('.day-title') ?? row, 'Sem conteúdo cadastrado');
        }
      };

      const unsub = subscribe(() => {
        if (
          state.hoje !== hojeRender ||
          state.leituras !== dadosRender[0] ||
          state.favoritos !== dadosRender[1] ||
          state.importados !== dadosRender[2]
        ) {
          void render(false);
        }
      });

      void render(true);

      return () => {
        ativo = false;
        unsub();
        el.onclick = null;
      };
    },
  };
}
