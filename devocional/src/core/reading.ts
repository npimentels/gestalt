import { addDays, type ISODate } from './dates';

export type Publico = 'adulto' | 'jovem' | 'mulher';
/** Todos os públicos que já existiram (histórico e backups antigos podem ter "mulher"). */
export const PUBLICOS: Publico[] = ['adulto', 'jovem', 'mulher'];
/** Públicos oferecidos no app e no editor. */
export const PUBLICOS_ATIVOS: Publico[] = ['adulto', 'jovem'];
export const PUBLICO_LABEL: Record<Publico, string> = {
  adulto: 'Adulto',
  jovem: 'Jovem',
  mulher: 'Mulher',
};

export interface RegistroLeitura {
  lido: boolean;
  /** Data local (YYYY-MM-DD) em que a leitura aconteceu. */
  lido_em: ISODate;
  publico: Publico;
}

export type Leituras = Record<ISODate, RegistroLeitura>;

/**
 * prazo    → lido no próprio dia (verde forte)
 * atrasado → lido depois, pelo histórico (verde claro)
 * nao_lido → dia passado (ou hoje) sem leitura
 * futuro   → ainda não chegou
 */
export type StatusDia = 'prazo' | 'atrasado' | 'nao_lido' | 'futuro';

export function statusDoDia(data: ISODate, hoje: ISODate, leituras: Leituras): StatusDia {
  if (data > hoje) return 'futuro';
  const r = leituras[data];
  if (!r || !r.lido) return 'nao_lido';
  return r.lido_em <= data ? 'prazo' : 'atrasado';
}

export const lidoNoPrazo = (data: ISODate, leituras: Leituras) => {
  const r = leituras[data];
  return !!r && r.lido && r.lido_em <= data;
};

/**
 * Marca o dia como lido. Não sobrescreve uma leitura já registrada
 * (a primeira data de leitura é a que vale). Dias futuros são ignorados.
 * Retorna um novo objeto (ou o mesmo, se nada mudou).
 */
export function marcarLido(
  leituras: Leituras,
  data: ISODate,
  hoje: ISODate,
  publico: Publico,
): Leituras {
  if (data > hoje) return leituras;
  if (leituras[data]?.lido) return leituras;
  return { ...leituras, [data]: { lido: true, lido_em: hoje, publico } };
}

/**
 * Dia "aceso" para o foguinho: o devocional lido no próprio dia OU a lição estudada no próprio dia.
 * `licao` = datas em que a lição foi estudada no prazo.
 */
export const ativoNoPrazo = (data: ISODate, leituras: Leituras, licao?: ReadonlySet<ISODate>) =>
  lidoNoPrazo(data, leituras) || !!licao?.has(data);

/** Devocional e lição no próprio dia. */
export const diaCompleto = (data: ISODate, leituras: Leituras, licao?: ReadonlySet<ISODate>) =>
  lidoNoPrazo(data, leituras) && !!licao?.has(data);

/**
 * Sequência de dias acesos, calculada andando para trás.
 * Se hoje ainda não foi aceso, começa a contar de ontem
 * (assim a sequência não zera durante o dia).
 */
export function calcularSequencia(leituras: Leituras, hoje: ISODate, licao?: ReadonlySet<ISODate>): number {
  let d = ativoNoPrazo(hoje, leituras, licao) ? hoje : addDays(hoje, -1);
  let n = 0;
  // limite de segurança: ~30 anos
  while (n < 11000 && ativoNoPrazo(d, leituras, licao)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

/**
 * Situação do dia somando devocional e lição (calendário da jornada e semana do foguinho):
 * prazo se algum dos dois foi feito no dia; atrasado se só foi feito depois.
 */
export function statusAtividade(
  data: ISODate,
  hoje: ISODate,
  leituras: Leituras,
  licaoPrazo?: ReadonlySet<ISODate>,
  licaoQualquer?: ReadonlySet<ISODate>,
): StatusDia {
  if (data > hoje) return 'futuro';
  if (ativoNoPrazo(data, leituras, licaoPrazo)) return 'prazo';
  if (leituras[data]?.lido || licaoQualquer?.has(data)) return 'atrasado';
  return 'nao_lido';
}

/** Últimos `n` dias terminando em hoje (hoje é o último). */
export function ultimosDias(hoje: ISODate, n = 10): ISODate[] {
  return Array.from({ length: n }, (_, i) => addDays(hoje, i - (n - 1)));
}

export const STATUS_LABEL: Record<StatusDia, string> = {
  prazo: 'Lido!',
  atrasado: 'Lido atrasado!',
  nao_lido: 'Não lido',
  futuro: 'Ainda não disponível',
};

/** Maior sequência de dias acesos que já houve (o recorde). */
export function maiorSequencia(leituras: Leituras, licao?: ReadonlySet<ISODate>): number {
  const dias = [...new Set([...Object.keys(leituras).filter((d) => lidoNoPrazo(d, leituras)), ...(licao ?? [])])].sort();
  let melhor = 0;
  let atual = 0;
  let anterior = '';
  for (const d of dias) {
    atual = anterior && addDays(anterior, 1) === d ? atual + 1 : 1;
    melhor = Math.max(melhor, atual);
    anterior = d;
  }
  return melhor;
}

/** Domingo a sábado da semana de `hoje`. */
export function semanaDe(hoje: ISODate): ISODate[] {
  const [y, m, d] = hoje.split('-').map(Number);
  const dow = new Date(y, m - 1, d).getDay();
  return Array.from({ length: 7 }, (_, i) => addDays(hoje, i - dow));
}

/** Dias com estudo (no prazo ou depois) entre `dias`, e quantos desses dias já chegaram. */
export function contarLidos(
  dias: ISODate[],
  hoje: ISODate,
  leituras: Leituras,
  licaoQualquer?: ReadonlySet<ISODate>,
): { lidos: number; passados: number } {
  let lidos = 0;
  let passados = 0;
  for (const d of dias) {
    if (d > hoje) continue;
    passados++;
    if (leituras[d]?.lido || licaoQualquer?.has(d)) lidos++;
  }
  return { lidos, passados };
}
