/** Trimestres anteriores: capas por ano, da edição escolhida. */
import { EDICAO_LABEL, EDICOES, edicaoDoId, trimestreDeHoje, type Edicao, type Trimestre } from '../../core/licao';
import { fonteLicao } from '../../core/licao-fonte';
import { setEdicao, state, subscribe } from '../../core/state';
import { esc, reducedMotion } from '../dom';
import { icons } from '../icons';
import { irPara, voltar } from '../router';
import type { View } from '../view';
import { avisoErroHTML, esqueletoHTML, periodoCurto } from './comum';
import { carregarCapas } from './imagens';

function gradeHTML(lista: Trimestre[], edicao: Edicao): string {
  const hoje = state.hoje;
  const da = lista.filter((t) => edicaoDoId(t.id) === edicao && t.inicio <= hoje);
  const atual = trimestreDeHoje(lista, edicao, hoje)?.id;
  const anos = new Map<string, Trimestre[]>();
  for (const t of da) {
    const ano = t.id.slice(0, 4);
    if (!anos.has(ano)) anos.set(ano, []);
    anos.get(ano)!.push(t);
  }
  let i = 0;
  return [...anos]
    .map(
      ([ano, ts]) => `
        <h2 class="arq-ano">${ano}</h2>
        <div class="arq">${ts
          .map(
            (t) => `
            <button type="button" class="arq-item${t.id === atual ? ' atual' : ''}" data-q="${esc(t.id)}" style="--i:${i++}">
              <span class="arq-capa" style="--cor:${t.cor}"><img alt="" data-capa="${esc(t.capa)}" data-largura="360"></span>
              <span class="arq-t">${esc(t.titulo)}</span>
              <small>${esc(periodoCurto(t))}${t.id === atual ? ' · atual' : ''}</small>
            </button>`,
          )
          .join('')}</div>`,
    )
    .join('');
}

export const trimestresView: View = {
  mount(el) {
    let ativo = true;
    let geracao = 0;
    el.innerHTML = `
      <section class="screen ls enter">
        <div class="ls-bar"><button type="button" class="icon-btn" data-back aria-label="Voltar">${icons.back}</button></div>
        <h1 class="ls-h1">Trimestres</h1>
        <div class="segmented ls-seg" role="tablist" aria-label="Edição da lição">${EDICOES.map(
          (e) => `<button type="button" role="tab" data-edicao="${e}" class="${e === state.edicao ? 'active' : ''}" aria-selected="${e === state.edicao}">${EDICAO_LABEL[e]}</button>`,
        ).join('')}</div>
        <div class="ls-corpo" data-corpo>${esqueletoHTML(3)}</div>
      </section>`;
    const corpo = el.querySelector<HTMLElement>('[data-corpo]')!;

    const render = async (fade: boolean) => {
      const g = ++geracao;
      let html: string;
      try {
        html = gradeHTML(await fonteLicao().trimestres(), state.edicao);
      } catch (e) {
        html = avisoErroHTML(e);
      }
      if (!ativo || g !== geracao) return;
      limpar();
      corpo.innerHTML = html;
      if (fade && !reducedMotion()) {
        corpo.classList.remove('ls-entra');
        void corpo.offsetWidth;
        corpo.classList.add('ls-entra');
      }
      // capas: só as que aparecem na tela (as demais quando rolar até elas)
      const obs = new IntersectionObserver(
        (es) =>
          es.forEach((e) => {
            if (!e.isIntersecting) return;
            obs.unobserve(e.target);
            carregarCapas(e.target);
          }),
        { rootMargin: '300px' },
      );
      corpo.querySelectorAll('.arq-capa').forEach((c) => obs.observe(c));
      limpar = () => obs.disconnect();
    };
    let limpar = () => {};

    el.onclick = async (ev) => {
      const t = ev.target as HTMLElement;
      if (t.closest('[data-back]')) return voltar({ nome: 'licao' });
      if (t.closest('[data-tentar]')) {
        corpo.innerHTML = esqueletoHTML(3);
        return void render(true);
      }
      const ed = t.closest<HTMLElement>('[data-edicao]')?.dataset.edicao as Edicao | undefined;
      if (ed) {
        if (ed === state.edicao) return;
        el.querySelectorAll<HTMLElement>('[data-edicao]').forEach((b) => {
          b.classList.toggle('active', b.dataset.edicao === ed);
          b.setAttribute('aria-selected', String(b.dataset.edicao === ed));
        });
        await setEdicao(ed);
        return;
      }
      const q = t.closest<HTMLElement>('[data-q]')?.dataset.q;
      if (q) irPara({ nome: 'trimestre', q });
    };

    let edicaoRender = state.edicao;
    const unsub = subscribe(() => {
      if (state.edicao === edicaoRender) return;
      edicaoRender = state.edicao;
      limpar();
      void render(true);
    });
    void render(false);

    return () => {
      ativo = false;
      limpar();
      unsub();
      el.onclick = null;
    };
  },
};
