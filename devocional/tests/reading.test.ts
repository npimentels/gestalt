import { describe, expect, it } from 'vitest';
import {
  calcularSequencia,
  marcarLido,
  statusDoDia,
  ultimosDias,
  type Leituras,
} from '../src/core/reading';

const prazo = (d: string) => ({ lido: true, lido_em: d, publico: 'adulto' as const });
const atrasado = (_d: string, em: string) => ({ lido: true, lido_em: em, publico: 'adulto' as const });

describe('status do dia', () => {
  const hoje = '2026-09-10';
  const leituras: Leituras = {
    '2026-09-08': prazo('2026-09-08'),
    '2026-09-09': atrasado('2026-09-09', '2026-09-10'),
  };
  it('no prazo, atrasado, não lido e futuro', () => {
    expect(statusDoDia('2026-09-08', hoje, leituras)).toBe('prazo');
    expect(statusDoDia('2026-09-09', hoje, leituras)).toBe('atrasado');
    expect(statusDoDia('2026-09-07', hoje, leituras)).toBe('nao_lido');
    expect(statusDoDia('2026-09-10', hoje, leituras)).toBe('nao_lido');
    expect(statusDoDia('2026-09-11', hoje, leituras)).toBe('futuro');
  });
});

describe('marcar como lido', () => {
  it('grava a data real da leitura', () => {
    const l = marcarLido({}, '2026-09-10', '2026-09-10', 'jovem');
    expect(l['2026-09-10']).toEqual({ lido: true, lido_em: '2026-09-10', publico: 'jovem' });
  });
  it('leitura pelo histórico fica atrasada', () => {
    const l = marcarLido({}, '2026-09-01', '2026-09-10', 'adulto');
    expect(statusDoDia('2026-09-01', '2026-09-10', l)).toBe('atrasado');
  });
  it('não sobrescreve leitura existente nem marca futuro', () => {
    const base: Leituras = { '2026-09-10': prazo('2026-09-10') };
    expect(marcarLido(base, '2026-09-10', '2026-09-12', 'mulher')).toBe(base);
    expect(marcarLido(base, '2026-09-20', '2026-09-12', 'mulher')).toBe(base);
  });
});

describe('sequência', () => {
  it('zero sem leituras', () => {
    expect(calcularSequencia({}, '2026-09-10')).toBe(0);
  });

  it('conta hoje quando já lido', () => {
    const l: Leituras = {
      '2026-09-08': prazo('2026-09-08'),
      '2026-09-09': prazo('2026-09-09'),
      '2026-09-10': prazo('2026-09-10'),
    };
    expect(calcularSequencia(l, '2026-09-10')).toBe(3);
  });

  it('hoje ainda não lido: começa a contar de ontem (não zera)', () => {
    const l: Leituras = {
      '2026-09-08': prazo('2026-09-08'),
      '2026-09-09': prazo('2026-09-09'),
    };
    expect(calcularSequencia(l, '2026-09-10')).toBe(2);
  });

  it('ontem não lido e hoje não lido → 0', () => {
    const l: Leituras = { '2026-09-08': prazo('2026-09-08') };
    expect(calcularSequencia(l, '2026-09-10')).toBe(0);
  });

  it('leitura atrasada não conta e interrompe a sequência', () => {
    const l: Leituras = {
      '2026-09-07': prazo('2026-09-07'),
      '2026-09-08': atrasado('2026-09-08', '2026-09-10'),
      '2026-09-09': prazo('2026-09-09'),
      '2026-09-10': prazo('2026-09-10'),
    };
    expect(calcularSequencia(l, '2026-09-10')).toBe(2);
  });

  it('atravessa virada de mês', () => {
    const l: Leituras = {};
    for (const d of ['2026-08-30', '2026-08-31', '2026-09-01', '2026-09-02']) l[d] = prazo(d);
    expect(calcularSequencia(l, '2026-09-02')).toBe(4);
  });

  it('atravessa virada de ano', () => {
    const l: Leituras = {};
    for (const d of ['2026-12-30', '2026-12-31', '2027-01-01']) l[d] = prazo(d);
    expect(calcularSequencia(l, '2027-01-02')).toBe(3); // hoje (02/01) ainda não lido
  });

  it('atravessa 29/02 em ano bissexto', () => {
    const l: Leituras = {};
    for (const d of ['2028-02-28', '2028-02-29', '2028-03-01']) l[d] = prazo(d);
    expect(calcularSequencia(l, '2028-03-01')).toBe(3);
  });

  it('registro com lido=false não conta', () => {
    const l: Leituras = { '2026-09-09': { lido: false, lido_em: '2026-09-09', publico: 'adulto' } };
    expect(calcularSequencia(l, '2026-09-10')).toBe(0);
  });
});

describe('jornada', () => {
  it('últimos 10 dias terminando hoje', () => {
    const d = ultimosDias('2026-01-03', 10);
    expect(d).toHaveLength(10);
    expect(d[0]).toBe('2025-12-25');
    expect(d[9]).toBe('2026-01-03');
  });
});
