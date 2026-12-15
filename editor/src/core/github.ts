/**
 * Publicação online: um Gist secreto na conta do GitHub do usuário guarda os devocionais
 * e o app Devocional lê de lá. O token (só com permissão de Gist) fica neste celular.
 */
import {
  arquivosAlterados,
  contarNovidades,
  dividirConteudo,
  GIST_DESCRICAO,
  juntarArquivos,
  totalOnline,
} from '../../../devocional/src/core/online';
import { mesclarConteudo, type Conteudo } from '../../../devocional/src/core/pacote';

const API = 'https://api.github.com';

export class ErroGitHub extends Error {
  constructor(
    mensagem: string,
    readonly status = 0,
  ) {
    super(mensagem);
  }
}

async function chamar(token: string, caminho: string, init: RequestInit = {}): Promise<Response> {
  let r: Response;
  try {
    r = await fetch(`${API}${caminho}`, {
      ...init,
      cache: 'no-store',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      },
    });
  } catch {
    throw new ErroGitHub('Sem conexão com a internet. Tente de novo.');
  }
  if (r.ok) return r;
  if (r.status === 401) throw new ErroGitHub('Token do GitHub inválido ou vencido. Gere outro e cole em Configurações.', 401);
  if (r.status === 403 && r.headers.get('x-ratelimit-remaining') === '0') {
    throw new ErroGitHub('O GitHub pediu uma pausa (limite de uso). Tente daqui a alguns minutos.', 403);
  }
  if (r.status === 403) throw new ErroGitHub('Este token não tem permissão para Gists. Gere um com a opção "gist" marcada.', 403);
  if (r.status === 404) throw new ErroGitHub('Não encontrado no GitHub.', 404);
  if (r.status === 422) throw new ErroGitHub('O GitHub recusou os arquivos.', 422);
  throw new ErroGitHub(`O GitHub não respondeu direito (${r.status}). Tente de novo.`, r.status);
}

/** Confere o token. Retorna o nome de usuário. */
export async function testarToken(token: string): Promise<string> {
  const r = await chamar(token, '/user');
  // tokens clássicos dizem as permissões no cabeçalho; os "fine-grained" não
  const escopos = r.headers.get('x-oauth-scopes');
  if (escopos != null && !escopos.split(',').map((s) => s.trim()).includes('gist')) {
    throw new ErroGitHub('Este token não tem a permissão "gist". Gere outro com ela marcada.', 403);
  }
  const u = (await r.json()) as { login?: string };
  return u.login ?? '';
}

type ArquivosApi = Record<string, { content?: string; truncated?: boolean; raw_url?: string } | null>;

async function lerArquivos(token: string, gist: string): Promise<Record<string, string>> {
  const r = await chamar(token, `/gists/${gist}`);
  const json = (await r.json()) as { files?: ArquivosApi };
  const out: Record<string, string> = {};
  for (const [nome, arq] of Object.entries(json.files ?? {})) {
    if (!arq) continue;
    if (arq.truncated && arq.raw_url) {
      const raw = await fetch(arq.raw_url, { cache: 'no-store' }).catch(() => null);
      if (!raw?.ok) throw new ErroGitHub('Não foi possível ler o que já está publicado. Tente de novo.');
      out[nome] = await raw.text();
    } else if (typeof arq.content === 'string') {
      out[nome] = arq.content;
    }
  }
  return out;
}

export interface Publicacao {
  gist: string;
  /** true = o Gist foi criado agora (o app ainda precisa ser conectado). */
  criado: boolean;
  /** Devocionais novos ou alterados nesta publicação. */
  enviados: number;
  /** Quantos ficaram online no total. */
  total: number;
}

/** Junta `novo` ao que já está online e manda só os arquivos que mudaram. */
export async function publicar(token: string, gist: string, novo: Conteudo): Promise<Publicacao> {
  let antes: Record<string, string> = {};
  let id = gist;
  if (id) {
    try {
      antes = await lerArquivos(token, id);
    } catch (e) {
      if (!(e instanceof ErroGitHub && e.status === 404)) throw e;
      id = ''; // o Gist foi apagado: cria outro
    }
  }
  const base = juntarArquivos(antes);
  const final = mesclarConteudo(base, novo);
  const depois = dividirConteudo(final);
  const alterados = arquivosAlterados(antes, depois);
  const enviados = contarNovidades(base, novo);

  if (!id) {
    const r = await chamar(token, '/gists', {
      method: 'POST',
      body: JSON.stringify({
        description: GIST_DESCRICAO,
        public: false,
        files: Object.fromEntries(Object.entries(depois).map(([n, content]) => [n, { content }])),
      }),
    });
    const json = (await r.json()) as { id?: string };
    if (!json.id) throw new ErroGitHub('O GitHub não devolveu o endereço da publicação.');
    return { gist: json.id, criado: true, enviados, total: totalOnline(final) };
  }
  if (Object.keys(alterados).length) {
    await chamar(token, `/gists/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ files: Object.fromEntries(Object.entries(alterados).map(([n, content]) => [n, { content }])) }),
    });
  }
  return { gist: id, criado: false, enviados, total: totalOnline(final) };
}

