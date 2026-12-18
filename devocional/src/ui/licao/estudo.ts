/** Estudo de um dia da lição: texto, perguntas, versículos tocáveis e "Marcar como estudado". */
import { chaveEstudo, ehAuxiliar, type DiaResumo } from '../../core/licao';
import { fonteLicao } from '../../core/licao-fonte';
import { lidoNoPrazo } from '../../core/reading';
import { registrarEstudo, salvarAnotacoes, state } from '../../core/state';
import { esc, replayClass } from '../dom';
import { toast } from '../feedback';
import { icons } from '../icons';
import { botoesPaginaHTML, cliquePagina, ligarBotoesPagina, type Pagina } from '../paginar';
import { rotaPai, rotaRetorno, sugerirDirecao, trocarPara, voltar, type Rota } from '../router';
import { atualizarControleTamanho, controleTamanhoHTML, tratarCliqueTamanho } from '../text-size';
import type { View } from '../view';
import { avisoErroHTML, diaMesLongo, esqueletoHTML, nomeDoDia, rotuloDia } from './comum';
import { htmlDaLicao } from './html';
import { ligarAnotacoes, type Anotador } from '../anotar';
import { abrirVersos } from './versos';
import { abrirFoto } from '../foto';

const DIA_LONGO: Record<string, string> = {
  Domingo: 'Domingo', Segunda: 'Segunda-feira', Terça: 'Terça-feira', Quarta: 'Quarta-feira',
  Quinta: 'Quinta-feira', Sexta: 'Sexta-feira', Sábado: 'Sábado',
};

/** Dia anterior/seguinte (pode ser de outra lição do trimestre). */
interface Vizinho {
  l: string;
  dia: DiaResumo;
  /** posição do dia na lição dele (0 = sábado à tarde) */
  j: number;
  outraLicao: boolean;
}

const rotuloVizinho = (v: Vizinho) =>
  `${v.outraLicao ? `Lição ${Number(v.l) || v.l} · ` : ''}${rotuloDia(v.dia, v.j === 0)}`;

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
          <section class="anot-sec" data-anot></section>
          <footer class="reader-foot estudo-foot" data-rodape></footer>
        </section>
        <div data-pag-host></div>`;
      atualizarControleTamanho(el);
      const corpo = el.querySelector<HTMLElement>('[data-corpo]')!;
      const rodape = el.querySelector<HTMLElement>('[data-rodape]')!;
      const secaoAnot = el.querySelector<HTMLElement>('[data-anot]')!;
      const pagHost = el.querySelector<HTMLElement>('[data-pag-host]')!;
      const desligarPag = ligarBotoesPagina(el);
      let anotador: Anotador | null = null;
      let viz: [Vizinho | null, Vizinho | null] = [null, null];

      const vizinhosLocais = (): [Vizinho | null, Vizinho | null] => {
        const i = dias.findIndex((x) => x.id === d);
        const v = (j: number): Vizinho | null => (dias[j] ? { l, dia: dias[j], j, outraLicao: false } : null);
        return i < 0 ? [null, null] : [v(i - 1), v(i + 1)];
      };

      /** Completa os vizinhos com o último dia da lição anterior / o primeiro da seguinte. */
      const vizinhosDoTrimestre = async (): Promise<[Vizinho | null, Vizinho | null]> => {
        const [ant, prox] = vizinhosLocais();
        if (ant && prox) return [ant, prox];
        const f = fonteLicao();
        const tc = await f.trimestre(q, false);
        const li = tc.licoes.findIndex((x) => x.id === l);
        const de = async (k: number, ultimo: boolean): Promise<Vizinho | null> => {
          const outra = tc.licoes[k];
          if (!outra) return null;
          const lc = await f.licao(q, outra.id);
          const j = ultimo ? lc.dias.length - 1 : 0;
          return lc.dias[j] ? { l: outra.id, dia: lc.dias[j], j, outraLicao: true } : null;
        };
        return [ant ?? (li > 0 ? await de(li - 1, true) : null), prox ?? (li >= 0 ? await de(li + 1, false) : null)];
      };

      const pintarPag = () => {
        const p = (v: Vizinho | null, dir: -1 | 1): Pagina | null =>
          v ? { alvo: `${v.l}/${v.dia.id}`, rotulo: `${dir < 0 ? 'Dia anterior' : 'Próximo dia'}: ${rotuloVizinho(v)} · ${v.dia.titulo}` } : null;
        pagHost.innerHTML = botoesPaginaHTML(p(viz[0], -1), p(viz[1], 1));
      };

      const pintarRodape = () => {
        const atual = dias.find((x) => x.id === d);
        if (!atual) return (rodape.innerHTML = '');
        const passo = (x: Vizinho | null, dir: -1 | 1) =>
          x
            ? `<button type="button" class="pn-btn ${dir < 0 ? 'ant' : 'prox'}" data-ir="${esc(`${x.l}/${x.dia.id}`)}" data-dir="${dir}">
                ${dir < 0 ? icons.chevronLeft : ''}<span><small>${esc(rotuloVizinho(x))}</small>${esc(x.dia.titulo)}</span>${dir > 0 ? icons.chevronRight : ''}
              </button>`
            : '<span></span>';
        rodape.innerHTML = `
          <div data-botao>${botaoHTML(chave, atual)}</div>
          <nav class="pn" aria-label="Outros dias da lição">${passo(viz[0], -1)}${passo(viz[1], 1)}</nav>`;
      };

      const mostrarVizinhos = (v: [Vizinho | null, Vizinho | null]) => {
        viz = v;
        pintarRodape();
        pintarPag();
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
          anotador?.desligar();
          anotador = ligarAnotacoes({
            raiz: el,
            leitura: corpo.querySelector<HTMLElement>('.reading.licao')!,
            secao: secaoAnot,
            fonte: { ler: () => state.anotacoes[chave], salvar: (x) => salvarAnotacoes('licao', chave, x) },
            referencia: `Lição ${Number(l) || l} · ${dia.titulo || resumo?.titulo || ''} (Escola Sabatina)`,
          });
          mostrarVizinhos(vizinhosLocais());
          vizinhosDoTrimestre()
            .then((v) => ativo && (v[0]?.dia.id !== viz[0]?.dia.id || v[1]?.dia.id !== viz[1]?.dia.id || v[0]?.l !== viz[0]?.l || v[1]?.l !== viz[1]?.l) && mostrarVizinhos(v))
            .catch(() => {});
        } catch (e) {
          if (!ativo) return;
          corpo.innerHTML = avisoErroHTML(e);
          rodape.innerHTML = '';
          secaoAnot.innerHTML = '';
        }
      };

      const sair = () => voltar(rotaRetorno() ?? rotaPai(rota)!);

      el.onkeydown = (ev) => {
        if (ev.key !== 'Enter' && ev.key !== ' ') return;
        const foto = (ev.target as HTMLElement).closest('.licao-foto')?.querySelector<HTMLImageElement>('.licao-img');
        if (foto) {
          ev.preventDefault();
          return abrirFoto(foto);
        }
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
        const pag = cliquePagina(t);
        const ir = t.closest<HTMLElement>('[data-ir]');
        if (pag || ir) {
          const [nl, nd] = (pag?.alvo ?? ir!.dataset.ir!).split('/');
          const dir = pag?.dir ?? (ir!.dataset.dir === '-1' ? -1 : 1);
          sugerirDirecao(dir < 0 ? 'voltar' : 'avancar');
          return trocarPara({ nome: 'estudo', q, l: nl, d: nd });
        }
        const foto = t.closest('.licao-foto')?.querySelector<HTMLImageElement>('.licao-img');
        if (foto) return abrirFoto(foto);
        if (t.closest('.lg-nota')) return void (await anotador?.tratarClique(ev));
        const ref = t.closest<HTMLElement>('[data-ref]')?.dataset.ref;
        if (ref) return void abrirVersos(ref, refs[ref], rota);
        if (anotador && (await anotador.tratarClique(ev))) return;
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
        anotador?.desligar();
        desligarPag();
      };
    },
  };
}
