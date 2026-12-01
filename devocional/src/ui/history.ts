import { datesOfMonth, fromISO, MESES, weekdayShort, type ISODate } from '../core/dates';
import { carregarLivro, devocionalDoDia } from '../core/content';
import { STATUS_LABEL, statusDoDia } from '../core/reading';
import { isFavorito, state, subscribe } from '../core/state';
import { esc, html } from './dom';
import { mostrarBalao } from './feedback';
import { icons } from './icons';
import { irPara, trocarPara } from './router';
import type { View } from './view';

const pad = (n: number) => String(n).padStart(2, '0');

function normalizarMes(mes: string | undefined, hoje: ISODate): string {
  const atual = hoje.slice(0, 7);
  if (!mes || !/^\d{4}-(0[1-9]|1[0-2])$/.test(mes) || mes > atual) return atual;
  return mes;
}

function deslocarMes(mes: string, delta: number): string {
  const [y, m] = mes.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function historyView(mesParam?: string): View {
  return {
    mount(el) {
      let ativo = true;
      let mes = normalizarMes(mesParam, state.hoje);
      let hojeRender = '';
      let dadosRender: unknown[] = [];

      const render = async (animar: boolean) => {
        hojeRender = state.hoje;
        dadosRender = [state.leituras, state.favoritos];
        mes = normalizarMes(mes, state.hoje);
        const hoje = state.hoje;
        const livro = await carregarLivro(state.publico);
        if (!ativo) return;
        const [y, m] = mes.split('-').map(Number);
        const ehMesAtual = mes === hoje.slice(0, 7);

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
            <div class="month-nav">
              <button type="button" class="icon-btn" data-mes="-1" aria-label="Mês anterior">${icons.chevronLeft}</button>
              <h2 class="month-label" aria-live="polite">${MESES[m - 1]} de ${y}</h2>
              <button type="button" class="icon-btn" data-mes="1" aria-label="Próximo mês"
                ${ehMesAtual ? 'disabled' : ''}>${icons.chevronRight}</button>
            </div>
            <ul class="card day-list">${linhas}</ul>
          </section>`;
      };

      el.onclick = async (e) => {
        const t = e.target as HTMLElement;
        const nav = t.closest<HTMLButtonElement>('[data-mes]');
        if (nav && !nav.disabled) {
          mes = normalizarMes(deslocarMes(mes, Number(nav.dataset.mes)), state.hoje);
          trocarPara({ nome: 'historico', mes });
          return;
        }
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
          state.favoritos !== dadosRender[1]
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
