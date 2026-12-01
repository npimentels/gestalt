import { describe, expect, it } from 'vitest';
import { chaveValida, mesclar, normalizarTexto, parseConteudo } from '../scripts/parser.mjs';

const bloco = (chave: string, extra = '') => `=== ${chave} ===
categoria: Esperança
titulo: Perdoar e "esquecer"
versiculo: Deus me fez esquecer.
referencia: Gênesis 41:51
texto:
Primeiro parágrafo com "aspas".
continua na linha de baixo.

Segundo parágrafo.
${extra}`;

describe('parser do importador', () => {
  it('lê um bloco completo', () => {
    const { dados, avisos } = parseConteudo(bloco('09-10'));
    expect(avisos).toEqual([]);
    expect(dados.adulto['09-10']).toEqual({
      categoria: 'Esperança',
      titulo: 'Perdoar e "esquecer"',
      versiculo: 'Deus me fez esquecer.',
      referencia: 'Gênesis 41:51',
      texto: 'Primeiro parágrafo com "aspas". continua na linha de baixo.\n\nSegundo parágrafo.',
    });
  });

  it('gera JSON válido com aspas escapadas', () => {
    const { dados } = parseConteudo(bloco('09-10'));
    const json = JSON.stringify(dados.adulto);
    expect(json).toContain('\\"aspas\\"');
    expect(JSON.parse(json)['09-10'].titulo).toBe('Perdoar e "esquecer"');
  });

  it('separa por seção de público e usa o padrão do arquivo', () => {
    const txt = `${bloco('09-10')}\n### JOVEM\n${bloco('09-11')}\n### Mulher\n${bloco('09-12')}`;
    const { dados } = parseConteudo(txt, 'adulto');
    expect(Object.keys(dados.adulto)).toEqual(['09-10']);
    expect(Object.keys(dados.jovem)).toEqual(['09-11']);
    expect(Object.keys(dados.mulher)).toEqual(['09-12']);
    expect(Object.keys(parseConteudo(bloco('01-01'), 'jovem').dados.jovem)).toEqual(['01-01']);
  });

  it('ignora blocos com COLE AQUI, com aviso', () => {
    const txt = `=== 09-11 ===
categoria: COLE AQUI
titulo: COLE AQUI
versiculo: COLE AQUI
referencia: COLE AQUI
texto:
COLE AQUI`;
    const { dados, avisos } = parseConteudo(txt);
    expect(dados.adulto).toEqual({});
    expect(avisos[0]).toMatch(/COLE AQUI/);
  });

  it('avisa sobre bloco incompleto sem travar', () => {
    const txt = `=== 09-10 ===\ncategoria: A\ntitulo: B\ntexto:\nC\n\n${bloco('09-11')}`;
    const { dados, avisos } = parseConteudo(txt);
    expect(Object.keys(dados.adulto)).toEqual(['09-11']);
    expect(avisos[0]).toMatch(/falta versiculo, referencia/);
  });

  it('avisa sobre data inválida e aceita 02-29', () => {
    const { dados, avisos } = parseConteudo(`${bloco('02-30')}\n${bloco('13-01')}\n${bloco('9-1')}\n${bloco('02-29')}`);
    expect(Object.keys(dados.adulto)).toEqual(['02-29']);
    expect(avisos.filter((a: string) => /data inválida/.test(a))).toHaveLength(3);
  });

  it('aceita CRLF, BOM e acentos nos nomes dos campos', () => {
    const txt = '﻿=== 01-02 ===\r\ncategoria: A\r\ntítulo: B\r\nversículo: C\r\nreferência: D\r\ntexto: E\r\n';
    const { dados, avisos } = parseConteudo(txt);
    expect(avisos).toEqual([]);
    expect(dados.adulto['01-02']).toEqual({ categoria: 'A', titulo: 'B', versiculo: 'C', referencia: 'D', texto: 'E' });
  });

  it('avisa sobre data repetida e mantém a última', () => {
    const { dados, avisos } = parseConteudo(`${bloco('09-10')}\n=== 09-10 ===\ncategoria: X\ntitulo: Y\nversiculo: Z\nreferencia: W\ntexto:\nT`);
    expect((dados.adulto['09-10'] as { titulo: string }).titulo).toBe('Y');
    expect(avisos[0]).toMatch(/repetida/);
  });

  it('normaliza linhas em branco extras', () => {
    expect(normalizarTexto(['', 'a', '', '', '', 'b', '  ', ''])).toBe('a\n\nb');
  });

  it('chaves válidas', () => {
    expect(chaveValida('12-31')).toBe(true);
    expect(chaveValida('02-29')).toBe(true);
    expect(chaveValida('11-31')).toBe(false);
    expect(chaveValida('00-10')).toBe(false);
  });

  it('mescla preservando o existente e sobrescrevendo a mesma chave', () => {
    const a = { '01-01': { titulo: 'velho' }, '01-02': { titulo: 'mantido' } };
    const b = { '01-01': { titulo: 'novo' }, '01-03': { titulo: 'adicionado' } };
    expect(mesclar(a, b)).toEqual({
      '01-01': { titulo: 'novo' },
      '01-02': { titulo: 'mantido' },
      '01-03': { titulo: 'adicionado' },
    });
    expect(Object.keys(mesclar(b, a))).toEqual(['01-01', '01-02', '01-03']);
  });
});
