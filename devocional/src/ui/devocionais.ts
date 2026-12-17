import { datesOfMonth, formatDiaMes, fromISO, MESES, weekday, weekdayShort, type ISODate } from '../core/dates';
import { carregarLivro, devocionalDoDia, type Devocional, type Livro } from '../core/content';
import { avisoCpb } from '../core/cpb-sync';
import type { AnotacoesDia } from '../core/licao-notas';
import { PUBLICO_LABEL, statusDoDia } from '../core/reading';
import { isFavorito, state, subscribe } from '../core/state';
import { capitalize, esc, html, reducedMotion, replayClass } from './dom';
import { icons } from './icons';
import { irPara } from './router';
import type { View } from './view';

type Aba = 'mes' | 'favoritos' | 'anotacoes';
const ABAS: { id: Aba; nome: string }[] = [
  { id: 'mes', nome: 'Este mês' },
  { id: 'favoritos', nome: 'Favoritos' },
  { id: 'anotacoes', nome: 'Anotações' },
];

/** Aba escolhida (continua a mesma ao voltar da leitura). */
let abaAtual: Aba = 'mes';

const minutosDeLeitura = (d: Devocional) =>
  Math.max(1, Math.round((d.texto.split(/\s+/).length + d.versiculo.split(/\s+/).length) / 200));

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

function resumoAnotacoes(a: AnotacoesDia): string {
  const grifos = a.marcas.length;
  const notas = a.marcas.filter((m) => m.nota).length + (a.nota ? 1 : 0);
  const partes = [];
  if (grifos) partes.push(plural(grifos, 'grifo', 'grifos'));
  if (notas) partes.push(plural(notas, 'comentário', 'comentários'));
  return partes.join(' · ');
}

const temAnotacao = (a: AnotacoesDia | undefined): a is AnotacoesDia => !!a && (a.marcas.length > 0 || !!a.nota);

interface Dia {
  data: ISODate;
  dev: Devocional;
  lido: boolean;
  fav: boolean;
  anot?: AnotacoesDia;
}

/** Dias do mês atual, de hoje até o dia 1º, que têm devocional. */
function diasDoMes(livro: Livro, hoje: ISODate): Dia[] {
  const [y, m] = hoje.split('-').map(Number);
  const out: Dia[] = [];
  for (const data of datesOfMonth(y, m).reverse()) {
    if (data > hoje) continue;
    const dev = devocionalDoDia(livro, data);
    if (!dev) continue;
    const st = statusDoDia(data, hoje, state.leituras);
    const anot = state.anotacoesDev[`${state.publico}/${data.slice(5)}`];
    out.push({ data, dev, lido: st === 'prazo' || st === 'atrasado', fav: isFavorito(data), anot: temAnotacao(anot) ? anot : undefined });
  }
  return out;
}

function cartaoHoje(dev: Devocional | null, hoje: ISODate, lido: boolean): string {
  const kicker = `Hoje · ${weekday(hoje)}, ${formatDiaMes(hoje)}`;
  if (!dev) {
    return html`
      <div class="dv-hoje card is-vazio">
        <p class="dv-k">${esc(kicker)}</p>
        <p class="dv-t">O devocional de hoje ainda não chegou</p>
        <p class="dv-m">${esc(avisoCpb() ?? 'Com internet, ele chega sozinho do site da CPB (ou do editor).')}</p>
      </div>`;
  }
  return html`
    <div class="dv-hoje card">
      <p class="dv-k">${esc(kicker)}</p>
      <h2 class="dv-t">${esc(dev.titulo)}</h2>
      <p class="dv-m">${lido ? `<span class="dv-lido">${icons.check} Lido</span>` : ''}${esc(dev.categoria)} · ${PUBLICO_LABEL[state.publico]} · ${minutosDeLeitura(dev)} min de leitura</p>
      <button type="button" class="btn ${lido ? 'btn-secondary' : 'btn-primary'} btn-block" data-dia="${hoje}">
        ${lido ? 'Ler de novo' : 'Ler o devocional de hoje'} ${icons.arrowRight}
      </button>
    </div>`;
}

function linha(d: Dia, hoje: ISODate, aba: Aba): string {
  const ehHoje = d.data === hoje;
  const estado = d.lido ? 'lido' : ehHoje ? 'hoje' : 'perdido';
  const sub =
    aba === 'anotacoes' && d.anot
      ? resumoAnotacoes(d.anot)
      : ehHoje
        ? d.lido
          ? 'Hoje · lido'
          : 'Hoje · ainda não lido'
        : d.lido
          ? d.dev.categoria
          : `${d.dev.categoria} · não lido`;
  const dia = fromISO(d.data).getDate();
  const label = `${dia} de ${MESES[fromISO(d.data).getMonth()]}, ${d.dev.titulo}, ${
    d.lido ? 'lido' : 'não lido'
  }${d.fav ? ', favorito' : ''}${d.anot ? `, ${resumoAnotacoes(d.anot)}` : ''}`;
  return html`
    <li>
      <button type="button" class="dv-row is-${estado}" data-dia="${d.data}" aria-label="${esc(label)}">
        <span class="dv-dot" aria-hidden="true"></span>
        <span class="day-num">${dia}<small>${weekdayShort(d.data)}</small></span>
        <span class="dv-tt"><b>${esc(d.dev.titulo)}</b><small>${esc(sub)}</small></span>
        <span class="dv-ic" aria-hidden="true">${d.fav ? `<span class="fav-mini">${icons.heart}</span>` : ''}${
          d.anot ? `<span class="dv-nota">${icons.pencil}</span>` : ''
        }</span>
      </button>
    </li>`;
}

function vazio(aba: Aba, mes: string): string {
  const [icone, titulo, sub] =
    aba === 'favoritos'
      ? [icons.heart, `Nenhum favorito em ${mes}`, 'Toque no coração ao ler um devocional para guardá-lo aqui.']
      : aba === 'anotacoes'
        ? [icons.highlight, `Nenhuma anotação em ${mes}`, 'Toque numa frase do devocional para grifar ou comentar.']
        : [icons.book, 'Nenhum devocional neste mês ainda', 'Os devocionais do mês aparecem aqui conforme os dias passam.'];
  return html`
    <div class="empty dv-vazio">
      <div class="empty-icon">${icone}</div>
      <p class="empty-title">${titulo}</p>
      <p class="empty-sub">${sub}</p>
    </div>`;
}

/**
 * Aba Devocionais: o de hoje, o progresso do mês e os devocionais do mês
 * (todos, favoritos ou com anotações). Só o mês atual fica acessível:
 * quando o mês vira, a lista recomeça (e os meses passados são apagados do aparelho).
 */
export function devocionaisView(): View {
  return {
    mount(el) {
      let ativo = true;
      let dados: unknown[] = [];
      let dias: Dia[] = [];

      const instantaneo = () => [state.hoje, state.publico, state.leituras, state.favoritos, state.importados, state.cpb, state.cpbMeta, state.anotacoesDev];

      const listaHTML = () => {
        const hoje = state.hoje;
        const mes = MESES[Number(hoje.slice(5, 7)) - 1];
        const lista =
          abaAtual === 'favoritos' ? dias.filter((d) => d.fav) : abaAtual === 'anotacoes' ? dias.filter((d) => d.anot) : dias;
        return lista.length
          ? `<ul class="card dv-lista">${lista.map((d) => linha(d, hoje, abaAtual)).join('')}</ul>`
          : vazio(abaAtual, mes);
      };

      const render = async (animar: boolean) => {
        dados = instantaneo();
        const hoje = state.hoje;
        const livro = await carregarLivro(state.publico);
        if (!ativo) return;
        dias = diasDoMes(livro, hoje);
        const devHoje = devocionalDoDia(livro, hoje);
        const lidoHoje = dias.some((d) => d.data === hoje && d.lido);

        const [y, m] = hoje.split('-').map(Number);
        const passados = datesOfMonth(y, m).filter((d) => d <= hoje);
        const lidos = passados.filter((d) => state.leituras[d]?.lido).length;
        const pct = Math.round((lidos / passados.length) * 100);

        el.innerHTML = html`
          <section class="screen devocionais ${animar ? 'enter' : ''}">
            <h1 class="screen-title">Devocionais</h1>
            ${cartaoHoje(devHoje, hoje, lidoHoje)}
            <div class="dv-mes">
              <div class="dv-mes-top"><b>${capitalize(MESES[m - 1])}</b><small>${lidos} de ${plural(passados.length, 'dia lido', 'dias lidos')}</small></div>
              <div class="dv-barra" role="progressbar" aria-label="Dias lidos no mês" aria-valuemin="0"
                aria-valuemax="${passados.length}" aria-valuenow="${lidos}"><i style="width:${pct}%"></i></div>
            </div>
            <div class="segmented dv-abas" role="tablist" aria-label="Mostrar">
              ${ABAS.map(
                (a) => `<button type="button" role="tab" data-aba="${a.id}" class="${a.id === abaAtual ? 'active' : ''}"
                  aria-selected="${a.id === abaAtual}">${a.nome}</button>`,
              ).join('')}
            </div>
            <div class="dv-conteudo" data-lista>${listaHTML()}</div>
          </section>`;
      };

      el.onclick = (e) => {
        const t = e.target as HTMLElement;
        const aba = t.closest<HTMLElement>('[data-aba]')?.dataset.aba as Aba | undefined;
        if (aba) {
          if (aba === abaAtual) return;
          abaAtual = aba;
          el.querySelectorAll<HTMLElement>('[data-aba]').forEach((b) => {
            const on = b.dataset.aba === aba;
            b.classList.toggle('active', on);
            b.setAttribute('aria-selected', String(on));
          });
          const box = el.querySelector<HTMLElement>('[data-lista]');
          if (box) {
            box.innerHTML = listaHTML();
            if (!reducedMotion()) replayClass(box, 'dv-troca');
          }
          return;
        }
        const dia = t.closest<HTMLElement>('[data-dia]')?.dataset.dia;
        if (dia) irPara({ nome: 'ler', data: dia });
      };

      const unsub = subscribe(() => {
        if (instantaneo().some((v, i) => v !== dados[i])) void render(false);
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
