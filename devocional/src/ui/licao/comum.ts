/** Peças comuns das telas da Escola Sabatina. */
import { fromISO, MESES, type ISODate } from '../../core/dates';
import {
  diasDeEstudo,
  licaoDeHoje,
  trimestreDeHoje,
  type DiaResumo,
  type Edicao,
  type LicaoCompleta,
  type LicaoResumo,
  type Trimestre,
  type TrimestreCompleto,
} from '../../core/licao';
import { fonteLicao, SemInternet } from '../../core/licao-fonte';
import { esc } from '../dom';
import { icons } from '../icons';

const DIA_NOME = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const MES_CURTO = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** "Quarta", "Sábado"… */
export const nomeDoDia = (d: ISODate) => DIA_NOME[fromISO(d).getDay()];

/** "12 a 18 de dez" · "28 de nov a 4 de dez" */
export function faixaDatas(ini: ISODate, fim: ISODate): string {
  const [, m1, d1] = ini.split('-').map(Number);
  const [, m2, d2] = fim.split('-').map(Number);
  if (m1 === m2) return `${d1} a ${d2} de ${MES_CURTO[m2 - 1]}`;
  return `${d1} de ${MES_CURTO[m1 - 1]} a ${d2} de ${MES_CURTO[m2 - 1]}`;
}

/** "16 de dezembro" */
export const diaMesLongo = (d: ISODate) => `${Number(d.slice(8, 10))} de ${MESES[Number(d.slice(5, 7)) - 1]}`;

/** "Out · Nov · Dez 2026" a partir do período da API (encurta os meses). */
export function periodoCurto(t: Trimestre): string {
  const p = t.periodo.replace(/([A-ZÀ-Ú][a-zà-ú]{2})[a-zà-ú]*/g, '$1');
  return p || faixaDatas(t.inicio, t.fim);
}

export interface Semana {
  tri: Trimestre;
  tc: TrimestreCompleto;
  licao: LicaoResumo;
  lc: LicaoCompleta;
  /** Estudo de hoje (null em dia sem estudo, ex.: entre trimestres). */
  hoje: DiaResumo | null;
}

/** Trimestre da edição que vale hoje (com as lições). */
export async function trimestreAtual(edicao: Edicao, hoje: ISODate): Promise<TrimestreCompleto | null> {
  const f = fonteLicao();
  const t = trimestreDeHoje(await f.trimestres(), edicao, hoje);
  return t ? f.trimestre(t.id, t.inicio <= hoje && hoje <= t.fim) : null;
}

/** A lição desta semana da edição, com os dias. */
export async function semanaAtual(edicao: Edicao, hoje: ISODate): Promise<Semana | null> {
  const tc = await trimestreAtual(edicao, hoje);
  if (!tc) return null;
  const licao = licaoDeHoje(tc.licoes, hoje);
  if (!licao) return null;
  const lc = await fonteLicao().licao(tc.trimestre.id, licao.id, true);
  const dia = diasDeEstudo(lc.dias).find((d) => d.data === hoje) ?? null;
  return { tri: tc.trimestre, tc, licao, lc, hoje: dia };
}

export const ehSemInternet = (e: unknown) => e instanceof SemInternet;

/** Mensagem amigável para um erro ao carregar. */
export function avisoErroHTML(e: unknown, compacto = false): string {
  const off = ehSemInternet(e);
  return `
    <div class="ls-aviso${compacto ? ' compacto' : ''}">
      <div class="ls-aviso-ic">${off ? icons.cloudOff : icons.book}</div>
      <p class="ls-aviso-t">${off ? 'Sem internet por enquanto' : 'Não foi possível abrir a lição'}</p>
      <p class="ls-aviso-s">${
        off
          ? 'Conecte-se uma vez para baixar o trimestre. Depois ele fica guardado e abre mesmo sem internet.'
          : esc(e instanceof Error ? e.message : 'Tente de novo daqui a pouco.')
      }</p>
      <button type="button" class="btn btn-secondary" data-tentar>Tentar de novo</button>
    </div>`;
}

/** Esqueleto enquanto carrega (mantém a altura, sem "pulo"). */
export const esqueletoHTML = (linhas = 3) =>
  `<div class="ls-esq" aria-hidden="true">${Array.from({ length: linhas }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div>`;

/** Rótulo do dia no estudo: "Sábado à tarde" para o primeiro dia (como na lição impressa). */
export function rotuloDia(d: DiaResumo, primeiro: boolean): string {
  if (!d.data) return 'Para o professor';
  const n = nomeDoDia(d.data);
  return primeiro && n === 'Sábado' ? 'Sábado à tarde' : n;
}
