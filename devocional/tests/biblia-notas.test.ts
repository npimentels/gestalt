import { describe, expect, it } from 'vitest';
import { comentarVersos, limparNotasBiblia, listarNotasBiblia, notaDosVersos, notasDoCapitulo } from '../src/core/biblia';
import { montarBackup, validarBackup } from '../src/core/backup';

describe('comentários na Bíblia', () => {
  it('comenta uma faixa e reencontra pelo versículo', () => {
    let n = comentarVersos({}, 'JHN', 3, [17, 16], '  Amor de Deus  ', 1);
    expect(n).toEqual({ 'JHN.3.16': { texto: 'Amor de Deus', ate: 17, em: 1 } });
    expect(notaDosVersos(n, 'JHN', 3, [17])?.chave).toBe('JHN.3.16');
    expect(notaDosVersos(n, 'JHN', 3, [18])).toBeNull();
    // editar a partir de outro versículo da faixa amplia a faixa e troca o texto
    n = comentarVersos(n, 'JHN', 3, [17, 18], 'Novo', 2);
    expect(n).toEqual({ 'JHN.3.16': { texto: 'Novo', ate: 18, em: 2 } });
    expect(notasDoCapitulo(n, 'JHN', 3)).toHaveLength(1);
    expect(listarNotasBiblia(n)[0]).toMatchObject({ livro: 'JHN', cap: 3, de: 16, ate: 18 });
    // texto vazio apaga
    expect(comentarVersos(n, 'JHN', 3, [16], '  ', 3)).toEqual({});
  });
  it('descarta comentários inválidos e vai no backup', () => {
    const v = limparNotasBiblia({
      'JHN.3.16': { texto: 'ok', ate: 16, em: 1 },
      'XXX.1.1': { texto: 'livro errado', ate: 1, em: 1 },
      'JHN.3.20': { texto: 'faixa invertida', ate: 2, em: 1 },
      'GEN.1.1': { texto: '', ate: 1, em: 1 },
    });
    expect(Object.keys(v)).toEqual(['JHN.3.16']);
    const r = validarBackup(JSON.stringify(montarBackup({}, [], {}, new Date(), { notasBiblia: v })));
    expect(r.ok && r.backup.notasBiblia).toEqual(v);
  });
  it('anotações de devocional vão no backup', () => {
    const anot = { 'adulto/12-16': { marcas: [], nota: 'Orar', em: 1 } };
    const r = validarBackup(JSON.stringify(montarBackup({}, [], {}, new Date(), { anotacoesDevocional: anot })));
    expect(r.ok && r.backup.anotacoesDevocional).toEqual(anot);
  });
});
