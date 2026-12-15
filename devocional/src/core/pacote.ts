/**
 * "Pacote de devocionais": o arquivo .json que o Devocional Editor exporta e
 * o app importa (Menu → Importar devocionais). Módulo puro, compartilhado com o editor.
 */
import { sanitizeLivro, type Livro } from './formato';
import { PUBLICOS, type Publico } from './reading';

export const PACOTE_TIPO = 'devocionais';
export const PACOTE_VERSAO = 1;

/** Devocionais por público. */
export type Conteudo = Partial<Record<Publico, Livro>>;

export interface Pacote {
  tipo: typeof PACOTE_TIPO;
  versao: number;
  gerado_em: string;
  conteudo: Conteudo;
  /** Gist onde o editor publica: importar o arquivo também conecta o app (os próximos chegam sozinhos). */
  online?: { gist: string };
}

export function montarPacote(conteudo: Conteudo, agora = new Date(), gist?: string): Pacote {
  const p: Pacote = { tipo: PACOTE_TIPO, versao: PACOTE_VERSAO, gerado_em: agora.toISOString(), conteudo: ordenar(conteudo) };
  if (gist) p.online = { gist };
  return p;
}

export function nomeArquivoPacote(hoje: string): string {
  return `devocionais-${hoje}.json`;
}

/** Quantos devocionais há em cada público e no total. */
export function contar(c: Conteudo): { total: number; porPublico: Partial<Record<Publico, number>> } {
  const porPublico: Partial<Record<Publico, number>> = {};
  let total = 0;
  for (const p of PUBLICOS) {
    const n = Object.keys(c[p] ?? {}).length;
    if (n) porPublico[p] = n;
    total += n;
  }
  return { total, porPublico };
}

/** Limpa um conteúdo vindo de fora (armazenamento, backup): só públicos e devocionais válidos. */
export function conteudoValido(raw: unknown): Conteudo {
  const out: Conteudo = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const p of PUBLICOS) {
    const livro = sanitizeLivro((raw as Record<string, unknown>)[p]);
    if (Object.keys(livro).length) out[p] = livro;
  }
  return out;
}

/** Junta dois conteúdos; em dia repetido, vale o `novo`. */
export function mesclarConteudo(base: Conteudo, novo: Conteudo): Conteudo {
  const out: Conteudo = {};
  for (const p of PUBLICOS) {
    const livro = { ...(base[p] ?? {}), ...(novo[p] ?? {}) };
    if (Object.keys(livro).length) out[p] = livro;
  }
  return ordenar(out);
}

function ordenar(c: Conteudo): Conteudo {
  const out: Conteudo = {};
  for (const p of PUBLICOS) {
    const livro = c[p];
    if (!livro || !Object.keys(livro).length) continue;
    out[p] = Object.fromEntries(Object.keys(livro).sort().map((k) => [k, livro[k]]));
  }
  return out;
}

export type ResultadoPacote =
  | {
      ok: true;
      conteudo: Conteudo;
      total: number;
      porPublico: Partial<Record<Publico, number>>;
      ignorados: number;
      gist?: string;
    }
  | { ok: false; erro: string };

/** Valida o texto de um arquivo de pacote. Não altera nada. */
export function validarPacote(texto: string): ResultadoPacote {
  let raw: unknown;
  try {
    raw = JSON.parse(texto);
  } catch {
    return { ok: false, erro: 'O arquivo não é um JSON válido.' };
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, erro: 'Formato não reconhecido.' };
  }
  const o = raw as Record<string, unknown>;
  if (o.tipo !== PACOTE_TIPO) {
    return { ok: false, erro: 'Este arquivo não é um pacote de devocionais (é um backup?).' };
  }
  if (typeof o.versao !== 'number') return { ok: false, erro: 'Pacote sem versão.' };
  if (o.versao > PACOTE_VERSAO) return { ok: false, erro: 'Pacote criado por uma versão mais nova do editor.' };
  if (!o.conteudo || typeof o.conteudo !== 'object' || Array.isArray(o.conteudo)) {
    return { ok: false, erro: 'Pacote sem devocionais.' };
  }
  let recebidos = 0;
  for (const livro of Object.values(o.conteudo as Record<string, unknown>)) {
    if (livro && typeof livro === 'object' && !Array.isArray(livro)) recebidos += Object.keys(livro).length;
  }
  const conteudo = conteudoValido(o.conteudo);
  const { total, porPublico } = contar(conteudo);
  if (!total) return { ok: false, erro: 'Nenhum devocional válido no arquivo.' };
  const online = o.online as { gist?: unknown } | undefined;
  const gist = online && typeof online.gist === 'string' && /^[0-9a-f]{20,40}$/.test(online.gist) ? online.gist : undefined;
  return { ok: true, conteudo, total, porPublico, ignorados: recebidos - total, ...(gist ? { gist } : {}) };
}
