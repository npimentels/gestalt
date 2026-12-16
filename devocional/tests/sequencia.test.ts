import { describe, expect, it } from 'vitest';
import { contarLidos, maiorSequencia, semanaDe, type Leituras } from '../src/core/reading';
import { limparNome, saudacao } from '../src/core/saudacao';

const lido = (d: string, em = d) => ({ lido: true, lido_em: em, publico: 'adulto' as const });
const L = (dias: string[], atrasados: Record<string, string> = {}): Leituras =>
  Object.fromEntries([...dias.map((d) => [d, lido(d)]), ...Object.entries(atrasados).map(([d, em]) => [d, lido(d, em)])]);

describe('sequência', () => {
  it('recorde: maior trecho de dias lidos no prazo (atrasado quebra)', () => {
    const l = L(['2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-05', '2026-12-06'], { '2026-12-02': '2026-12-04' });
    expect(maiorSequencia(l)).toBe(4);
    expect(maiorSequencia({})).toBe(0);
  });

  it('semana começa no domingo', () => {
    expect(semanaDe('2026-12-16')).toEqual([
      '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19',
    ]);
    expect(semanaDe('2026-12-13')[0]).toBe('2026-12-13');
    expect(semanaDe('2027-01-01')[0]).toBe('2026-12-27');
  });

  it('conta lidos (inclusive atrasados) só até hoje', () => {
    const l = L(['2026-12-13', '2026-12-14'], { '2026-12-15': '2026-12-16' });
    expect(contarLidos(semanaDe('2026-12-16'), '2026-12-16', l)).toEqual({ lidos: 3, passados: 4 });
  });
});

describe('saudação', () => {
  const h = (hora: number) => new Date(2026, 11, 16, hora, 30);
  it('muda com a hora', () => {
    expect(saudacao(h(4))).toBe('Boa noite');
    expect(saudacao(h(5))).toBe('Bom dia');
    expect(saudacao(h(11))).toBe('Bom dia');
    expect(saudacao(h(12))).toBe('Boa tarde');
    expect(saudacao(h(17))).toBe('Boa tarde');
    expect(saudacao(h(18))).toBe('Boa noite');
  });
  it('limpa o nome', () => {
    expect(limparNome('  Ana   Clara \n')).toBe('Ana Clara');
    expect(limparNome(42)).toBe('');
    expect(limparNome('x'.repeat(40))).toHaveLength(24);
  });
});
