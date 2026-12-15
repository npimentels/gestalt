import { beforeEach, describe, expect, it } from 'vitest';
import {
  arquivosAlterados,
  contarNovidades,
  dividirConteudo,
  extrairGist,
  gistDoLink,
  juntarArquivos,
  linkConectar,
} from '../src/core/online';
import { montarPacote, validarPacote, type Conteudo } from '../src/core/pacote';
import { carregarOnline, conectarOnline, onlineAtual, sincronizarOnline } from '../src/core/sincronia';
import { state } from '../src/core/state';
import { MemoryStore, setStore } from '../src/core/storage';

const dev = (titulo: string) => ({ categoria: 'Fé', titulo, versiculo: 'V', referencia: 'Sl 1:1', texto: 'Texto.' });
const GIST = 'aa5a315d61ae9438b18d';

describe('formato online', () => {
  const c: Conteudo = { adulto: { '12-01': dev('A'), '12-02': dev('B'), '01-05': dev('C') }, jovem: { '12-01': dev('J') } };

  it('divide por público e mês e junta de volta igual', () => {
    const arqs = dividirConteudo(c);
    expect(Object.keys(arqs)).toEqual(['devocionais-adulto-01.json', 'devocionais-adulto-12.json', 'devocionais-jovem-12.json']);
    expect(juntarArquivos({ ...arqs, 'LEIA-ME.md': 'oi', 'devocionais-adulto-13.json': 'lixo' })).toEqual(juntarArquivos(arqs));
    expect(juntarArquivos(arqs)).toEqual(juntarArquivos(dividirConteudo(juntarArquivos(arqs))));
    expect(juntarArquivos(arqs).adulto?.['12-02'].titulo).toBe('B');
  });

  it('só manda os arquivos que mudaram', () => {
    const antes = dividirConteudo(c, new Date('2026-01-01'));
    const depois = dividirConteudo({ ...c, adulto: { ...c.adulto, '12-02': dev('B2') } }, new Date('2026-02-01'));
    expect(Object.keys(arquivosAlterados(antes, depois))).toEqual(['devocionais-adulto-12.json']);
  });

  it('conta novidades (novos e alterados)', () => {
    expect(contarNovidades(c, { adulto: { '12-01': dev('A'), '12-02': dev('X'), '12-03': dev('N') } })).toBe(2);
  });

  it('link de conexão e id do Gist', () => {
    expect(gistDoLink(linkConectar(GIST))).toBe(GIST);
    expect(gistDoLink('devocional://conectar?gist=xyz')).toBeNull();
    expect(gistDoLink('https://exemplo.com/?gist=' + GIST)).toBeNull();
    expect(extrairGist(`https://gist.github.com/fulano/${GIST}`)).toBe(GIST);
    expect(extrairGist('nada')).toBeNull();
  });

  it('pacote leva o Gist e a validação devolve', () => {
    const r = validarPacote(JSON.stringify(montarPacote(c, new Date(), GIST)));
    expect(r.ok && r.gist).toBe(GIST);
    const sem = validarPacote(JSON.stringify({ ...montarPacote(c), online: { gist: '../x' } }));
    expect(sem.ok && sem.gist).toBeUndefined();
  });
});

describe('sincronização', () => {
  beforeEach(async () => {
    setStore(new MemoryStore());
    state.importados = {};
    await carregarOnline();
  });

  const resposta = (c: Conteudo, etag = '"v1"') =>
    new Response(
      JSON.stringify({ id: GIST, files: Object.fromEntries(Object.entries(dividirConteudo(c)).map(([n, t]) => [n, { content: t }])) }),
      { status: 200, headers: { etag } },
    );

  it('desconectado: não faz nada', () => {
    expect(onlineAtual()).toBeNull();
    expect(sincronizarOnline(true)).toBeNull();
  });

  it('baixa, junta aos importados, usa ETag e respeita o intervalo', async () => {
    await conectarOnline(GIST);
    const pedidos: RequestInit[] = [];
    const f = (async (url: string, init: RequestInit) => {
      expect(url).toBe(`https://api.github.com/gists/${GIST}`);
      pedidos.push(init);
      return pedidos.length === 1 ? resposta({ adulto: { '12-01': dev('A') } }) : new Response(null, { status: 304 });
    }) as unknown as typeof fetch;
    expect(await sincronizarOnline(true, f)).toEqual({ ok: true, novos: 1 });
    expect(state.importados.adulto?.['12-01'].titulo).toBe('A');
    expect(sincronizarOnline(false, f)).toBeNull(); // conferido agora há pouco
    expect(await sincronizarOnline(true, f)).toEqual({ ok: true, novos: 0 });
    expect((pedidos[1].headers as Record<string, string>)['If-None-Match']).toBe('"v1"');
  });

  it('arquivo grande (cortado pela API) é baixado inteiro', async () => {
    await conectarOnline(GIST);
    const txt = Object.values(dividirConteudo({ adulto: { '12-05': dev('Grande') } }))[0];
    const f = (async (url: string) =>
      url.startsWith('https://gist.githubusercontent.com')
        ? new Response(txt)
        : new Response(
            JSON.stringify({ files: { 'devocionais-adulto-12.json': { content: txt.slice(0, 20), truncated: true, raw_url: 'https://gist.githubusercontent.com/x/raw/a.json' } } }),
          )) as unknown as typeof fetch;
    expect(await sincronizarOnline(true, f)).toEqual({ ok: true, novos: 1 });
    expect(state.importados.adulto?.['12-05'].titulo).toBe('Grande');
  });

  it('erros viram mensagens e não mexem nos dados', async () => {
    await conectarOnline(GIST);
    const f404 = (async () => new Response('{}', { status: 404 })) as unknown as typeof fetch;
    expect((await sincronizarOnline(true, f404))?.ok).toBe(false);
    const fRede = (async () => {
      throw new TypeError('Failed to fetch');
    }) as unknown as typeof fetch;
    expect(await sincronizarOnline(true, fRede)).toMatchObject({ ok: false, erro: expect.stringContaining('internet') });
    expect(state.importados).toEqual({});
  });
});
