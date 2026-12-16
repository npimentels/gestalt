import { describe, expect, it } from 'vitest';
import { montarBackup, validarBackup } from '../src/core/backup';
import { citar, paragrafos, sanitizeLivro } from '../src/core/formato';
import {
  contar,
  conteudoValido,
  mesclarConteudo,
  montarPacote,
  nomeArquivoPacote,
  validarPacote,
} from '../src/core/pacote';

const dev = (titulo: string) => ({
  categoria: 'Fé',
  titulo,
  versiculo: 'O SENHOR é meu pastor, nada me faltará.',
  referencia: 'Salmos 23:1',
  texto: 'Primeiro parágrafo.\n\nSegundo parágrafo.',
});

describe('formato do devocional', () => {
  it('limpa espaços e descarta entradas incompletas ou com dia inválido', () => {
    const livro = sanitizeLivro({
      '12-01': { ...dev('  Título  '), texto: '  Texto. \n' },
      '12-02': { ...dev('Sem texto'), texto: '   ' },
      '02-30': dev('Dia que não existe'),
      '13-01': dev('Mês que não existe'),
    });
    expect(Object.keys(livro)).toEqual(['12-01']);
    expect(livro['12-01'].titulo).toBe('Título');
    expect(livro['12-01'].texto).toBe('Texto.');
  });

  it('mantém as regras de parágrafos e aspas', () => {
    expect(paragrafos('a\n\nb\n  \nc')).toEqual(['a', 'b', 'c']);
    expect(citar('Ele disse: "Vem"')).toBe('“Ele disse: ‘Vem’”');
  });
});

describe('pacote de devocionais', () => {
  const conteudo = { adulto: { '12-02': dev('B'), '12-01': dev('A') }, jovem: { '01-05': dev('C') } };

  it('monta, ordena por dia e valida de volta', () => {
    const p = montarPacote(conteudo, new Date('2026-12-14T10:00:00Z'));
    expect(p).toMatchObject({ tipo: 'devocionais', versao: 1, gerado_em: '2026-12-14T10:00:00.000Z' });
    expect(Object.keys(p.conteudo.adulto!)).toEqual(['12-01', '12-02']);
    const r = validarPacote(JSON.stringify(p));
    expect(r.ok && r.total).toBe(3);
    expect(r.ok && r.porPublico).toEqual({ adulto: 2, jovem: 1 });
    expect(r.ok && r.ignorados).toBe(0);
    expect(nomeArquivoPacote('2026-12-14')).toBe('devocionais-2026-12-14.json');
  });

  it('ignora entradas incompletas e públicos desconhecidos, contando quantas ficaram de fora', () => {
    const r = validarPacote(
      JSON.stringify({
        tipo: 'devocionais',
        versao: 1,
        conteudo: { adulto: { '12-01': dev('A'), '12-03': { titulo: 'só título' } }, infantil: { '12-01': dev('X') } },
      }),
    );
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.total).toBe(1);
      expect(r.ignorados).toBe(2);
    }
  });

  it('recusa arquivos que não são pacotes', () => {
    expect(validarPacote('não é json')).toEqual({ ok: false, erro: 'O arquivo não é um JSON válido.' });
    const backup = JSON.stringify(montarBackup({}, []));
    expect(validarPacote(backup).ok).toBe(false);
    expect(validarPacote(JSON.stringify({ tipo: 'devocionais', versao: 99, conteudo: {} })).ok).toBe(false);
    expect(validarPacote(JSON.stringify({ tipo: 'devocionais', versao: 1, conteudo: { adulto: {} } })).ok).toBe(false);
  });

  it('mescla dando prioridade ao novo e conta por público', () => {
    const m = mesclarConteudo({ adulto: { '12-01': dev('Velho'), '12-05': dev('E') } }, { adulto: { '12-01': dev('Novo') } });
    expect(m.adulto!['12-01'].titulo).toBe('Novo');
    expect(contar(m)).toEqual({ total: 2, porPublico: { adulto: 2 } });
    expect(conteudoValido(null)).toEqual({});
  });

  it('entra no backup e volta na restauração', () => {
    const b = montarBackup({}, [], {}, new Date(), { devocionais: conteudo });
    const r = validarBackup(JSON.stringify(b));
    expect(r.ok && contar(r.backup.devocionais!).total).toBe(3);
    // sem importados, o backup não ganha o campo
    expect('devocionais' in montarBackup({}, [])).toBe(false);
  });
});
