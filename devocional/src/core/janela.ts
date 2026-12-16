/**
 * Quais meses de devocionais o aparelho guarda.
 *
 * Só o mês atual é lido (os anteriores não abrem mais), então o app guarda
 * o mês atual e os próximos {@link MESES_A_FRENTE} meses. Quando o mês vira,
 * o que ficou para trás é apagado: o texto dos devocionais e os grifos e
 * comentários feitos neles (que, sem o texto, apareceriam no mesmo dia do ano seguinte).
 *
 * Os dias são "MM-DD" (sem ano), então "mês passado" e "mês que vem do ano seguinte"
 * se confundem: a janela resolve isso olhando só para a frente a partir do mês atual.
 */
import type { ISODate } from './dates';
import type { AnotacoesLicao } from './licao-notas';
import type { Conteudo } from './pacote';
import { PUBLICOS } from './reading';

/** Meses guardados além do atual (dezembro guarda dezembro, janeiro, fevereiro e março). */
export const MESES_A_FRENTE = 3;

/** "MM" dos meses guardados, a partir do mês de `hoje`. */
export function mesesGuardados(hoje: ISODate): string[] {
  const m = Number(hoje.slice(5, 7));
  const out: string[] = [];
  for (let i = 0; i <= MESES_A_FRENTE; i++) out.push(String(((m - 1 + i) % 12) + 1).padStart(2, '0'));
  return out;
}

/** O dia "MM-DD" está num mês guardado? */
export function diaGuardado(mmdd: string, hoje: ISODate): boolean {
  return mesesGuardados(hoje).includes(mmdd.slice(0, 2));
}

/** Tira do conteúdo os dias fora da janela. Devolve o mesmo objeto se nada saiu. */
export function podarConteudo(c: Conteudo, hoje: ISODate): { conteudo: Conteudo; removidos: number } {
  const meses = mesesGuardados(hoje);
  const out: Conteudo = {};
  let removidos = 0;
  for (const p of PUBLICOS) {
    const livro = c[p];
    if (!livro) continue;
    const fica = Object.entries(livro).filter(([k]) => meses.includes(k.slice(0, 2)));
    removidos += Object.keys(livro).length - fica.length;
    if (fica.length) out[p] = Object.fromEntries(fica);
  }
  return removidos ? { conteudo: out, removidos } : { conteudo: c, removidos: 0 };
}

/** Tira as anotações de devocionais ("publico/MM-DD") de dias fora da janela. */
export function podarAnotacoesDev(a: AnotacoesLicao, hoje: ISODate): { anotacoes: AnotacoesLicao; removidas: number } {
  const meses = mesesGuardados(hoje);
  const fica = Object.entries(a).filter(([k]) => meses.includes(k.slice(-5, -3)));
  const removidas = Object.keys(a).length - fica.length;
  return removidas ? { anotacoes: Object.fromEntries(fica), removidas } : { anotacoes: a, removidas: 0 };
}
