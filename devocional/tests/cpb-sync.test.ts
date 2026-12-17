import { beforeEach, describe, expect, it } from 'vitest';
import { avisoCpb, motivoDaFalha, sincronizarCpb, type Buscar } from '../src/core/cpb-sync';
import { carregarLivro, origemDoDia } from '../src/core/content';
import { MESES, DIAS_SEMANA } from '../src/core/dates';
import { MemoryStore, setStore, getStore, KEYS } from '../src/core/storage';
import { state, limparMesesPassados } from '../src/core/state';
import type { Devocional } from '../src/core/formato';

const SITE = 'https://mais.cpb.com.br';
const semana = (d: string) => DIAS_SEMANA[new Date(`${d}T12:00:00`).getDay()];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Página de devocional falsa (mesma estrutura do site). */
const pagina = (data: string, marca = 'devocional-jovem-ano') => `
  <div class="descriptionText diaSemanaMeditacao">${cap(semana(data))}</div>
  <div class="descriptionText diaMesMeditacao">${data.slice(8)} de ${MESES[Number(data.slice(5, 7)) - 1]}</div>
  <div class="titleMeditacao"><div class="mdl-typography--headline">Título ${data}</div></div>
  <div class="descriptionText versoBiblico">Versículo do dia. João 3:16</div>
  <div class="conteudoMeditacao"><p>Texto de ${data}.</p></div>
  <a href="/${marca}" class="link-meditacao"><button>Ler outras</button></a>`;

const listagem = (id: number) =>
  `<h2 class="mdl-card__title-text">Protagonistas</h2><a href="${SITE}/?post_type=meditacao&#038;p=${id}" class="b"> Ler Devocional </a>`;

const curto = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const ano = (datas: string[]) =>
  datas
    .map((d) => `<a href="${SITE}/meditacao/dia-${d}/">${cap(curto[new Date(`${d}T12:00:00`).getDay()])} ${d.slice(8)}/${MESES[Number(d.slice(5, 7)) - 1].slice(0, 3)}</a>`)
    .join('\n');

const dias = (de: number, ate: number) => Array.from({ length: ate - de + 1 }, (_, i) => `2026-12-${String(de + i).padStart(2, '0')}`);

/** Site falso: guarda as URLs pedidas. */
function site(rotas: Record<string, string | number>) {
  const pedidos: string[] = [];
  const buscar: Buscar = async (url) => {
    pedidos.push(url);
    const r = rotas[url];
    if (r === undefined) return { status: 404, texto: 'nf' };
    if (typeof r === 'number') return { status: r, texto: '' };
    return { status: 200, texto: r };
  };
  return { buscar, pedidos };
}

const post = (id: number) => `${SITE}/?post_type=meditacao&p=${id}`;

function siteJovem(hojeId = 100) {
  const rotas: Record<string, string | number> = {
    [`${SITE}/meditacao-jovem/`]: listagem(hojeId),
    // o ano lista os dias liberados, com o 31/dez do ano anterior junto (quarta, 2025)
    [`${SITE}/devocional-jovem-ano/`]: `<a href="${SITE}/meditacao/velho/">Qua 31/dez</a>` + ano(dias(1, 15)),
    [post(100)]: pagina('2026-12-16'),
    [post(101)]: pagina('2026-12-17'),
    [post(102)]: '<html>áudio</html>',
    [post(103)]: pagina('2026-12-18'),
    [post(104)]: pagina('2026-12-19'),
  };
  for (const d of dias(1, 15)) rotas[`${SITE}/meditacao/dia-${d}/`] = pagina(d);
  rotas[`${SITE}/meditacao/velho/`] = pagina('2025-12-31');
  return rotas;
}

const dev = (t: string): Devocional => ({ categoria: 'Editor', titulo: t, versiculo: 'v', referencia: 'Jo 1:1', texto: 't' });

describe('download dos devocionais da CPB', () => {
  beforeEach(() => {
    setStore(new MemoryStore());
    state.hoje = '2026-12-16';
    state.publico = 'jovem';
    state.cpb = {};
    state.cpbMeta = {};
    state.importados = {};
  });

  it('baixa hoje, os dias que faltam no mês e os próximos 2 dias, conferindo cada página', async () => {
    const { buscar, pedidos } = site(siteJovem());
    expect(await sincronizarCpb(false, buscar, 0)).toEqual({ ok: true, novos: 18 });
    const j = state.cpb.jovem!;
    expect(Object.keys(j).sort()).toEqual(dias(1, 18).map((d) => d.slice(5)));
    expect(j['12-16']).toEqual({ categoria: 'Protagonistas', titulo: 'Título 2026-12-16', versiculo: 'Versículo do dia.', referencia: 'João 3:16', texto: 'Texto de 2026-12-16.' });
    expect(pedidos).not.toContain(`${SITE}/meditacao/velho/`); // o 31/dez de 2025 nem é baixado
    expect(state.cpbMeta.jovem).toMatchObject({ livro: 'Protagonistas', hoje: { data: '2026-12-16', id: 100 }, mes: '2026-12-16', frente: '2026-12-16' });
    // guardado no armazenamento e visível no livro do app
    expect(Object.keys((await getStore().get<Record<string, object>>(KEYS.cpb))!.jovem)).toHaveLength(18);
    expect((await carregarLivro('jovem'))['12-17'].titulo).toBe('Título 2026-12-17');
    expect(origemDoDia('jovem', '2026-12-17')).toBe('cpb');
  });

  it('não repete trabalho: sem nada faltando, nem acessa o site', async () => {
    const s = site(siteJovem());
    await sincronizarCpb(false, s.buscar, 0);
    expect(sincronizarCpb(false, s.buscar, 0)).toBeNull(); // conferido agora há pouco
    const n = s.pedidos.length;
    expect(await sincronizarCpb(true, s.buscar, 0)).toEqual({ ok: true, novos: 0 });
    expect(s.pedidos.length).toBe(n);
  });

  it('no dia seguinte: só pega o novo id e tenta os próximos dias', async () => {
    const s = site(siteJovem());
    await sincronizarCpb(false, s.buscar, 0);
    state.hoje = '2026-12-17';
    const rotas = siteJovem(101);
    rotas[post(105)] = pagina('2026-12-20');
    const s2 = site(rotas);
    expect(await sincronizarCpb(false, s2.buscar, 0)).toEqual({ ok: true, novos: 1 }); // 19/12 (o 18 já estava)
    expect(s2.pedidos).toEqual([`${SITE}/meditacao-jovem/`, post(102), post(103), post(104)]);
    expect(state.cpbMeta.jovem?.hoje).toEqual({ data: '2026-12-17', id: 101 });
  });

  it('o editor vale por cima: dia do editor não é baixado e continua aparecendo', async () => {
    state.importados = { jovem: { '12-05': dev('Do editor'), '12-16': dev('Hoje do editor') } };
    const { buscar, pedidos } = site(siteJovem());
    await sincronizarCpb(false, buscar, 0);
    expect(pedidos).not.toContain(`${SITE}/meditacao/dia-2026-12-05/`);
    expect(pedidos).not.toContain(post(100));
    expect(state.cpbMeta.jovem?.hoje?.id).toBe(100); // mesmo assim sabe o id de hoje
    expect(state.cpb.jovem?.['12-05']).toBeUndefined();
  });

  it('página de outro livro, de outro dia ou estranha não é guardada', async () => {
    const rotas = siteJovem();
    rotas[post(100)] = pagina('2026-12-16', 'devocional-diario-ano'); // livro errado
    rotas[post(101)] = pagina('2026-12-15'); // dia errado
    const { buscar } = site(rotas);
    await sincronizarCpb(false, buscar, 0);
    expect(state.cpb.jovem?.['12-16']).toBeUndefined();
    expect(state.cpbMeta.jovem?.hoje).toBeUndefined(); // tenta de novo depois
    expect(state.cpbMeta.jovem?.frente).toBeUndefined();
  });

  it('erros: sem internet ou site fora do ar viram mensagem, e o que já baixou fica', async () => {
    const rotas = siteJovem();
    rotas[`${SITE}/meditacao/dia-2026-12-10/`] = 500;
    const { buscar } = site(rotas);
    const r = await sincronizarCpb(false, buscar, 0);
    expect(r).toMatchObject({ ok: false, erro: expect.stringContaining('500') });
    expect(state.cpb.jovem?.['12-16']).toBeDefined(); // hoje chegou antes do erro
    expect(state.cpbMeta.jovem?.mes).toBeUndefined(); // os dias que faltam são tentados de novo
    const semRede: Buscar = async () => {
      throw new Error('offline');
    };
    expect(await sincronizarCpb(true, semRede, 0)).toMatchObject({ ok: false, erro: expect.stringContaining('internet') });
  });

  it('certificado recusado não vira "sem internet" e o aviso aparece para hoje', async () => {
    // como o CapacitorHttp rejeita no Android: code = nome da exceção Java
    const ssl = Object.assign(new Error('java.security.cert.CertPathValidatorException: Trust anchor for certification path not found.'), {
      code: 'SSLHandshakeException',
    });
    const r = await sincronizarCpb(true, async () => {
      throw ssl;
    }, 0);
    expect(r).toMatchObject({ ok: false, erro: expect.stringContaining('conexão segura') });
    expect(r && !r.ok && r.erro).not.toContain('internet');
    expect(avisoCpb()).toContain('conexão segura');
  });

  it('motivoDaFalha separa sem internet, demora e outros erros', () => {
    const nativo = (code: string, message = '') => Object.assign(new Error(message), { code });
    expect(motivoDaFalha(nativo('UnknownHostException', 'Unable to resolve host "mais.cpb.com.br"'))).toContain('Sem internet');
    expect(motivoDaFalha(nativo('ConnectException'))).toContain('Sem internet');
    expect(motivoDaFalha(new TypeError('Failed to fetch'))).toContain('Sem internet');
    expect(motivoDaFalha(nativo('SocketTimeoutException', 'timeout'))).toContain('demorou');
    expect(motivoDaFalha(nativo('SSLHandshakeException'))).toContain('conexão segura');
    expect(motivoDaFalha(nativo('IllegalStateException', 'algo'))).toBe('Não deu para acessar o site da CPB (IllegalStateException).');
  });

  it('site mudou de formato: avisa e não quebra', async () => {
    const { buscar } = site({ [`${SITE}/meditacao-jovem/`]: '<html>novo layout</html>' });
    expect(await sincronizarCpb(false, buscar, 0)).toMatchObject({ ok: false, erro: expect.stringContaining('mudou') });
    expect(state.cpb).toEqual({});
  });

  it('cada público usa a sua página', async () => {
    state.publico = 'adulto';
    const { buscar, pedidos } = site({});
    await sincronizarCpb(false, buscar, 0);
    expect(pedidos[0]).toBe(`${SITE}/meditacoes-diarias/`);
  });

  it('a limpeza de meses passados também vale para o que veio da CPB', async () => {
    const { buscar } = site(siteJovem());
    await sincronizarCpb(false, buscar, 0);
    state.hoje = '2027-01-01';
    await limparMesesPassados();
    expect(state.cpb.jovem).toBeUndefined();
  });
});
