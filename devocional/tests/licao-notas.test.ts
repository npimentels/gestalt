import { describe, expect, it } from 'vitest';
import {
  ajustarSelecao,
  anotacoesValidas,
  anotarDia,
  comentarMarca,
  contarAnotacoes,
  fraseEm,
  grifarTrecho,
  localizarMarcas,
  mudarCorMarca,
  removerMarca,
} from '../src/core/licao-notas';
import { montarBackup, validarBackup } from '../src/core/backup';

const TEXTO = 'Em Apocalipse 12:17, são mencionadas duas características que identificam a igreja do tempo do fim.';
const pos = (trecho: string) => {
  const i = TEXTO.indexOf(trecho);
  return [i, i + trecho.length] as const;
};

describe('ajustarSelecao', () => {
  it('tira espaços e completa palavras cortadas', () => {
    const [a] = pos('são');
    expect(ajustarSelecao(TEXTO, a + 1, a + 14)).toEqual({ ini: a, fim: a + 'são mencionadas'.length });
    const [b, c] = pos(' duas ');
    const r = ajustarSelecao(TEXTO, b, c)!;
    expect(TEXTO.slice(r.ini, r.fim)).toBe('duas');
  });
  it('seleção só de espaço não vale', () => {
    expect(ajustarSelecao(TEXTO, 2, 3)).toBeNull();
  });
  it('não passa da pontuação', () => {
    const [a, b] = pos('fim.');
    const r = ajustarSelecao(TEXTO, a, b)!;
    expect(TEXTO.slice(r.ini, r.fim)).toBe('fim.');
  });
});

describe('grifarTrecho', () => {
  it('cria, junta grifos da mesma cor que se cruzam e mantém os comentários', () => {
    const [a, b] = pos('duas características');
    let d = grifarTrecho(undefined, TEXTO, a, b, 'amarelo', 1, 'g1')!;
    expect(d.marcas).toHaveLength(1);
    expect(d.marcas[0].texto).toBe('duas características');
    d = comentarMarca(d, 'g1', '  importante  ', 2)!;
    expect(d.marcas[0].nota).toBe('importante');
    const [c, e] = pos('características que identificam');
    d = grifarTrecho(d, TEXTO, c, e, 'amarelo', 3, 'g2')!;
    expect(d.marcas).toHaveLength(1);
    expect(d.marcas[0]).toMatchObject({ id: 'g1', texto: 'duas características que identificam', cor: 'amarelo', nota: 'importante' });
  });
  it('outra cor por cima: o grifo antigo fica com a cor dele no que sobrou', () => {
    const [a, b] = pos('duas características');
    let d = comentarMarca(grifarTrecho(undefined, TEXTO, a, b, 'amarelo', 1, 'g1')!, 'g1', 'importante', 2)!;
    const [c, e] = pos('características que identificam');
    d = grifarTrecho(d, TEXTO, c, e, 'verde', 3, 'g2')!;
    expect(d.marcas.map((m) => [m.texto, m.cor, m.nota])).toEqual([
      ['duas', 'amarelo', 'importante'],
      ['características que identificam', 'verde', undefined],
    ]);
  });
  it('outra cor no meio de um grifo: ele vira dois pedaços com a cor original', () => {
    const [a, b] = pos('duas características que identificam');
    let d = grifarTrecho(undefined, TEXTO, a, b, 'azul', 1, 'g1')!;
    const [c, e] = pos('características');
    d = grifarTrecho(d, TEXTO, c, e, 'rosa', 2, 'g2')!;
    expect(d.marcas.map((m) => [m.texto, m.cor])).toEqual([
      ['duas', 'azul'],
      ['características', 'rosa'],
      ['que identificam', 'azul'],
    ]);
    expect(new Set(d.marcas.map((m) => m.id)).size).toBe(3);
  });
  it('fim de um parágrafo e começo do seguinte (texto encostado) ficam separados, cada um com sua cor', () => {
    // no texto corrido os parágrafos são grudados: "...fim.Começo..."
    const T = 'Primeiro parágrafo termina aqui.Segundo parágrafo começa assim.';
    const p1 = T.indexOf('termina aqui.');
    const p2 = T.indexOf('Segundo');
    let d = grifarTrecho(undefined, T, p1, p2, 'amarelo', 1, 'a')!;
    d = grifarTrecho(d, T, p2, T.indexOf(' começa'), 'azul', 2, 'b')!;
    expect(d.marcas.map((m) => [m.texto, m.cor])).toEqual([
      ['termina aqui.', 'amarelo'],
      ['Segundo parágrafo', 'azul'],
    ]);
    // mesma cor encostada também não vira um grifo só
    d = grifarTrecho(undefined, T, p1, p2, 'verde', 1, 'a')!;
    d = grifarTrecho(d, T, p2, T.indexOf(' começa'), 'verde', 2, 'b')!;
    expect(d.marcas).toHaveLength(2);
  });
  it('cobrir um grifo de outra cor inteiro: o comentário dele passa para o novo', () => {
    const [a, b] = pos('igreja');
    let d = comentarMarca(grifarTrecho(undefined, TEXTO, a, b, 'azul', 1, 'x')!, 'x', 'ver isto', 2)!;
    const [c, e] = pos('a igreja do tempo');
    d = grifarTrecho(d, TEXTO, c, e, 'verde', 3, 'y')!;
    expect(d.marcas).toHaveLength(1);
    expect(d.marcas[0]).toMatchObject({ texto: 'a igreja do tempo', cor: 'verde', nota: 'ver isto' });
  });
  it('grifos separados ficam em ordem', () => {
    const [a, b] = pos('igreja');
    const [c, e] = pos('Apocalipse');
    let d = grifarTrecho(undefined, TEXTO, a, b, 'azul', 1, 'x')!;
    d = grifarTrecho(d, TEXTO, c, e, 'rosa', 2, 'y')!;
    expect(d.marcas.map((m) => m.id)).toEqual(['y', 'x']);
  });
  it('mudar cor, apagar e anotação do dia', () => {
    const [a, b] = pos('igreja');
    let d = grifarTrecho(undefined, TEXTO, a, b, 'azul', 1, 'x')!;
    d = mudarCorMarca(d, 'x', 'rosa', 2)!;
    expect(d.marcas[0].cor).toBe('rosa');
    d = anotarDia(d, 'Orar\r\nhoje', 3)!;
    expect(d.nota).toBe('Orar\nhoje');
    d = removerMarca(d, 'x', 4)!;
    expect(d.marcas).toHaveLength(0);
    expect(anotarDia(d, '   ', 5)).toBeUndefined(); // nada sobrou: o dia some
  });
});

describe('localizarMarcas', () => {
  it('reencontra o trecho quando o texto da lição muda', () => {
    const [a, b] = pos('identificam a igreja');
    const d = grifarTrecho(undefined, TEXTO, a, b, 'amarelo', 1, 'g')!;
    const novo = 'Texto revisado. ' + TEXTO;
    const [m] = localizarMarcas(d.marcas, novo);
    expect(novo.slice(m.ini, m.fim)).toBe('identificam a igreja');
    expect(localizarMarcas(d.marcas, 'outro texto qualquer')).toHaveLength(0);
  });
});

describe('validação e backup', () => {
  it('descarta o que estiver estragado', () => {
    const v = anotacoesValidas({
      '2026-04/12/05': { marcas: [{ id: 'a', ini: 0, fim: 2, texto: 'Em', cor: 'verde', em: 1 }, { id: 'b', ini: 5, fim: 2, texto: 'x', cor: 'verde', em: 1 }], em: 1 },
      'ruim': { marcas: [], nota: 'x', em: 1 },
      '2026-04/12/06': { marcas: [{ id: 'c', ini: 0, fim: 2, texto: 'Em', cor: 'roxo', em: 1 }], em: 1 },
    });
    expect(Object.keys(v)).toEqual(['2026-04/12/05']);
    expect(v['2026-04/12/05'].marcas.map((m) => m.id)).toEqual(['a']);
  });
  it('anotações entram e saem do backup', () => {
    const [a, b] = pos('igreja');
    const d = comentarMarca(grifarTrecho(undefined, TEXTO, a, b, 'azul', 1, 'x')!, 'x', 'nota', 2)!;
    const anot = { '2026-04/12/05': d };
    const bk = montarBackup({}, [], {}, new Date(), { anotacoes: anot });
    const r = validarBackup(JSON.stringify(bk));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.backup.anotacoes).toEqual(anot);
    expect(contarAnotacoes(anot)).toEqual({ grifos: 1, notas: 1 });
    expect(montarBackup({}, [], {}, new Date()).anotacoes).toBeUndefined();
  });
});

describe('fraseEm', () => {
  const T = 'Deus fala. Ele chama! Leia Apocalipse 12. 4. Leia Joel 2. Veja Ap. 12 e ore. O que é o “testemunho”? Fim';
  const frase = (p: number) => {
    const r = fraseEm(T, p)!;
    return T.slice(r.ini, r.fim);
  };
  it('acha a frase tocada', () => {
    expect(frase(2)).toBe('Deus fala.');
    expect(frase(T.indexOf('chama'))).toBe('Ele chama!');
    expect(frase(T.indexOf('Apocalipse'))).toBe('Leia Apocalipse 12.');
    expect(frase(T.indexOf('Ap. 12 e'))).toBe('Veja Ap. 12 e ore.');
    expect(frase(T.indexOf('Joel'))).toBe('4. Leia Joel 2.');
    expect(frase(T.indexOf('testemunho'))).toBe('O que é o “testemunho”?');
    expect(frase(T.length - 1)).toBe('Fim');
  });
  it('respeita o bloco', () => {
    const r = fraseEm(T, 3, 0, 4)!;
    expect(T.slice(r.ini, r.fim)).toBe('Deus');
    expect(fraseEm(T, 10, 0, 4)).toBeNull();
  });
});
