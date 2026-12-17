/**
 * Baixa os devocionais do site da CPB (mais.cpb.com.br) para o público escolhido.
 *
 * Cada conferência faz só o que falta (sem nada faltando, não acessa o site):
 *  1. Hoje: a página do público ("Devocional Diário" / "Devocional Jovem") aponta para o devocional do dia.
 *  2. Dias do mês que faltam: a página do ano lista todos os dias já liberados (uma vez por dia).
 *  3. Próximos dias: o site já tem amanhã publicado, só não mostra o link. Tenta os ids seguintes
 *     ao de hoje (uma vez por dia) e guarda o que for de amanhã e depois de amanhã.
 * Toda página baixada é conferida (dia, dia da semana e livro) antes de ser guardada.
 *
 * No celular a requisição é nativa (CapacitorHttp): o site não libera leitura pelo navegador (CORS).
 */
import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { addDays, datesOfMonth, type ISODate } from './dates';
import type { Livro } from './formato';
import {
  CPB_SITE,
  FONTES_CPB,
  lerAnoCpb,
  lerListagemCpb,
  lerPaginaCpb,
  linkDoDia,
  paginaConfere,
  paraDevocional,
  urlDoPost,
  type MetaPublicoCpb,
  type PublicoCpb,
} from './cpb';
import { diaGuardado } from './janela';
import { salvarCpb, state } from './state';

export type Buscar = (url: string) => Promise<{ status: number; texto: string }>;

export type ResultadoCpb = { ok: true; novos: number } | { ok: false; novos: number; erro: string };

/** Intervalo mínimo entre conferências automáticas no mesmo dia. */
const INTERVALO = 10 * 60_000;
/** Quantos ids depois do de hoje tentar para achar os próximos dias. */
const TENTATIVAS_FRENTE = 6;
/** Pausa entre páginas, para não pesar no site. */
const PAUSA = 250;

const buscarPadrao: Buscar = async (url) => {
  if (Capacitor.isNativePlatform()) {
    const r = await CapacitorHttp.get({
      url,
      responseType: 'text',
      connectTimeout: 15_000,
      readTimeout: 20_000,
      headers: { Accept: 'text/html' },
    });
    return { status: r.status, texto: typeof r.data === 'string' ? r.data : '' };
  }
  const r = await fetch(url, { cache: 'no-store' });
  return { status: r.status, texto: await r.text() };
};

let rodando: Promise<ResultadoCpb> | null = null;
const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms));

class ErroCpb extends Error {}

const SEM_INTERNET = 'Sem internet agora. Os devocionais da CPB chegam na próxima vez.';

/**
 * Diz o que de fato deu errado num acesso ao site. No celular, `code` é o nome da exceção do Android
 * (SSLHandshakeException, UnknownHostException...). Só falha de rede de verdade vira "sem internet":
 * um certificado recusado, por exemplo, não pode se passar por falta de conexão.
 */
export function motivoDaFalha(e: unknown): string {
  const code = String((e as { code?: unknown } | null)?.code ?? '');
  const msg = String((e as { message?: unknown } | null)?.message ?? '');
  const tudo = `${code} ${msg}`;
  if (/SSL|Certificate|CertPath|Trust ?anchor|handshake/i.test(tudo))
    return 'O celular recusou a conexão segura com o site da CPB. Confira se a data e a hora do celular estão certas.';
  if (/Timeout|timed out/i.test(tudo)) return 'O site da CPB demorou demais para responder. O app tenta de novo depois.';
  if (!tudo.trim() || /UnknownHost|Unable to resolve|ConnectException|NoRouteToHost|Network ?Error|Failed to fetch|Load failed|offline/i.test(tudo))
    return SEM_INTERNET;
  return `Não deu para acessar o site da CPB (${(code || msg).slice(0, 60)}).`;
}

/** Motivo da falha de hoje no público atual (para as telas sem o devocional do dia), ou null. */
export function avisoCpb(): string | null {
  const p = state.publico;
  if (p !== 'adulto' && p !== 'jovem') return null;
  const meta = state.cpbMeta[p];
  return meta?.erro && meta.dia === state.hoje ? meta.erro : null;
}

/**
 * Confere o site da CPB. `forcar` ignora o intervalo mínimo (botão do menu).
 * Retorna null quando não havia o que fazer agora.
 */
export function sincronizarCpb(forcar = false, buscar: Buscar = buscarPadrao, pausa = PAUSA): Promise<ResultadoCpb> | null {
  const publico = state.publico;
  if (publico !== 'adulto' && publico !== 'jovem') return null;
  if (rodando) return rodando;
  const meta = state.cpbMeta[publico];
  if (!forcar && meta?.dia === state.hoje && meta.verificado_em && Date.now() - meta.verificado_em < INTERVALO) return null;
  rodando = conferir(publico, buscar, pausa).finally(() => (rodando = null));
  return rodando;
}

async function conferir(publico: PublicoCpb, buscar: Buscar, pausa: number): Promise<ResultadoCpb> {
  const fonte = FONTES_CPB[publico];
  const hoje = state.hoje;
  const meta: MetaPublicoCpb = { ...state.cpbMeta[publico] };
  let novos: Livro = {};
  let total = 0;
  // o editor vale por cima: dia que já veio do editor não precisa ser baixado
  const tem = (data: ISODate) => {
    const k = data.slice(5);
    return !!(novos[k] || state.cpb[publico]?.[k] || state.importados[publico]?.[k]);
  };

  const pagina = async (url: string): Promise<string | null> => {
    let r: { status: number; texto: string };
    try {
      r = await buscar(url);
    } catch (e) {
      throw new ErroCpb(motivoDaFalha(e));
    }
    if (r.status === 404) return null;
    if (r.status < 200 || r.status >= 300) throw new ErroCpb(`O site da CPB não respondeu direito (${r.status}).`);
    return r.texto;
  };

  /** Baixa uma página e guarda se ela for mesmo do dia `data`. */
  const guardarSeFor = async (url: string, datas: ISODate[]): Promise<ISODate | null> => {
    const html = await pagina(url);
    const p = html ? lerPaginaCpb(html) : null;
    const data = p && datas.find((d) => paginaConfere(p, d, fonte.marca));
    if (!p || !data) return null;
    novos[data.slice(5)] = paraDevocional(p, meta.livro ?? '');
    return data;
  };

  /** Guarda o que já chegou (hoje aparece na tela sem esperar o resto do download). */
  const guardar = async () => {
    const n = Object.keys(novos).length;
    if (!n) return;
    // a categoria é o nome do livro (pode ter chegado só agora)
    if (meta.livro) for (const k of Object.keys(novos)) novos[k] = { ...novos[k], categoria: meta.livro };
    total += n;
    const lote = novos;
    novos = {};
    await salvarCpb(publico, lote, { ...meta });
  };

  let erro: string | undefined;
  try {
    // 1. hoje (e o id de hoje, ponto de partida dos próximos dias)
    if (!tem(hoje) || meta.hoje?.data !== hoje) {
      const html = await pagina(CPB_SITE + fonte.listagem);
      const l = html ? lerListagemCpb(html) : null;
      if (!l) throw new ErroCpb('Não foi possível ler a página de devocionais da CPB (o site mudou?).');
      if (l.livro) meta.livro = l.livro;
      if (tem(hoje)) meta.hoje = { data: hoje, id: l.id };
      else if (await guardarSeFor(urlDoPost(l.id), [hoje])) meta.hoje = { data: hoje, id: l.id };
      await guardar();
    }

    // 2. dias do mês que faltam (uma vez por dia)
    if (meta.mes !== hoje) {
      const [y, m] = hoje.split('-').map(Number);
      const faltam = datesOfMonth(y, m).filter((d) => d < hoje && !tem(d));
      if (faltam.length) {
        const html = await pagina(CPB_SITE + fonte.ano);
        const links = html ? lerAnoCpb(html) : [];
        for (const d of faltam) {
          const url = linkDoDia(links, d);
          if (!url) continue;
          await dormir(pausa);
          await guardarSeFor(url, [d]);
        }
        await guardar();
      }
      meta.mes = hoje;
    }

    // 3. próximos dias (uma vez por dia), pelos ids seguintes ao de hoje
    if (meta.frente !== hoje && meta.hoje?.data === hoje) {
      const alvo = [addDays(hoje, 1), addDays(hoje, 2)].filter((d) => !tem(d) && diaGuardado(d.slice(5), hoje));
      for (let k = 1; k <= TENTATIVAS_FRENTE && alvo.length; k++) {
        await dormir(pausa);
        const achou = await guardarSeFor(urlDoPost(meta.hoje.id + k), alvo);
        if (achou) alvo.splice(alvo.indexOf(achou), 1);
      }
      meta.frente = hoje;
    }
  } catch (e) {
    erro = e instanceof ErroCpb ? e.message : 'Erro inesperado ao baixar os devocionais da CPB.';
  }

  meta.dia = hoje;
  meta.verificado_em = Date.now();
  meta.erro = erro;
  // o dia pode ter virado enquanto baixava: guarda mesmo assim (a janela de meses decide o que fica)
  await guardar();
  await salvarCpb(publico, {}, meta);
  return erro ? { ok: false, novos: total, erro } : { ok: true, novos: total };
}

/** "conferido há 5 min" para o menu. */
export function quandoConferiuCpb(agora = Date.now()): string {
  const p = state.publico === 'jovem' ? 'jovem' : 'adulto';
  const t = state.cpbMeta[p]?.verificado_em;
  if (!t) return 'ainda não conferido';
  const min = Math.round((agora - t) / 60_000);
  if (min < 1) return 'conferido agora';
  if (min < 60) return `conferido há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `conferido há ${h} h`;
  const d = new Date(t);
  return `conferido em ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}
