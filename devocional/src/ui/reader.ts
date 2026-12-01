import {
  formatCountdown,
  formatDataLonga,
  msUntilMidnight,
  todayISO,
  weekday,
  type ISODate,
} from '../core/dates';
import { carregarLivro, citar, devocionalDoDia, paragrafos } from '../core/content';
import {
  alternarFavorito,
  atualizarHoje,
  isFavorito,
  registrarLeitura,
  setTamanhoTexto,
  state,
} from '../core/state';
import { aplicarEscala, ESCALAS, mudarNivel, porcentagem } from '../core/textsize';
import { capitalize, esc, html, replayClass } from './dom';
import { mostrarBalao } from './feedback';
import { icons } from './icons';
import { trocarPara, voltar } from './router';
import type { View } from './view';

const mesDe = (d: ISODate) => d.slice(0, 7);

export function readerView(data: ISODate): View {
  return {
    mount(el) {
      let ativo = true;
      let intervalo: ReturnType<typeof setInterval> | undefined;

      const voltarDaqui = () =>
        voltar(data === state.hoje ? { nome: 'home' } : { nome: 'historico', mes: mesDe(data) });

      const render = async () => {
        atualizarHoje();
        if (data > state.hoje) {
          trocarPara({ nome: 'home' });
          return;
        }
        const livro = await carregarLivro(state.publico);
        if (!ativo) return;
        const dev = devocionalDoDia(livro, data);
        if (dev) await registrarLeitura(data);
        if (!ativo) return;

        const ehHoje = data === state.hoje;
        const fav = isFavorito(data);

        const corpo = dev
          ? html`
            <span class="tag">${esc(dev.categoria)}</span>
            <h1 class="reader-title">${esc(dev.titulo)}</h1>
            <p class="reader-date">${capitalize(weekday(data))}, ${formatDataLonga(data)}</p>
            <blockquote class="epigraph">
              <p>${esc(citar(dev.versiculo))}</p>
              <cite>${esc(dev.referencia)}</cite>
            </blockquote>
            <div class="reading">
              ${paragrafos(dev.texto).map((p) => `<p>${esc(p)}</p>`).join('')}
            </div>`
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
              ${icons.back} Voltar ao histórico
            </button>`;

        el.innerHTML = html`
          <section class="screen reader enter">
            <div class="reader-bar">
              <button type="button" class="icon-btn" data-back aria-label="Voltar">${icons.back}</button>
              ${dev
                ? `<div class="reader-tools">
                    <div class="size-ctl" role="group" aria-label="Tamanho do texto">
                      <button type="button" data-size="-1" aria-label="Diminuir texto">${icons.textSmaller}</button>
                      <button type="button" data-size="1" aria-label="Aumentar texto">${icons.textLarger}</button>
                    </div>
                    <button type="button" class="icon-btn fav ${fav ? 'on' : ''}" data-fav
                      aria-label="${fav ? 'Remover dos favoritos' : 'Favoritar'}" aria-pressed="${fav}">${icons.heart}</button>
                  </div>`
                : ''}
            </div>
            <article class="reader-body">${corpo}</article>
            <footer class="reader-foot">${rodape}</footer>
          </section>`;
        window.scrollTo(0, 0);
        atualizarBotoesTamanho();

        if (ehHoje) iniciarContagem();
      };

      const atualizarBotoesTamanho = () => {
        const n = state.tamanhoTexto;
        const menos = el.querySelector<HTMLButtonElement>('[data-size="-1"]');
        const mais = el.querySelector<HTMLButtonElement>('[data-size="1"]');
        if (menos) menos.disabled = n <= 0;
        if (mais) mais.disabled = n >= ESCALAS.length - 1;
      };

      const mudarTamanho = async (btn: HTMLElement, delta: number) => {
        const novo = mudarNivel(state.tamanhoTexto, delta);
        if (novo === state.tamanhoTexto) return;
        // Mantém o mesmo trecho na tela ao mudar o tamanho.
        const doc = document.documentElement;
        const proporcao = doc.scrollHeight > 0 ? window.scrollY / doc.scrollHeight : 0;
        aplicarEscala(novo);
        window.scrollTo(0, proporcao * doc.scrollHeight);
        await setTamanhoTexto(novo);
        atualizarBotoesTamanho();
        mostrarBalao(btn, `Texto ${porcentagem(novo)}`, 1000);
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
        const size = t.closest<HTMLButtonElement>('[data-size]');
        if (size) {
          if (!size.disabled) await mudarTamanho(size, Number(size.dataset.size));
          return;
        }
        if (t.closest('[data-back-hist]')) return voltar({ nome: 'historico', mes: mesDe(data) });
        if (t.closest('[data-next]:not([disabled])')) return trocarPara({ nome: 'home' });
        const fav = t.closest<HTMLElement>('[data-fav]');
        if (fav) {
          const on = await alternarFavorito(data);
          fav.classList.toggle('on', on);
          fav.setAttribute('aria-pressed', String(on));
          fav.setAttribute('aria-label', on ? 'Remover dos favoritos' : 'Favoritar');
          if (on) replayClass(fav, 'bounce');
        }
      };

      void render();

      return () => {
        ativo = false;
        clearInterval(intervalo);
        document.removeEventListener('visibilitychange', onVisivel);
        el.onclick = null;
      };
    },
  };
}
