import { afterEach, describe, expect, it, vi } from 'vitest';
import { dividirConteudo, juntarArquivos } from '../../devocional/src/core/online';
import { publicar, testarToken } from '../src/core/github';

const dev = (titulo: string) => ({ categoria: 'Fé', titulo, versiculo: 'V', referencia: 'Sl 1:1', texto: 'Texto.' });
const GIST = 'aa5a315d61ae9438b18d';

type Pedido = { url: string; method: string; body: any; auth: string };
function falso(respostas: (p: Pedido) => Response) {
  const pedidos: Pedido[] = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    const h = init.headers as Record<string, string>;
    const p = { url, method: init.method ?? 'GET', body: init.body ? JSON.parse(String(init.body)) : null, auth: h?.Authorization };
    pedidos.push(p);
    return respostas(p);
  });
  return pedidos;
}
const gistCom = (arqs: Record<string, string>) =>
  new Response(JSON.stringify({ id: GIST, files: Object.fromEntries(Object.entries(arqs).map(([n, c]) => [n, { content: c }])) }));

afterEach(() => vi.unstubAllGlobals());

describe('publicar no Gist', () => {
  it('primeira vez: cria um Gist secreto com um arquivo por público e mês', async () => {
    const pedidos = falso(() => new Response(JSON.stringify({ id: GIST }), { status: 201 }));
    const r = await publicar('tok', '', { adulto: { '12-01': dev('A'), '01-02': dev('B') } });
    expect(r).toEqual({ gist: GIST, criado: true, enviados: 2, total: 2 });
    expect(pedidos).toHaveLength(1);
    expect(pedidos[0]).toMatchObject({ url: 'https://api.github.com/gists', method: 'POST', auth: 'Bearer tok' });
    expect(pedidos[0].body.public).toBe(false);
    expect(Object.keys(pedidos[0].body.files)).toEqual(['devocionais-adulto-01.json', 'devocionais-adulto-12.json']);
  });

  it('depois: junta ao que já está online e manda só o arquivo que mudou', async () => {
    const online = dividirConteudo({ adulto: { '12-01': dev('A'), '11-30': dev('Nov') } });
    const pedidos = falso((p) => (p.method === 'GET' ? gistCom(online) : new Response('{}')));
    const r = await publicar('tok', GIST, { adulto: { '12-01': dev('A'), '12-02': dev('Novo') } });
    expect(r).toEqual({ gist: GIST, criado: false, enviados: 1, total: 3 });
    const patch = pedidos.find((p) => p.method === 'PATCH')!;
    expect(patch.url).toBe(`https://api.github.com/gists/${GIST}`);
    expect(Object.keys(patch.body.files)).toEqual(['devocionais-adulto-12.json']);
    const enviado = juntarArquivos({ 'devocionais-adulto-12.json': patch.body.files['devocionais-adulto-12.json'].content });
    expect(Object.keys(enviado.adulto ?? {})).toEqual(['12-01', '12-02']);
  });

  it('nada mudou: não manda nada', async () => {
    const c = { adulto: { '12-01': dev('A') } };
    const pedidos = falso(() => gistCom(dividirConteudo(c)));
    expect(await publicar('tok', GIST, c)).toMatchObject({ enviados: 0, total: 1 });
    expect(pedidos.map((p) => p.method)).toEqual(['GET']);
  });

  it('Gist apagado: cria outro', async () => {
    falso((p) => (p.method === 'GET' ? new Response('{}', { status: 404 }) : new Response(JSON.stringify({ id: 'bbbbbbbbbbbbbbbbbbbb' }))));
    expect(await publicar('tok', GIST, { adulto: { '12-01': dev('A') } })).toMatchObject({ gist: 'bbbbbbbbbbbbbbbbbbbb', criado: true });
  });

  it('token ruim ou sem permissão vira mensagem clara', async () => {
    falso(() => new Response('{}', { status: 401 }));
    await expect(publicar('x', '', { adulto: { '12-01': dev('A') } })).rejects.toThrow(/inválido ou vencido/);
    falso(() => new Response(JSON.stringify({ login: 'fulano' }), { headers: { 'x-oauth-scopes': 'repo, user' } }));
    await expect(testarToken('x')).rejects.toThrow(/gist/);
    falso(() => new Response(JSON.stringify({ login: 'fulano' }), { headers: { 'x-oauth-scopes': 'gist' } }));
    expect(await testarToken('x')).toBe('fulano');
  });
});
