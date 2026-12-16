/**
 * Busca no Gist do GitHub os devocionais que o editor publicou e junta aos importados.
 * Só lê (não precisa de token: o Gist é secreto, quem tem o id consegue ler). Sem internet, nada muda.
 */
import { podarConteudo } from './janela';
import { contarNovidades, ehGist, juntarArquivos } from './online';
import { importarDevocionais, state } from './state';
import { getStore, KEYS } from './storage';

export interface Online {
  gist: string;
  /** ETag da última resposta: se nada mudou, o GitHub responde 304 e não baixa de novo. */
  etag?: string;
  /** Última vez que conferiu (ms). */
  verificado_em?: number;
  /** Última vez que chegou devocional novo (ms). */
  recebido_em?: number;
  /** Mês ("YYYY-MM") da última conferência: quando o mês vira, baixa tudo de novo (entram meses que antes ficavam de fora). */
  mes?: string;
}

export type ResultadoSync = { ok: true; novos: number } | { ok: false; erro: string };

/** Intervalo mínimo entre conferências automáticas. */
const INTERVALO = 10 * 60_000;

let online: Online | null = null;
let rodando: Promise<ResultadoSync> | null = null;

export const onlineAtual = () => online;

export async function carregarOnline() {
  const o = await getStore().get<Online>(KEYS.online);
  online = o && ehGist(o.gist) ? o : null;
}

async function salvar() {
  await getStore().set(KEYS.online, online);
}

export async function conectarOnline(gist: string) {
  online = { gist };
  await salvar();
}

/**
 * Confere o Gist. `forcar` ignora o intervalo mínimo (botão do menu).
 * Retorna null quando não havia o que fazer (desconectado ou conferido há pouco).
 */
export function sincronizarOnline(forcar = false, f: typeof fetch = fetch): Promise<ResultadoSync> | null {
  if (!online) return null;
  if (rodando) return rodando;
  const virouMes = online.mes !== state.hoje.slice(0, 7);
  if (!forcar && !virouMes && online.verificado_em && Date.now() - online.verificado_em < INTERVALO) return null;
  rodando = buscar(online, f).finally(() => (rodando = null));
  return rodando;
}

async function buscar(o: Online, f: typeof fetch): Promise<ResultadoSync> {
  let resp: Response;
  try {
    resp = await f(`https://api.github.com/gists/${o.gist}`, {
      headers: { Accept: 'application/vnd.github+json', ...(o.etag && o.mes === state.hoje.slice(0, 7) ? { 'If-None-Match': o.etag } : {}) },
      cache: 'no-store',
    });
  } catch {
    return { ok: false, erro: 'Sem internet agora. Os devocionais chegam na próxima vez.' };
  }
  if (resp.status === 304) {
    o.verificado_em = Date.now();
    await salvar();
    return { ok: true, novos: 0 };
  }
  if (resp.status === 404) return { ok: false, erro: 'Os devocionais online não foram encontrados (o Gist foi apagado?). Reconecte pelo editor.' };
  if (resp.status === 403 || resp.status === 429) return { ok: false, erro: 'O GitHub pediu uma pausa. Tente de novo daqui a pouco.' };
  if (!resp.ok) return { ok: false, erro: `O GitHub não respondeu direito (${resp.status}). Tente mais tarde.` };

  let arquivos: Record<string, string>;
  try {
    const json = (await resp.json()) as { files?: Record<string, { content?: string; truncated?: boolean; raw_url?: string }> };
    arquivos = {};
    for (const [nome, arq] of Object.entries(json.files ?? {})) {
      // arquivos grandes vêm cortados na API: baixa o conteúdo inteiro pelo raw_url
      const texto = arq.truncated && arq.raw_url ? await (await f(arq.raw_url, { cache: 'no-store' })).text() : arq.content;
      if (typeof texto === 'string') arquivos[nome] = texto;
    }
  } catch {
    return { ok: false, erro: 'Não foi possível ler os devocionais online.' };
  }
  // só o mês atual e os próximos ficam no aparelho (ver janela.ts)
  const conteudo = podarConteudo(juntarArquivos(arquivos), state.hoje).conteudo;
  const novos = contarNovidades(state.importados, conteudo);
  if (novos) {
    await importarDevocionais(conteudo);
    o.recebido_em = Date.now();
  }
  o.etag = resp.headers.get('etag') ?? undefined;
  o.mes = state.hoje.slice(0, 7);
  o.verificado_em = Date.now();
  if (online === o) await salvar();
  return { ok: true, novos };
}

/** "há 5 min", "há 2 h", "em 12/12". */
export function quandoVerificou(agora = Date.now()): string {
  const t = online?.verificado_em;
  if (!t) return 'ainda não conferido';
  const min = Math.round((agora - t) / 60_000);
  if (min < 1) return 'conferido agora';
  if (min < 60) return `conferido há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `conferido há ${h} h`;
  const d = new Date(t);
  return `conferido em ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}
