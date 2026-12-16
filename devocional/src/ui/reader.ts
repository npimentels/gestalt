import {
  formatCountdown,
  formatDataLonga,
  msUntilMidnight,
  todayISO,
  weekday,
  type ISODate,
} from '../core/dates';
import { carregarLivro, citar, devocionalDoDia, origemDoDia, paragrafos } from '../core/content';
import { alternarFavorito, atualizarHoje, isFavorito, registrarLeitura, salvarAnotacoes, state, subscribe } from '../core/state';
import { ligarAnotacoes, type Anotador } from './anotar';
import { capitalize, esc, html, replayClass } from './dom';
import { icons } from './icons';
import { trocarPara, voltar } from './router';
import { atualizarControleTamanho, controleTamanhoHTML, tratarCliqueTamanho } from './text-size';
import type { View } from './view';

const mesDe = (d: ISODate) => d.slice(0, 7);

export function readerView(data: ISODate): View {
  return {
    mount(el) {
      let ativo = true;
      let intervalo: ReturnType<typeof setInterval> | undefined;
      let anotador: Anotador | null = null;
      // sem devocional na tela: se ele chegar (download da CPB), a tela se atualiza
      let semConteudo = false;
      let cpbVisto = state.cpb;

      const voltarDaqui = () =>
        voltar(data === state.hoje ? { nome: 'home' } : { nome: 'devocionais' });

      const render = async () => {
        atualizarHoje();
        if (data > state.hoje) {
          trocarPara({ nome: 'home' });
          return;
        }
        // só os devocionais do mês atual ficam acessíveis
        if (mesDe(data) !== mesDe(state.hoje)) {
          trocarPara({ nome: 'devocionais' });
          return;
        }
        const livro = await carregarLivro(state.publico);
        if (!ativo) return;
        const dev = devocionalDoDia(livro, data);
        semConteudo = !dev;
        cpbVisto = state.cpb;
        if (dev) await registrarLeitura(data);
        if (!ativo) return;

        const ehHoje = data === state.hoje;
        const fav = isFavorito(data);

        const corpo = dev
          ? html`
            <header class="flow-head">
              <h1 class="flow-title reader-title">${esc(dev.titulo)}</h1>
              <p class="flow-meta">${capitalize(weekday(data))}, ${formatDataLonga(data)} · ${esc(dev.categoria)}</p>
              <span class="flow-rule" aria-hidden="true"></span>
            </header>
            <blockquote class="epigraph">
              <p>${esc(citar(dev.versiculo))}</p>
              <cite>${esc(dev.referencia)}</cite>
            </blockquote>
            <div class="reading">
              ${paragrafos(dev.texto).map((p) => `<p>${esc(p)}</p>`).join('')}
            </div>
            ${origemDoDia(state.publico, data) === 'cpb'
              ? `<p class="credito-fonte">${esc(dev.categoria)} · Casa Publicadora Brasileira (mais.cpb.com.br)</p>`
              : ''}`
          : html`
            <p class="reader-date">${capitalize(weekday(data))}, ${formatDataLonga(data)}</p>
            <div class="empty">
              <div class="empty-icon">${icons.book}</div>
              <p class="empty-title">Ainda não há devocional cadastrado para este dia</p>
            </div>`;

        const rodape = ehHoje
          ? html`<button type="button" class="btn btn-locked btn-block" data-next disabled aria-live="polite">
              ${icons.lock}<span data-countdown>Liberado em ${formatCountdown(msUntilMidnight())}</span>
            </button>`
          : html`<button type="button" class="btn btn-secondary btn-block" data-back-hist>
              ${icons.back} Voltar aos devocionais
            </button>`;

        el.innerHTML = html`
          <section class="screen reader enter">
            <div class="reader-bar">
              <button type="button" class="icon-btn" data-back aria-label="Voltar">${icons.back}</button>
              ${dev
                ? `<div class="reader-tools">
                    ${controleTamanhoHTML()}
                    <button type="button" class="icon-btn fav ${fav ? 'on' : ''}" data-fav
                      aria-label="${fav ? 'Remover dos favoritos' : 'Favoritar'}" aria-pressed="${fav}">${icons.heart}</button>
                  </div>`
                : ''}
            </div>
            <article class="reader-body">${corpo}</article>
            ${dev ? '<section class="anot-sec" data-anot></section>' : ''}
            <footer class="reader-foot">${rodape}</footer>
          </section>`;
        window.scrollTo(0, 0);
        atualizarControleTamanho(el);

        anotador?.desligar();
        anotador = null;
        const leitura = el.querySelector<HTMLElement>('.reading');
        if (dev && leitura) {
          // as anotações valem para o texto do devocional (mesmo dia do ano e mesmo público)
          const chave = `${state.publico}/${data.slice(5)}`;
          anotador = ligarAnotacoes({
            raiz: el,
            leitura,
            secao: el.querySelector<HTMLElement>('[data-anot]')!,
            fonte: { ler: () => state.anotacoesDev[chave], salvar: (x) => salvarAnotacoes('devocional', chave, x) },
            referencia: `${dev.titulo} (Devocional, ${formatDataLonga(data)})`,
          });
        }

        if (ehHoje) iniciarContagem();
      };

      const iniciarContagem = () => {
        clearInterval(intervalo);
        const tick = () => {
          const span = el.querySelector('[data-countdown]');
          if (!span) return;
          if (todayISO() !== data) {
            // Virou o dia: libera o botão (a home já é atualizada via state).
            clearInterval(intervalo);
            atualizarHoje();
            const btn = el.querySelector<HTMLButtonElement>('[data-next]');
            if (btn) {
              btn.disabled = false;
              btn.className = 'btn btn-primary btn-block unlocked';
              btn.innerHTML = `${icons.unlock}<span>Ler o devocional de hoje</span>`;
              replayClass(btn, 'pop');
            }
            return;
          }
          span.textContent = `Liberado em ${formatCountdown(msUntilMidnight())}`;
        };
        tick();
        intervalo = setInterval(tick, 1000);
      };

      // Ao voltar do segundo plano, recalcula na hora (timers podem ter pausado).
      const onVisivel = () => {
        if (document.visibilityState === 'visible' && data === state.hoje) iniciarContagem();
      };
      document.addEventListener('visibilitychange', onVisivel);

      el.onclick = async (e) => {
        const t = e.target as HTMLElement;
        if (t.closest('[data-back]')) return voltarDaqui();
        if (await tratarCliqueTamanho(t, el)) return;
        if (t.closest('[data-back-hist]')) return voltar({ nome: 'devocionais' });
        if (t.closest('[data-next]:not([disabled])')) return trocarPara({ nome: 'home' });
        if (anotador && (await anotador.tratarClique(e))) return;
        const fav = t.closest<HTMLElement>('[data-fav]');
        if (fav) {
          const on = await alternarFavorito(data);
          fav.classList.toggle('on', on);
          fav.setAttribute('aria-pressed', String(on));
          fav.setAttribute('aria-label', on ? 'Remover dos favoritos' : 'Favoritar');
          if (on) replayClass(fav, 'bounce');
        }
      };

      const unsub = subscribe(() => {
        if (semConteudo && state.cpb !== cpbVisto) void render();
      });

      void render();

      return () => {
        ativo = false;
        unsub();
        clearInterval(intervalo);
        document.removeEventListener('visibilitychange', onVisivel);
        el.onclick = null;
        anotador?.desligar();
      };
    },
  };
}
