import { describe, expect, it } from 'vitest';
import { addDays, diasEntre, quandoFoi } from '../src/core/dates';
import {
  lerRefVersiculo,
  textoDoVersiculo,
  versiculoDoDia,
  VERSICULOS_DO_DIA,
} from '../src/core/versiculo-dia';

describe('versículo do dia', () => {
  it('lê referências simples e faixas', () => {
    expect(lerRefVersiculo('PSA.23.1')).toEqual({ livro: 'PSA', cap: 23, versos: [1] });
    expect(lerRefVersiculo('PRO.3.5-6')).toEqual({ livro: 'PRO', cap: 3, versos: [5, 6] });
    expect(lerRefVersiculo('XYZ.1.1')).toBeNull();
    expect(lerRefVersiculo('PSA.23.3-1')).toBeNull();
  });

  it('a lista não tem repetidos', () => {
    expect(new Set(VERSICULOS_DO_DIA).size).toBe(VERSICULOS_DO_DIA.length);
  });

  it('todos existem no texto, sem notas de citação e com tamanho de card', async () => {
    for (const ref of VERSICULOS_DO_DIA) {
      const r = lerRefVersiculo(ref);
      expect(r, ref).not.toBeNull();
      const v = await textoDoVersiculo(r!);
      expect(v, ref).not.toBeNull();
      expect(v!.texto.length, ref).toBeLessThanOrEqual(330);
      // a Bíblia Livre anota citações do AT no fim do versículo ("Isaías 28:16"); não servem para o card
      expect(v!.texto, ref).not.toMatch(/\d+:\d+/);
      expect(v!.texto[0], ref).toBe(v!.texto[0].toLocaleUpperCase('pt-BR'));
    }
  });

  it('é o mesmo o dia todo, muda no dia seguinte e percorre a lista inteira', () => {
    const inicio = '2026-12-06';
    expect(versiculoDoDia(inicio)).toEqual(versiculoDoDia(inicio));
    const vistos = new Set<string>();
    let anterior = '';
    for (let i = 0; i < VERSICULOS_DO_DIA.length; i++) {
      const v = versiculoDoDia(addDays(inicio, i));
      const chave = `${v.livro}.${v.cap}.${v.versos.join('-')}`;
      expect(chave).not.toBe(anterior);
      anterior = chave;
      vistos.add(chave);
    }
    expect(vistos.size).toBe(VERSICULOS_DO_DIA.length);
  });

  it('monta texto e referência de faixas', async () => {
    const v = await textoDoVersiculo(lerRefVersiculo('PRO.3.5-6')!);
    expect(v!.referencia).toBe('Provérbios 3:5-6');
    expect(v!.texto).toMatch(/^Confia no SENHOR.*veredas\.$/);
  });
});

describe('quando foi a última leitura', () => {
  it('conta dias entre datas, atravessando meses e anos', () => {
    expect(diasEntre('2026-12-06', '2026-12-06')).toBe(0);
    expect(diasEntre('2026-02-28', '2026-03-01')).toBe(1);
    expect(diasEntre('2026-12-31', '2027-01-02')).toBe(2);
    expect(diasEntre('2026-10-20', '2026-11-03')).toBe(14); // fim do horário de verão em outros fusos
  });

  it('escreve de forma relativa', () => {
    const hoje = '2026-12-06';
    expect(quandoFoi(hoje, hoje)).toBe('hoje');
    expect(quandoFoi('2026-12-05', hoje)).toBe('ontem');
    expect(quandoFoi('2026-12-03', hoje)).toBe('há 3 dias');
    expect(quandoFoi('2026-11-29', hoje)).toBe('há 7 dias');
    expect(quandoFoi('2026-11-02', hoje)).toBe('em 2 de novembro');
    expect(quandoFoi('2026-12-07', hoje)).toBe('hoje'); // relógio voltou
  });
});
