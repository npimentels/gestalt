import { addDays, type ISODate } from './dates';

export type Publico = 'adulto' | 'jovem' | 'mulher';
export const PUBLICOS: Publico[] = ['adulto', 'jovem', 'mulher'];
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
 * Sequência de dias lidos no prazo, calculada andando para trás.
 * Se hoje ainda não foi lido, começa a contar de ontem
 * (assim a sequência não zera durante o dia).
 */
export function calcularSequencia(leituras: Leituras, hoje: ISODate): number {
  let d = lidoNoPrazo(hoje, leituras) ? hoje : addDays(hoje, -1);
  let n = 0;
  // limite de segurança: ~30 anos
  while (n < 11000 && lidoNoPrazo(d, leituras)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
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

/** Maior sequência de dias lidos no prazo que já houve (o recorde). */
export function maiorSequencia(leituras: Leituras): number {
  const dias = Object.keys(leituras)
    .filter((d) => lidoNoPrazo(d, leituras))
    .sort();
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

/** Dias lidos (no prazo ou depois) entre `dias`, e quantos desses dias já chegaram. */
export function contarLidos(dias: ISODate[], hoje: ISODate, leituras: Leituras): { lidos: number; passados: number } {
  let lidos = 0;
  let passados = 0;
  for (const d of dias) {
    if (d > hoje) continue;
    passados++;
    if (leituras[d]?.lido) lidos++;
  }
  return { lidos, passados };
}
