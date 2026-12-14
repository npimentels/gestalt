import { describe, expect, it } from 'vitest';
import { diasRepetidos, momentoDaFoto, montarExportacao, ordenarFotos } from '../src/core/editor';
import type { Rascunho } from '../src/core/tipos';

const r = (o: Partial<Rascunho>): Rascunho => ({
  id: Math.random().toString(36),
  publico: 'adulto',
  mmdd: '12-01',
  categoria: 'Fé',
  titulo: 'T',
  versiculo: 'V',
  referencia: 'R 1:1',
  texto: 'Texto',
  fotos: [],
  duvidas: [],
  revisado: true,
  criado_em: 1,
  ...o,
});

describe('ordem das fotos', () => {
  it('usa a data do nome da câmera antes da data do arquivo', () => {
    const fotos = [
      { name: 'IMG_20261201_080200.jpg', lastModified: 1 },
      { name: 'PXL_20261201_080000123.jpg', lastModified: 3 },
      { name: 'IMG_20261201_080100.jpg', lastModified: 2 },
    ];
    expect(ordenarFotos(fotos).map((f) => f.name)).toEqual([
      'PXL_20261201_080000123.jpg',
      'IMG_20261201_080100.jpg',
      'IMG_20261201_080200.jpg',
    ]);
  });
  it('sem data no nome: data do arquivo, depois nome com números em ordem natural', () => {
    const fotos = [
      { name: 'pag10.jpg', lastModified: 5 },
      { name: 'pag9.jpg', lastModified: 5 },
      { name: 'pag1.jpg', lastModified: 9 },
    ];
    expect(ordenarFotos(fotos).map((f) => f.name)).toEqual(['pag9.jpg', 'pag10.jpg', 'pag1.jpg']);
    expect(momentoDaFoto({ name: 'x.jpg', lastModified: 42 })).toBe(42);
  });
});

describe('exportação', () => {
  it('leva só os completos, com texto aparado, e o mais recente vence no mesmo dia', () => {
    const rs = [
      r({ mmdd: '12-01', titulo: ' Antigo ', criado_em: 1 }),
      r({ mmdd: '12-01', titulo: 'Novo', criado_em: 2 }),
      r({ mmdd: '12-02', publico: 'jovem' }),
      r({ mmdd: '', titulo: 'Sem dia' }),
      r({ mmdd: '02-30' }),
    ];
    const { pacote, prontos, incompletos } = montarExportacao(rs);
    expect(prontos).toHaveLength(3);
    expect(incompletos).toBe(2);
    expect(pacote.conteudo.adulto?.['12-01'].titulo).toBe('Novo');
    expect(Object.keys(pacote.conteudo.jovem ?? {})).toEqual(['12-02']);
    expect(diasRepetidos(rs)).toEqual(new Set(['adulto/12-01']));
  });
});
