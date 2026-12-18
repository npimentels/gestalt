/** Card "Escola Sabatina" na tela inicial: o estudo de hoje e a barrinha da semana. */
import { chaveEstudo, diasDeEstudo, EDICAO_LABEL } from '../../core/licao';
import { state } from '../../core/state';
import { esc } from '../dom';
import { icons } from '../icons';
import { abrirDoInicio, trocarPara } from '../router';
import { ehSemInternet, nomeDoDia, semanaAtual, type Semana } from './comum';
import { carregarCapas } from './imagens';

/** Último card desenhado: a tela inicial redesenha sem "piscar" enquanto confere os dados. */
let ultimo = '';
/** Detalhe do título da seção na tela inicial ("Lição 12"), do último card desenhado. */
let detalhe = '';
export const detalheLicao = () => detalhe;

export const cardLicaoInicial = () =>
  ultimo ||
  `<div class="card es-card es-carregando" data-es aria-busy="true"><div class="es-banner"></div><div class="es-body"><i></i><i></i></div></div>`;

function htmlDaSemana(s: Semana): string {
  const q = s.tri.id;
  const l = s.licao.id;
  const dias = diasDeEstudo(s.lc.dias);
  const feitos = dias.filter((d) => state.estudos[chaveEstudo(q, l, d.id)]).length;
  const hoje = s.hoje;
  const feitoHoje = !!hoje && !!state.estudos[chaveEstudo(q, l, hoje.id)];
  const num = s.tc.licoes.indexOf(s.licao) + 1 || Number(l);
  const barras = dias
    .map((d) => {
      const ok = !!state.estudos[chaveEstudo(q, l, d.id)];
      return `<i class="${ok ? 'ok' : d.id === hoje?.id ? 'hoje' : ''}"></i>`;
    })
    .join('');
  const meta = hoje
    ? feitoHoje
      ? `${icons.check} Estudado hoje`
      : `${nomeDoDia(hoje.data!)} · estudo de hoje`
    : 'Lição da semana';
  const alvo = hoje ? `${q}|${l}|${hoje.id}` : `${q}|${l}|`;
  return `
    <button type="button" class="card es-card${feitoHoje ? ' feito' : ''}" data-es="${esc(alvo)}"
      aria-label="Escola Sabatina, lição ${num}: ${esc(hoje?.titulo ?? s.licao.titulo)}">
      <span class="es-banner" style="--cor:${s.tri.cor}" data-detalhe="Lição ${num}" ${s.licao.capa ? `data-capa="${esc(s.licao.capa)}" data-largura="720"` : ''}></span>
      <span class="es-body">
        <span class="es-t">${esc(hoje?.titulo ?? s.licao.titulo)}</span>
        <span class="es-m">${meta}</span>
        <span class="continue-go" aria-hidden="true">${feitoHoje ? icons.check : icons.arrowRight}</span>
        <span class="es-dias" aria-hidden="true">${barras}<small>${feitos} de 7</small></span>
      </span>
    </button>`;
}

const avisoHTML = (texto: string) => `
  <button type="button" class="card es-card es-aviso" data-es="">
    <span class="es-aviso-ic">${icons.licao}</span>
    <span class="es-body"><span class="es-k2">Escola Sabatina · ${EDICAO_LABEL[state.edicao]}</span><span class="es-m">${texto}</span></span>
    <span class="chev">${icons.chevronRight}</span>
  </button>`;

/** Confere os dados e troca o card (só se mudou). */
export async function atualizarCardLicao(raiz: HTMLElement, ativo: () => boolean) {
  let html: string;
  try {
    const s = await semanaAtual(state.edicao, state.hoje);
    html = s ? htmlDaSemana(s) : avisoHTML('O próximo trimestre ainda não foi publicado. Toque para ver as lições.');
  } catch (e) {
    html = avisoHTML(
      ehSemInternet(e)
        ? 'Conecte-se à internet uma vez para baixar a lição desta semana.'
        : 'Não foi possível abrir a lição agora. Toque para tentar de novo.',
    );
  }
  if (!ativo()) return;
  const atual = raiz.querySelector<HTMLElement>('[data-es]');
  if (!atual) return;
  detalhe = /data-detalhe="([^"]*)"/.exec(html)?.[1] ?? '';
  const sub = raiz.querySelector('[data-sec-licao]');
  if (sub) sub.textContent = detalhe;
  if (html !== ultimo || atual.classList.contains('es-carregando')) {
    const novo = document.createRange().createContextualFragment(html).firstElementChild as HTMLElement;
    const estavaCarregando = atual.classList.contains('es-carregando');
    atual.replaceWith(novo);
    if (estavaCarregando) novo.classList.add('es-entra');
    carregarCapas(novo);
  } else {
    carregarCapas(atual);
  }
  ultimo = html;
}

/** Clique no card. */
export function abrirCardLicao(alvo: string) {
  const [q, l, d] = alvo.split('|');
  if (q && l && d) abrirDoInicio({ nome: 'estudo', q, l, d });
  else if (q && l) abrirDoInicio({ nome: 'semana', q, l });
  else trocarPara({ nome: 'licao' });
}
