/** Uma lição: capa, título e os 7 dias de estudo (mais o Auxiliar, quando houver). */
import { edicaoDoId, EDICAO_GRUPO, progressoLicao } from '../../core/licao';
import { fonteLicao } from '../../core/licao-fonte';
import { state, subscribe } from '../../core/state';
import { esc, reducedMotion } from '../dom';
import { icons } from '../icons';
import { irPara, rotaPai, rotaRetorno, voltar } from '../router';
import type { View } from '../view';
import { avisoErroHTML, esqueletoHTML, faixaDatas } from './comum';
import { carregarCapas } from './imagens';
import { diasHTML } from './inicio';

export function semanaView(q: string, l: string): View {
  return {
    mount(el) {
      let ativo = true;
      let geracao = 0;
      el.innerHTML = `
        <section class="screen ls ls-semana enter">
          <div class="ls-bar"><button type="button" class="icon-btn" data-back aria-label="Voltar">${icons.back}</button></div>
          <div data-corpo>${esqueletoHTML(4)}</div>
        </section>`;
      const corpo = el.querySelector<HTMLElement>('[data-corpo]')!;

      const render = async (fade: boolean) => {
        const g = ++geracao;
        let html: string;
        try {
          const f = fonteLicao();
          const tc = await f.trimestre(q);
          const res = tc.licoes.find((x) => x.id === l);
          const hoje = state.hoje;
          const lc = await f.licao(q, l, !!res && res.inicio <= hoje && hoje <= res.fim);
          const n = progressoLicao(state.estudos, q, l, lc.dias);
          const num = tc.licoes.findIndex((x) => x.id === l) + 1 || Number(l);
          const capa = lc.licao.capa ?? res?.capa;
          html = `
            <div class="sem-banner" style="--cor:${tc.trimestre.cor}" ${capa ? `data-capa="${esc(capa)}" data-largura="720"` : ''}>
              <div class="sem-banner-txt">
                <span class="sem-k">${icons.licao} ${EDICAO_GRUPO[edicaoDoId(q) ?? 'adultos']} · Lição ${num}</span>
                <h1 class="sem-t">${esc(lc.licao.titulo)}</h1>
              </div>
            </div>
            <div class="sem-info"><span>${faixaDatas(lc.licao.inicio, lc.licao.fim)}</span><span>${n} de 7 dias estudados</span></div>
            <div class="barra sem-barra"><i style="width:${Math.round((n / 7) * 100)}%"></i></div>
            <div class="card semana-l sem-dias">${diasHTML(q, lc)}</div>
            <p class="ls-rodape">${esc(tc.trimestre.titulo)}</p>`;
        } catch (e) {
          html = avisoErroHTML(e);
        }
        if (!ativo || g !== geracao) return;
        corpo.innerHTML = html;
        if (fade && !reducedMotion()) {
          corpo.classList.remove('ls-entra');
          void corpo.offsetWidth;
          corpo.classList.add('ls-entra');
        }
        carregarCapas(corpo);
      };

      el.onclick = (ev) => {
        const t = ev.target as HTMLElement;
        if (t.closest('[data-back]')) return voltar(rotaRetorno() ?? rotaPai({ nome: 'semana', q, l })!);
        if (t.closest('[data-tentar]')) {
          corpo.innerHTML = esqueletoHTML(4);
          return void render(true);
        }
        const dia = t.closest<HTMLElement>('[data-dia]');
        if (dia) irPara({ nome: 'estudo', q, l, d: dia.dataset.dia! });
      };

      let estudosRender = state.estudos;
      const unsub = subscribe(() => {
        if (state.estudos === estudosRender) return;
        estudosRender = state.estudos;
        void render(false);
      });
      void render(false);

      return () => {
        ativo = false;
        unsub();
        el.onclick = null;
      };
    },
  };
}
