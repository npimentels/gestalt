import { describe, expect, it } from 'vitest';
import { diaGuardado, mesesGuardados, podarAnotacoesDev, podarConteudo } from '../src/core/janela';
import type { Devocional } from '../src/core/formato';

const dev = (titulo: string): Devocional => ({ categoria: 'Fé', titulo, versiculo: 'v', referencia: 'Jo 1:1', texto: 't' });

describe('janela de meses guardados', () => {
  it('guarda o mês atual e os 3 seguintes, virando o ano', () => {
    expect(mesesGuardados('2026-12-16')).toEqual(['12', '01', '02', '03']);
    expect(mesesGuardados('2027-01-01')).toEqual(['01', '02', '03', '04']);
    expect(mesesGuardados('2026-10-31')).toEqual(['10', '11', '12', '01']);
  });

  it('diaGuardado', () => {
    expect(diaGuardado('12-01', '2026-12-16')).toBe(true);
    expect(diaGuardado('01-15', '2026-12-16')).toBe(true);
    expect(diaGuardado('11-30', '2026-12-16')).toBe(false);
    expect(diaGuardado('04-01', '2026-12-16')).toBe(false);
  });

  it('podarConteudo tira os meses passados de todos os públicos', () => {
    const c = {
      adulto: { '11-30': dev('a'), '12-01': dev('b'), '01-02': dev('c') },
      jovem: { '11-05': dev('d') },
    };
    const r = podarConteudo(c, '2026-12-16');
    expect(r.removidos).toBe(2);
    expect(r.conteudo).toEqual({ adulto: { '12-01': dev('b'), '01-02': dev('c') } });
  });

  it('podarConteudo devolve o mesmo objeto quando nada sai', () => {
    const c = { adulto: { '12-01': dev('b') } };
    const r = podarConteudo(c, '2026-12-16');
    expect(r.removidos).toBe(0);
    expect(r.conteudo).toBe(c);
  });

  it('podarAnotacoesDev tira as anotações de meses passados', () => {
    const dia = { marcas: [], nota: 'x', em: 1 };
    const a = { 'adulto/11-30': dia, 'adulto/12-01': dia, 'jovem/09-10': dia };
    const r = podarAnotacoesDev(a, '2026-12-16');
    expect(r.removidas).toBe(2);
    expect(Object.keys(r.anotacoes)).toEqual(['adulto/12-01']);
    expect(podarAnotacoesDev({ 'adulto/12-01': dia }, '2026-12-16').removidas).toBe(0);
  });
});
