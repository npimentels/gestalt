import { describe, expect, it } from 'vitest';
import {
  agruparGrifos,
  carregarTextoLivro,
  aplicarGrifo,
  capitulosComGrifo,
  chaveVerso,
  faixas,
  formatarRef,
  grifoValido,
  lerChave,
  paragrafosDoCapitulo,
  LIVROS,
  posValida,
  removerGrifos,
  textoParaCopiar,
  vizinho,
} from '../src/core/biblia';
import { parseUSFX } from '../scripts/biblia-parser.mjs';

describe('índice da Bíblia', () => {
  it('tem os 66 livros na ordem, com 1189 capítulos', () => {
    expect(LIVROS).toHaveLength(66);
    expect(LIVROS[0]).toMatchObject({ id: 'GEN', nome: 'Gênesis', t: 'AT', caps: 50 });
    expect(LIVROS[39]).toMatchObject({ id: 'MAT', nome: 'Mateus', t: 'NT' });
    expect(LIVROS.at(-1)).toMatchObject({ id: 'REV', nome: 'Apocalipse', caps: 22 });
    expect(LIVROS.reduce((s, l) => s + l.caps, 0)).toBe(1189);
    expect(LIVROS.filter((l) => l.t === 'AT')).toHaveLength(39);
  });
});

describe('referências', () => {
  it('chaves de versículo', () => {
    expect(chaveVerso('JHN', 3, 16)).toBe('JHN.3.16');
    expect(lerChave('1CO.13.4')).toEqual({ livro: '1CO', cap: 13, v: 4 });
    expect(lerChave('XXX.1.1')).toBeNull();
    expect(lerChave('JHN.3')).toBeNull();
  });

  it('faixas e referência formatada', () => {
    expect(faixas([18, 16, 17, 20])).toBe('16-18, 20');
    expect(faixas([5])).toBe('5');
    expect(formatarRef('JHN', 3, [16, 17])).toBe('João 3:16-17');
    expect(formatarRef('PSA', 23)).toBe('Salmos 23');
  });

  it('capítulo vizinho atravessa livros', () => {
    expect(vizinho('JHN', 3, 1)).toEqual({ livro: 'JHN', cap: 4 });
    expect(vizinho('MAL', 4, 1)).toEqual({ livro: 'MAT', cap: 1 });
    expect(vizinho('MAT', 1, -1)).toEqual({ livro: 'MAL', cap: 4 });
    expect(vizinho('GEN', 1, -1)).toBeNull();
    expect(vizinho('REV', 22, 1)).toBeNull();
  });

  it('posição salva válida', () => {
    expect(posValida({ livro: 'JHN', cap: 21 })).toBe(true);
    expect(posValida({ livro: 'JHN', cap: 22 })).toBe(false);
    expect(posValida({ livro: 'ABC', cap: 1 })).toBe(false);
    expect(posValida(null)).toBe(false);
  });

  it('aceita versículo e dia da última leitura (opcionais)', () => {
    expect(posValida({ livro: 'JHN', cap: 4, verso: 12, em: '2026-12-06' })).toBe(true);
    expect(posValida({ livro: 'JHN', cap: 4, verso: 0 })).toBe(false);
    expect(posValida({ livro: 'JHN', cap: 4, verso: 1.5 })).toBe(false);
    expect(posValida({ livro: 'JHN', cap: 4, em: '2026-13-01' })).toBe(false);
    expect(posValida({ livro: 'JHN', cap: 4, em: 20261206 })).toBe(false);
  });
});

describe('grifos', () => {
  it('aplica, troca a cor e remove sem mexer no original', () => {
    const g0 = {};
    const g1 = aplicarGrifo(g0, ['JHN.3.16', 'JHN.3.17'], 'amarelo', 10);
    expect(g0).toEqual({});
    expect(g1['JHN.3.16']).toEqual({ cor: 'amarelo', em: 10 });
    const g2 = aplicarGrifo(g1, ['JHN.3.16'], 'azul', 20);
    expect(g2['JHN.3.16'].cor).toBe('azul');
    const g3 = removerGrifos(g2, ['JHN.3.17']);
    expect(Object.keys(g3)).toEqual(['JHN.3.16']);
  });

  it('valida grifos salvos', () => {
    expect(grifoValido('JHN.3.16', { cor: 'verde', em: 1 })).toBe(true);
    expect(grifoValido('JHN.3.16', { cor: 'roxo', em: 1 })).toBe(false);
    expect(grifoValido('ZZZ.3.16', { cor: 'verde', em: 1 })).toBe(false);
    expect(grifoValido('JHN.3.16', { cor: 'verde' })).toBe(false);
  });

  it('capítulos com grifo', () => {
    const g = aplicarGrifo({}, ['PSA.23.1', 'PSA.91.1', 'JHN.1.1'], 'rosa', 1);
    expect([...capitulosComGrifo(g, 'PSA')].sort((a, b) => a - b)).toEqual([23, 91]);
  });

  it('agrupa versos seguidos da mesma cor; mais recentes primeiro', () => {
    let g = aplicarGrifo({}, ['JHN.3.16', 'JHN.3.17', 'JHN.3.18'], 'amarelo', 1);
    g = aplicarGrifo(g, ['JHN.3.20'], 'amarelo', 2); // não é seguido
    g = aplicarGrifo(g, ['PSA.23.1'], 'verde', 5);
    g = aplicarGrifo(g, ['JHN.3.17'], 'azul', 3); // quebra a sequência
    const grupos = agruparGrifos(g);
    expect(grupos.map((x) => formatarRef(x.livro, x.cap, x.versos) + ' ' + x.cor)).toEqual([
      'Salmos 23:1 verde',
      'João 3:17 azul',
      'João 3:20 amarelo',
      // 3:16 e 3:18 foram grifados juntos: empate mantém a ordem de leitura
      'João 3:16 amarelo',
      'João 3:18 amarelo',
    ]);
  });

  it('texto para copiar', () => {
    const texto = { caps: [['A', 'B', 'C']], titulos: {} };
    expect(textoParaCopiar('GEN', 1, [2], texto)).toBe('“B”\nGênesis 1:2 (Bíblia Livre)');
    expect(textoParaCopiar('GEN', 1, [3, 1], texto)).toBe('“1 A 3 C”\nGênesis 1:1, 3 (Bíblia Livre)');
  });
});

describe('conversor USFX', () => {
  const xml = `<usfx><book id="PSA"><h>Salmos
</h><toc level="3">Sl
</toc><c id="1" /><p><v id="1" bcv="PSA.1.1" />Bem-aventurado<f caller="+"><ft>nota</ft></f> o <add>homem</add>.
<ve /><v id="2" bcv="PSA.1.2" />Antes tem &quot;prazer&quot;.<ve /></p>
<c id="2" /><d style="d">Salmo de Davi:</d><p><v id="1" bcv="PSA.2.1" />Por que?<ve /><v id="3" bcv="PSA.2.3" />Pulou.<ve /></p></book>
<book id="JHN"><h>João</h><toc level="3">Jo</toc><c id="1" /><p><v id="1" />No princípio.<ve /></p></book></usfx>`;
  const r = parseUSFX(xml);

  it('extrai livros, capítulos, versos e títulos', () => {
    expect(r.livros).toEqual([
      { id: 'PSA', nome: 'Salmos', abrev: 'Sl', t: 'AT', caps: 2 },
      { id: 'JHN', nome: 'João', abrev: 'Jo', t: 'NT', caps: 1 },
    ]);
    expect(r.textos.PSA.caps[0]).toEqual(['Bem-aventurado o homem.', 'Antes tem "prazer".']);
    expect(r.textos.PSA.titulos).toEqual({ '2': 'Salmo de Davi:' });
  });

  it('remove notas de rodapé e avisa sobre numeração com lacuna', () => {
    expect(JSON.stringify(r.textos)).not.toContain('nota');
    expect(r.textos.PSA.caps[1]).toEqual(['Por que?', '', 'Pulou.']);
    expect(r.avisos[0]).toMatch(/PSA 2:3/);
  });
});

describe('parágrafos da leitura corrida', () => {
  const v = (n: number, fim = '.') => 'x'.repeat(n - 1) + fim;

  it('quebra em fim de frase depois do tamanho-alvo', () => {
    expect(paragrafosDoCapitulo([v(300), v(300, ','), v(300), v(300), v(300)], 480)).toEqual([[1, 2, 3], [4, 5]]);
  });

  it('força a quebra quando passa do máximo, mesmo sem ponto final', () => {
    expect(paragrafosDoCapitulo([v(500, ','), v(500, ','), v(300)], 480, 900)).toEqual([[1, 2], [3]]);
  });

  it('resto curto no fim se junta ao parágrafo anterior; vazios ficam de fora', () => {
    expect(paragrafosDoCapitulo([v(500), v(60), '', v(50)], 480)).toEqual([[1, 2, 4]]);
    expect(paragrafosDoCapitulo([v(40)])).toEqual([[1]]);
    expect(paragrafosDoCapitulo([])).toEqual([]);
  });

  it('cobre todos os versículos, em ordem', async () => {
    const t = await carregarTextoLivro('PSA');
    const caps = t!.caps;
    for (const c of [23, 119]) {
      const pars = paragrafosDoCapitulo(caps[c - 1]);
      expect(pars.flat()).toEqual(caps[c - 1].map((_, i) => i + 1).filter((n) => caps[c - 1][n - 1]));
    }
    expect(paragrafosDoCapitulo(caps[118]).length).toBeGreaterThan(10);
  });
});
