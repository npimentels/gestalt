/** Estudo de um dia da lição: texto, perguntas, versículos tocáveis e "Marcar como estudado". */
import { chaveEstudo, ehAuxiliar, type DiaResumo } from '../../core/licao';
import { fonteLicao } from '../../core/licao-fonte';
import { lidoNoPrazo } from '../../core/reading';
import { registrarEstudo, state } from '../../core/state';
import { esc, replayClass } from '../dom';
import { toast } from '../feedback';
import { icons } from '../icons';
import { rotaPai, rotaRetorno, sugerirDirecao, trocarPara, voltar, type Rota } from '../router';
import { atualizarControleTamanho, controleTamanhoHTML, tratarCliqueTamanho } from '../text-size';
import type { View } from '../view';
import { avisoErroHTML, diaMesLongo, esqueletoHTML, nomeDoDia, rotuloDia } from './comum';
import { htmlDaLicao } from './html';
import { abrirVersos } from './versos';

const DIA_LONGO: Record<string, string> = {
  Domingo: 'Domingo', Segunda: 'Segunda-feira', Terça: 'Terça-feira', Quarta: 'Quarta-feira',
  Quinta: 'Quinta-feira', Sexta: 'Sexta-feira', Sábado: 'Sábado',
};

function botaoHTML(chave: string, d: DiaResumo): string {
  if (ehAuxiliar(d) || !d.data) return '';
  const reg = state.estudos[chave];
  if (reg) {
    const quando = reg.em <= reg.data ? 'no dia' : `em ${reg.em.slice(8, 10)}/${reg.em.slice(5, 7)}`;
    return `<button type="button" class="btn btn-block btn-estudado" disabled>${icons.check}<span>Estudado ${quando}</span></button>`;
  }
  if (d.data > state.hoje) {
    return `<button type="button" class="btn btn-locked btn-block" disabled>${icons.lock}<span>Para marcar na ${DIA_LONGO[nomeDoDia(d.data)].toLowerCase()}, ${diaMesLongo(d.data)}</span></button>`;
  }
  return `<button type="button" class="btn btn-primary btn-block" data-marcar>${icons.check}<span>Marcar como estudado</span></button>`;
}

export function estudoView(q: string, l: string, d: string): View {
  return {
    mount(el) {
      let ativo = true;
      const rota: Rota = { nome: 'estudo', q, l, d };
      const chave = chaveEstudo(q, l, d);
      let refs: Record<string, string[]> = {};
      let dias: DiaResumo[] = [];

      el.innerHTML = `
        <section class="screen reader estudo enter">
          <div class="reader-bar">
            <button type="button" class="icon-btn" data-back aria-label="Voltar">${icons.back}</button>
            <div class="reader-tools">${controleTamanhoHTML()}</div>
          </div>
          <article class="reader-body" data-corpo>${esqueletoHTML(6)}</article>
          <footer class="reader-foot estudo-foot" data-rodape></footer>
        </section>`;
      atualizarControleTamanho(el);
      const corpo = el.querySelector<HTMLElement>('[data-corpo]')!;
      const rodape = el.querySelector<HTMLElement>('[data-rodape]')!;

      const pintarRodape = () => {
        const i = dias.findIndex((x) => x.id === d);
        const atual = dias[i];
        if (!atual) return (rodape.innerHTML = '');
        const ant = dias[i - 1];
        const prox = dias[i + 1];
        const passo = (x: DiaResumo | undefined, j: number, dir: -1 | 1) =>
          x
            ? `<button type="button" class="pn-btn ${dir < 0 ? 'ant' : 'prox'}" data-ir="${esc(x.id)}" data-dir="${dir}">
                ${dir < 0 ? icons.chevronLeft : ''}<span><small>${rotuloDia(x, j === 0)}</small>${esc(x.titulo)}</span>${dir > 0 ? icons.chevronRight : ''}
              </button>`
            : '<span></span>';
        rodape.innerHTML = `
          <div data-botao>${botaoHTML(chave, atual)}</div>
          <nav class="pn" aria-label="Outros dias da lição">${passo(ant, i - 1, -1)}${passo(prox, i + 1, 1)}</nav>`;
      };

      const render = async () => {
        try {
          const f = fonteLicao();
          const [lc, dia] = await Promise.all([f.licao(q, l), f.dia(q, l, d)]);
          if (!ativo) return;
          dias = lc.dias;
          refs = dia.refs;
          const i = lc.dias.findIndex((x) => x.id === d);
          const resumo = lc.dias[i];
          const kicker = dia.data
            ? `Lição ${Number(l) || esc(l)} · ${DIA_LONGO[nomeDoDia(dia.data)]}, ${diaMesLongo(dia.data)}`
            : `Lição ${Number(l) || esc(l)} · Para o professor`;
          corpo.innerHTML = `
            <header class="flow-head">
              <p class="lk">${kicker}${state.estudos[chave] ? ` <span class="lk-ok">${icons.check}</span>` : ''}</p>
              <h1 class="flow-title reader-title">${esc(dia.titulo || resumo?.titulo || '')}</h1>
              <span class="flow-rule" aria-hidden="true"></span>
            </header>
            <div class="reading licao">${htmlDaLicao(dia.html)}</div>`;
          replayClass(corpo, 'ls-entra');
          pintarRodape();
        } catch (e) {
          if (!ativo) return;
          corpo.innerHTML = avisoErroHTML(e);
          rodape.innerHTML = '';
        }
      };

      const sair = () => voltar(rotaRetorno() ?? rotaPai(rota)!);

      el.onkeydown = (ev) => {
        if (ev.key !== 'Enter' && ev.key !== ' ') return;
        const ref = (ev.target as HTMLElement).closest<HTMLElement>('[data-ref]')?.dataset.ref;
        if (!ref) return;
        ev.preventDefault();
        abrirVersos(ref, refs[ref], rota);
      };

      el.onclick = async (ev) => {
        const t = ev.target as HTMLElement;
        if (t.closest('[data-back]')) return sair();
        if (await tratarCliqueTamanho(t, el)) return;
        if (t.closest('[data-tentar]')) {
          corpo.innerHTML = esqueletoHTML(6);
          return void render();
        }
        const ref = t.closest<HTMLElement>('[data-ref]')?.dataset.ref;
        if (ref) return void abrirVersos(ref, refs[ref], rota);
        const ir = t.closest<HTMLElement>('[data-ir]');
        if (ir) {
          sugerirDirecao(ir.dataset.dir === '-1' ? 'voltar' : 'avancar');
          return trocarPara({ nome: 'estudo', q, l, d: ir.dataset.ir! });
        }
        if (t.closest('[data-marcar]')) {
          const atual = dias.find((x) => x.id === d);
          if (!atual?.data) return;
          const ok = await registrarEstudo(chave, atual.data);
          if (!ok || !ativo) return;
          const reg = state.estudos[chave];
          const noDia = !!reg && reg.em <= reg.data;
          const box = rodape.querySelector<HTMLElement>('[data-botao]');
          if (box) {
            box.innerHTML = botaoHTML(chave, atual);
            replayClass(box.firstElementChild!, 'pop');
          }
          const lk = corpo.querySelector('.lk');
          if (lk && !lk.querySelector('.lk-ok')) lk.insertAdjacentHTML('beforeend', ` <span class="lk-ok">${icons.check}</span>`);
          if (!noDia) toast('Estudo marcado.');
          else if (lidoNoPrazo(state.hoje, state.leituras)) toast('Dia completo! Devocional e lição em dia.');
          else toast('Estudo marcado! A chama está acesa. Leia também o devocional.');
        }
      };

      void render();

      return () => {
        ativo = false;
        el.onclick = null;
        el.onkeydown = null;
      };
    },
  };
}
