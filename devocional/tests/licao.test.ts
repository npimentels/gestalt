import { describe, expect, it } from 'vitest';
import {
  chaveEstudo,
  dataDaApi,
  diasEstudadosNoPrazo,
  edicaoDoId,
  estudosValidos,
  lerLeituraDia,
  lerLicaoCompleta,
  lerListaTrimestres,
  lerTrimestreCompleto,
  licaoDeHoje,
  marcarEstudo,
  progressoLicao,
  trechosDaChave,
  trimestreDeHoje,
  type Conferir,
} from '../src/core/licao';
import { CacheMemoria, FonteLicao, SemInternet, API_LICAO } from '../src/core/licao-fonte';
import { calcularSequencia, diaCompleto, maiorSequencia, statusAtividade, type Leituras } from '../src/core/reading';
import { montarBackup, validarBackup } from '../src/core/backup';

const q = (id: string, ini: string, fim: string, extra: Record<string, unknown> = {}) => ({
  id,
  title: `Trimestre ${id}`,
  human_date: 'Out · Nov · Dez',
  start_date: ini,
  end_date: fim,
  cover: `https://x/${id}.png`,
  color_primary: '#B26A29',
  ...extra,
});

const LISTA = [
  q('2026-04', '26/09/2026', '25/12/2026'),
  q('2026-04-pt', '26/09/2026', '25/12/2026'),
  q('2026-04-cq', '26/09/2026', '25/12/2026'),
  q('2026-03', '27/06/2026', '25/09/2026'),
  q('2026-03-cq', '27/06/2026', '25/09/2026'),
  { id: '../x', title: 'mau', start_date: '01/01/2026', end_date: '02/01/2026' },
];

describe('formato da API', () => {
  it('converte datas e reconhece a edição pelo id', () => {
    expect(dataDaApi('26/09/2026')).toBe('2026-09-26');
    expect(dataDaApi('31/02/2026')).toBeNull();
    expect(dataDaApi(12)).toBeNull();
    expect(edicaoDoId('2026-04')).toBe('adultos');
    expect(edicaoDoId('2026-04-cq')).toBe('jovens');
    expect(edicaoDoId('2026-04-pt')).toBeNull();
  });

  it('lista só Adultos e Jovens, do mais novo para o mais antigo, e ignora ids inseguros', () => {
    const l = lerListaTrimestres(LISTA);
    expect(l.map((t) => t.id)).toEqual(['2026-04', '2026-04-cq', '2026-03', '2026-03-cq']);
    expect(l[0]).toMatchObject({ inicio: '2026-09-26', fim: '2026-12-25', capa: 'https://x/2026-04.png', cor: '#B26A29' });
  });

  it('escolhe o trimestre de hoje e, entre trimestres, o mais recente', () => {
    const l = lerListaTrimestres(LISTA);
    expect(trimestreDeHoje(l, 'adultos', '2026-12-16')?.id).toBe('2026-04');
    expect(trimestreDeHoje(l, 'jovens', '2026-08-01')?.id).toBe('2026-03-cq');
    // 26/12: o próximo ainda não saiu → continua no último
    expect(trimestreDeHoje(l, 'adultos', '2026-12-27')?.id).toBe('2026-04');
  });

  it('lê trimestre, lição e dia', () => {
    const tc = lerTrimestreCompleto({
      quarterly: LISTA[0],
      lessons: [
        { id: '12', title: 'Revelações', start_date: '12/12/2026', end_date: '18/12/2026', cover: 'https://x/12.png' },
        { id: '13', title: 'Bênçãos', start_date: '19/12/2026', end_date: '25/12/2026' },
        { id: 'x/y', title: 'mau', start_date: '19/12/2026', end_date: '25/12/2026' },
      ],
    })!;
    expect(tc.licoes.map((l) => l.id)).toEqual(['12', '13']);
    expect(licaoDeHoje(tc.licoes, '2026-12-16')?.id).toBe('12');
    expect(licaoDeHoje(tc.licoes, '2026-12-26')).toBeNull();

    const lc = lerLicaoCompleta({
      lesson: { id: '12', title: 'Revelações', start_date: '12/12/2026', end_date: '18/12/2026' },
      days: [
        { id: '01', title: 'Sábado', date: '12/12/2026' },
        { id: '05', title: 'Quarta', date: '16/12/2026' },
        { id: 'teacher-comments', title: 'Auxiliar', date: '18/12/2026' },
      ],
    })!;
    expect(lc.dias.map((d) => [d.id, d.data])).toEqual([
      ['01', '2026-12-12'],
      ['05', '2026-12-16'],
      ['teacher-comments', null],
    ]);

    const dia = lerLeituraDia({
      id: '05',
      title: 'O remanescente',
      date: '16/12/2026',
      content: '<p>Texto</p>',
      bible: [
        { name: 'ARC', verses: { 'Rev1910,Rev229': '<h2>Apocalipse 19:10</h2> x <h2>Apocalipse 22:9</h2> y' } },
        { name: 'NVI', verses: { 'Rev1910,Rev229': '<h2>outro</h2>' } },
      ],
    })!;
    expect(dia.refs).toEqual({ 'Rev1910,Rev229': ['Apocalipse 19:10', 'Apocalipse 22:9'] });
    expect(lerLeituraDia({ id: '05', content: 5 })).toBeNull();
  });
});

describe('referências bíblicas', () => {
  // Bíblia de mentira: até 30 capítulos com 40 versículos
  const ok: Conferir = (_l, c, v) => c >= 1 && c <= 30 && (v === undefined || (v >= 1 && v <= 40));

  it('usa os títulos da API para separar capítulo e versículo', () => {
    expect(trechosDaChave('Acts21-Acts221', ['Atos 2:1-21'], ok)).toEqual([{ livro: 'ACT', cap: 2, v1: 1, cap2: 2, v2: 21 }]);
    expect(trechosDaChave('Rev1910,Rev229', ['Apocalipse 19:10', 'Apocalipse 22:9'], ok)).toEqual([
      { livro: 'REV', cap: 19, v1: 10 },
      { livro: 'REV', cap: 22, v1: 9 },
    ]);
    expect(trechosDaChave('Joel2', ['Joel 2'], ok)).toEqual([{ livro: 'JOL', cap: 2 }]);
    expect(trechosDaChave('1John11-1John12', ['1 João 1:1-2'], ok)).toEqual([{ livro: '1JN', cap: 1, v1: 1, cap2: 1, v2: 2 }]);
    expect(trechosDaChave('Gen11-Gen23', ['Gênesis 1:1-2:3'], ok)).toEqual([{ livro: 'GEN', cap: 1, v1: 1, cap2: 2, v2: 3 }]);
  });

  it('sem títulos, adivinha conferindo com a Bíblia', () => {
    expect(trechosDaChave('Mark1533', undefined, ok)).toEqual([{ livro: 'MRK', cap: 15, v1: 33 }]);
    expect(trechosDaChave('Rev12', undefined, ok)).toEqual([{ livro: 'REV', cap: 12 }]);
    expect(trechosDaChave('Xyz12', undefined, ok)).toEqual([]);
    expect(trechosDaChave('Rev999', undefined, ok)).toEqual([]);
  });
});

describe('estudos da lição', () => {
  it('marca só dias que já chegaram e a primeira marcação vale', () => {
    const k = chaveEstudo('2026-04', '12', '05');
    let e = marcarEstudo({}, k, '2026-12-17', '2026-12-16');
    expect(e).toEqual({});
    e = marcarEstudo({}, k, '2026-12-16', '2026-12-16');
    expect(e[k]).toEqual({ data: '2026-12-16', em: '2026-12-16' });
    expect(marcarEstudo(e, k, '2026-12-16', '2026-12-17')).toBe(e);
    const tarde = marcarEstudo(e, chaveEstudo('2026-04', '12', '04'), '2026-12-15', '2026-12-16');
    expect([...diasEstudadosNoPrazo(tarde)]).toEqual(['2026-12-16']);
    expect(progressoLicao(tarde, '2026-04', '12', [
      { id: '04', titulo: '', data: '2026-12-15' },
      { id: '05', titulo: '', data: '2026-12-16' },
      { id: 'teacher-comments', titulo: '', data: null },
    ])).toBe(2);
  });

  it('valida estudos vindos de fora', () => {
    expect(estudosValidos({ 'a/b/c': { data: '2026-12-16', em: '2026-12-16' }, '../x': { data: '2026-12-16', em: '2026-12-16' }, 'a/b/d': { data: 'x' } })).toEqual({
      'a/b/c': { data: '2026-12-16', em: '2026-12-16' },
    });
    expect(estudosValidos([1])).toEqual({});
  });
});

describe('foguinho com devocional e lição', () => {
  const L = (dias: string[], em?: string): Leituras =>
    Object.fromEntries(dias.map((d) => [d, { lido: true, lido_em: em ?? d, publico: 'adulto' as const }]));

  it('um dia aceso pelo devocional OU pela lição mantém a sequência', () => {
    const leituras = L(['2026-12-13', '2026-12-15']);
    const licao = new Set(['2026-12-14', '2026-12-16']);
    expect(calcularSequencia(leituras, '2026-12-16')).toBe(1); // só devocional: 15
    expect(calcularSequencia(leituras, '2026-12-16', licao)).toBe(4);
    expect(maiorSequencia(leituras, licao)).toBe(4);
    expect(diaCompleto('2026-12-15', leituras, licao)).toBe(false);
    expect(diaCompleto('2026-12-15', leituras, new Set(['2026-12-15']))).toBe(true);
  });

  it('status do dia soma os dois', () => {
    const leituras = L(['2026-12-10'], '2026-12-11');
    expect(statusAtividade('2026-12-10', '2026-12-16', leituras)).toBe('atrasado');
    expect(statusAtividade('2026-12-10', '2026-12-16', leituras, new Set(['2026-12-10']))).toBe('prazo');
    expect(statusAtividade('2026-12-09', '2026-12-16', leituras, new Set(), new Set(['2026-12-09']))).toBe('atrasado');
    expect(statusAtividade('2026-12-08', '2026-12-16', leituras)).toBe('nao_lido');
    expect(statusAtividade('2026-12-17', '2026-12-16', leituras)).toBe('futuro');
  });
});

describe('backup com estudos', () => {
  it('exporta e restaura os dias estudados', () => {
    const estudos = { '2026-04/12/05': { data: '2026-12-16', em: '2026-12-16' } };
    const b = montarBackup({}, [], {}, new Date('2026-12-16T10:00:00Z'), { estudos });
    const r = validarBackup(JSON.stringify(b));
    expect(r.ok && r.backup.estudos).toEqual(estudos);
    const sem = validarBackup(JSON.stringify(montarBackup({}, [])));
    expect(sem.ok && sem.backup.estudos).toBeUndefined();
  });
});

describe('fonte da lição (cache + internet)', () => {
  const resposta = (corpo: unknown, status = 200) =>
    new Response(JSON.stringify(corpo), { status, headers: { 'content-type': 'application/json' } });

  function montar(rotas: Record<string, unknown>, opts: { offline?: boolean } = {}) {
    const chamadas: string[] = [];
    let agora = 1_000_000;
    const f = (async (u: string) => {
      chamadas.push(u.replace(`${API_LICAO}/`, ''));
      if (opts.offline) throw new TypeError('Failed to fetch');
      const caminho = u.replace(`${API_LICAO}/`, '');
      return caminho in rotas ? resposta(rotas[caminho]) : resposta({}, 404);
    }) as unknown as typeof fetch;
    const cache = new CacheMemoria();
    const fonte = new FonteLicao(cache, f, () => agora);
    return { fonte, cache, chamadas, passar: (ms: number) => (agora += ms) };
  }

  const TRI = {
    quarterly: LISTA[0],
    lessons: [{ id: '12', title: 'Revelações', start_date: '12/12/2026', end_date: '18/12/2026' }],
  };
  const LIC = {
    lesson: { id: '12', title: 'Revelações', start_date: '12/12/2026', end_date: '18/12/2026' },
    days: [
      { id: '01', title: 'Sábado', date: '12/12/2026' },
      { id: '02', title: 'Domingo', date: '13/12/2026' },
    ],
  };
  const DIA = (id: string) => ({ id, title: `Dia ${id}`, date: '12/12/2026', content: '<p>oi</p>' });
  const rotas = {
    'quarterlies/index.json': LISTA,
    'quarterlies/2026-04/index.json': TRI,
    'quarterlies/2026-04/lessons/12/index.json': LIC,
    'quarterlies/2026-04/lessons/12/days/01/read/index.json': DIA('01'),
    'quarterlies/2026-04/lessons/12/days/02/read/index.json': DIA('02'),
  };

  it('baixa uma vez, guarda e só confere a lista de novo depois da validade', async () => {
    const { fonte, chamadas, passar } = montar(rotas);
    expect((await fonte.trimestres()).length).toBe(4);
    await fonte.trimestres();
    expect(chamadas.length).toBe(1);
    passar(7 * 3600_000);
    await fonte.trimestres();
    expect(chamadas.length).toBe(2);
  });

  it('baixa o trimestre inteiro sem repetir o que já tem', async () => {
    const { fonte, chamadas } = montar(rotas);
    await fonte.dia('2026-04', '12', '01');
    const progresso: number[] = [];
    const n = await fonte.baixarTrimestre('2026-04', '2026-12-16', (f) => progresso.push(f));
    expect(n).toBe(1); // só o dia 02 faltava
    expect(progresso).toEqual([0, 1]);
    expect(chamadas.filter((c) => c.includes('/days/')).length).toBe(2);
    expect((await fonte.guardado<{ titulo: string }>('quarterlies/2026-04/lessons/12/days/02/read/index.json'))?.titulo).toBe('Dia 02');
  });

  it('sem internet usa o que está guardado; sem nada guardado avisa', async () => {
    const a = montar(rotas);
    await a.fonte.trimestres();
    const off = new FonteLicao(a.cache, (async () => {
      throw new TypeError('Failed to fetch');
    }) as unknown as typeof fetch, () => 1e15);
    expect((await off.trimestres()).length).toBe(4);
    await expect(off.dia('2026-04', '12', '01')).rejects.toBeInstanceOf(SemInternet);
  });

  it('pedidos iguais ao mesmo tempo viram um só', async () => {
    const { fonte, chamadas } = montar(rotas);
    await Promise.all([fonte.licao('2026-04', '12'), fonte.licao('2026-04', '12')]);
    expect(chamadas.length).toBe(1);
  });

  it('recusa ids que poderiam montar outro caminho', async () => {
    const { fonte, chamadas } = montar(rotas);
    await expect(fonte.dia('2026-04', '../..', '01')).rejects.toThrow();
    expect(chamadas.length).toBe(0);
  });
});
