import { describe, expect, it } from 'vitest';
import {
  addDays,
  datesOfMonth,
  formatCountdown,
  isLeapYear,
  isValidISO,
  isValidMMDD,
  mmdd,
  msUntilMidnight,
  todayISO,
} from '../src/core/dates';
import { devocionalDoDia, paragrafos, sanitizeLivro } from '../src/core/content';

describe('datas', () => {
  it('usa o fuso local (não UTC) para "hoje"', () => {
    expect(todayISO(new Date(2026, 8, 10, 23, 59, 59))).toBe('2026-09-10');
    expect(todayISO(new Date(2026, 8, 11, 0, 0, 0))).toBe('2026-09-11');
  });

  it('soma dias atravessando mês e ano', () => {
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('chave MM-DD', () => {
    expect(mmdd('2026-09-10')).toBe('09-10');
    expect(mmdd('2028-02-29')).toBe('02-29');
  });

  it('29/02 só existe em ano bissexto', () => {
    expect(isLeapYear(2028)).toBe(true);
    expect(isLeapYear(2026)).toBe(false);
    expect(isLeapYear(1900)).toBe(false);
    expect(isLeapYear(2000)).toBe(true);
    expect(datesOfMonth(2026, 2)).toHaveLength(28);
    expect(datesOfMonth(2028, 2)).toHaveLength(29);
    expect(datesOfMonth(2028, 2).at(-1)).toBe('2028-02-29');
    expect(isValidISO('2026-02-29')).toBe(false);
    expect(isValidISO('2028-02-29')).toBe(true);
    // a chave sem ano aceita 02-29
    expect(isValidMMDD('02-29')).toBe(true);
    expect(isValidMMDD('02-30')).toBe(false);
    expect(isValidMMDD('13-01')).toBe(false);
    expect(isValidMMDD('04-31')).toBe(false);
  });

  it('conteúdo de 02-29 só aparece em ano bissexto', () => {
    const livro = sanitizeLivro({
      '02-29': { categoria: 'a', titulo: 'b', versiculo: 'c', referencia: 'd', texto: 'e' },
    });
    expect(devocionalDoDia(livro, '2028-02-29')?.titulo).toBe('b');
    // em 2026 não existe o dia 29/02 no calendário, logo nunca é consultado
    expect(datesOfMonth(2026, 2).map(mmdd)).not.toContain('02-29');
  });

  it('contagem regressiva até a meia-noite local', () => {
    const now = new Date(2026, 8, 10, 18, 47, 51);
    expect(msUntilMidnight(now)).toBe((5 * 3600 + 12 * 60 + 9) * 1000);
    expect(formatCountdown(msUntilMidnight(now))).toBe('05h 12min 09s');
    expect(formatCountdown(0)).toBe('00h 00min 00s');
  });
});

describe('conteúdo', () => {
  it('quebra parágrafos em \\n\\n', () => {
    expect(paragrafos('A\n\nB\n\n\nC')).toEqual(['A', 'B', 'C']);
  });

  it('livro vazio ou inválido não quebra', () => {
    expect(sanitizeLivro({})).toEqual({});
    expect(sanitizeLivro(null)).toEqual({});
    expect(sanitizeLivro({ '99-99': {}, '09-10': { titulo: 'x' } })).toEqual({});
  });
});

describe('citar versículo', () => {
  it('envolve em aspas e troca as internas por simples', async () => {
    const { citar } = await import('../src/core/content');
    expect(citar('Deus me fez esquecer.')).toBe('“Deus me fez esquecer.”');
    expect(citar('ouviu uma voz: “Saulo, Saulo?”')).toBe('“ouviu uma voz: ‘Saulo, Saulo?’”');
    expect(citar('disse: "Vem"')).toBe('“disse: ‘Vem’”');
  });
});
