import { describe, expect, it } from 'vitest';
import type { LeituraFoto, Trecho } from '../src/core/esquema';
import {
  aplicarLeitura,
  diaSeguinte,
  emendar,
  limparTexto,
  limparVersiculo,
  mmddDe,
  pendencias,
  type Montagem,
} from '../src/core/montagem';

const trecho = (t: Partial<Trecho>): Trecho => ({
  continua_da_foto_anterior: false,
  comeca_no_meio_de_paragrafo: false,
  dia: null,
  mes: null,
  titulo: '',
  versiculo: '',
  referencia: '',
  texto: '',
  categoria_sugerida: '',
  ...t,
});
const leitura = (trechos: Trecho[], duvidas: string[] = []): LeituraFoto => ({ pagina_de_devocional: true, trechos, duvidas });

function sequencia() {
  let n = 0;
  return () => `r${++n}`;
}
const vazio: Montagem = { rascunhos: [], lote: { aberto: null, ultimaData: null } };

describe('textos', () => {
  it('normaliza quebras e espaços, mantendo parágrafos', () => {
    expect(limparTexto('Linha um\ncontinua  aqui.\r\n\r\n\n Outro   parágrafo. ')).toBe('Linha um continua aqui.\n\nOutro parágrafo.');
  });

  it('tira aspas de fora do versículo', () => {
    expect(limparVersiculo('“Tudo posso naquele que me fortalece.”')).toBe('Tudo posso naquele que me fortalece.');
    expect(limparVersiculo('"Vinde a mim"')).toBe('Vinde a mim');
    expect(limparVersiculo('Sem aspas.')).toBe('Sem aspas.');
  });

  it('emenda páginas: parágrafo novo, mesma frase ou palavra cortada', () => {
    expect(emendar('Fim do parágrafo.', 'Novo parágrafo.', false)).toBe('Fim do parágrafo.\n\nNovo parágrafo.');
    expect(emendar('No meio da', 'frase.', true)).toBe('No meio da frase.');
    expect(emendar('A conver-', 'são de Saulo.', true)).toBe('A conversão de Saulo.');
    expect(emendar('disse-', 'Lhe', true)).toBe('disse- Lhe');
    expect(emendar('', 'só isto', true)).toBe('só isto');
  });

  it('datas', () => {
    expect(mmddDe(1, 12)).toBe('12-01');
    expect(mmddDe(31, 2)).toBeNull();
    expect(mmddDe(null, 12)).toBeNull();
    expect(mmddDe(1.5, 12)).toBeNull();
    expect(diaSeguinte('12-31')).toBe('01-01');
    expect(diaSeguinte('02-28')).toBe('02-29');
  });
});

describe('montagem dos devocionais', () => {
  it('um devocional que passa de uma foto para a outra vira um só', () => {
    const id = sequencia();
    let m = aplicarLeitura(
      vazio,
      leitura([
        trecho({ dia: 1, mes: 12, titulo: 'Obediente à visão', versiculo: '“Saulo, Saulo”', referencia: 'Atos 9:4', texto: 'Primeiro.\n\nSegundo, que conti-', categoria_sugerida: 'Fé' }),
      ]),
      { id: 'f1', publico: 'adulto' },
      id,
      1,
    );
    m = aplicarLeitura(
      m,
      leitura([trecho({ continua_da_foto_anterior: true, comeca_no_meio_de_paragrafo: true, texto: 'nua aqui.\n\nTerceiro.' })]),
      { id: 'f2', publico: 'adulto' },
      id,
      2,
    );
    expect(m.rascunhos).toHaveLength(1);
    const r = m.rascunhos[0];
    expect(r).toMatchObject({
      id: 'r1',
      mmdd: '12-01',
      titulo: 'Obediente à visão',
      versiculo: 'Saulo, Saulo',
      categoria: 'Fé',
      fotos: ['f1', 'f2'],
      texto: 'Primeiro.\n\nSegundo, que continua aqui.\n\nTerceiro.',
      revisado: false,
    });
    expect(pendencias(r)).toEqual([]);
  });

  it('uma foto com o fim de um devocional e o começo do próximo', () => {
    const id = sequencia();
    let m = aplicarLeitura(vazio, leitura([trecho({ dia: 1, mes: 12, titulo: 'A', texto: 'Começo do A.' })]), { id: 'f1', publico: 'adulto' }, id);
    m = aplicarLeitura(
      m,
      leitura([
        trecho({ continua_da_foto_anterior: true, texto: 'Fim do A.' }),
        trecho({ dia: 2, mes: 12, titulo: 'B', texto: 'Começo do B.' }),
      ]),
      { id: 'f2', publico: 'adulto' },
      id,
    );
    m = aplicarLeitura(m, leitura([trecho({ continua_da_foto_anterior: true, texto: 'Fim do B.' })]), { id: 'f3', publico: 'adulto' }, id);
    expect(m.rascunhos.map((r) => [r.mmdd, r.titulo, r.texto, r.fotos.join()])).toEqual([
      ['12-01', 'A', 'Começo do A.\n\nFim do A.', 'f1,f2'],
      ['12-02', 'B', 'Começo do B.\n\nFim do B.', 'f2,f3'],
    ]);
  });

  it('sem data na foto, deduz o dia seguinte e avisa', () => {
    const id = sequencia();
    let m = aplicarLeitura(vazio, leitura([trecho({ dia: 31, mes: 12, titulo: 'A', texto: 'a' })]), { id: 'f1', publico: 'jovem' }, id);
    m = aplicarLeitura(m, leitura([trecho({ titulo: 'B', texto: 'b' })]), { id: 'f2', publico: 'jovem' }, id);
    expect(m.rascunhos[1].mmdd).toBe('01-01');
    expect(m.rascunhos[1].publico).toBe('jovem');
    expect(m.rascunhos[1].duvidas[0]).toMatch(/deduzi 01\/01/);
  });

  it('continuação sem o começo no lote vira rascunho próprio, com aviso e pendências', () => {
    const m = aplicarLeitura(vazio, leitura([trecho({ continua_da_foto_anterior: true, texto: 'meio do texto' })]), { id: 'f1', publico: 'adulto' }, sequencia());
    expect(m.rascunhos).toHaveLength(1);
    expect(m.rascunhos[0].duvidas[0]).toMatch(/Começa no meio/);
    expect(pendencias(m.rascunhos[0])).toEqual(['dia', 'título', 'categoria', 'versículo', 'referência']);
  });

  it('dúvidas da leitura vão para os devocionais daquela foto', () => {
    const id = sequencia();
    let m = aplicarLeitura(vazio, leitura([trecho({ dia: 1, mes: 12, titulo: 'A', texto: 'a' })]), { id: 'f1', publico: 'adulto' }, id);
    m = aplicarLeitura(
      m,
      leitura([trecho({ continua_da_foto_anterior: true, texto: 'b' })], ["parágrafo 1: 'graça' — borrado"]),
      { id: 'f2', publico: 'adulto' },
      id,
    );
    expect(m.rascunhos[0].duvidas).toEqual(["Foto 2, parágrafo 1: 'graça' — borrado"]);
  });

  it('foto que não é de devocional não emenda nada e não altera o que recebeu', () => {
    const id = sequencia();
    const m1 = aplicarLeitura(vazio, leitura([trecho({ dia: 1, mes: 12, titulo: 'A', texto: 'a' })]), { id: 'f1', publico: 'adulto' }, id);
    const m2 = aplicarLeitura(m1, { pagina_de_devocional: false, trechos: [], duvidas: ['foto de um gato'] }, { id: 'f2', publico: 'adulto' }, id);
    expect(m2.lote.aberto).toBeNull();
    const m3 = aplicarLeitura(m2, leitura([trecho({ continua_da_foto_anterior: true, texto: 'b' })]), { id: 'f3', publico: 'adulto' }, id);
    expect(m3.rascunhos).toHaveLength(2);
    expect(m1.rascunhos[0].texto).toBe('a');
  });
});
