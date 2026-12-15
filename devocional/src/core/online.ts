/**
 * Devocionais online: o Devocional Editor publica num Gist secreto do GitHub e o app baixa sozinho.
 * Módulo puro (sem rede), compartilhado com o editor.
 *
 * No Gist há um arquivo por público e mês (`devocionais-adulto-12.json`), cada um um Pacote normal,
 * para continuar leve mesmo com o ano inteiro.
 */
import { contar, mesclarConteudo, montarPacote, validarPacote, type Conteudo } from './pacote';
import { PUBLICOS } from './reading';

export const GIST_DESCRICAO = 'Devocional · devocionais publicados pelo Devocional Editor (não apague)';

/** Id de um Gist (hex). Aceita também o link inteiro do Gist. */
export function extrairGist(texto: string): string | null {
  const t = texto.trim();
  const m = /(?:gist\.github\.com\/(?:[\w-]+\/)?)?([0-9a-f]{20,40})\/?$/i.exec(t);
  return m ? m[1].toLowerCase() : null;
}

export const ehGist = (id: unknown): id is string => typeof id === 'string' && /^[0-9a-f]{20,40}$/.test(id);

export const nomeArquivoOnline = (publico: string, mes: string) => `devocionais-${publico}-${mes}.json`;
const ARQUIVO = /^devocionais-([a-z]+)-(\d{2})\.json$/;

/** Divide o conteúdo em arquivos de público + mês (cada um é um Pacote em JSON). */
export function dividirConteudo(c: Conteudo, agora = new Date()): Record<string, string> {
  const grupos = new Map<string, Conteudo>();
  for (const p of PUBLICOS) {
    for (const [mmdd, dev] of Object.entries(c[p] ?? {})) {
      const nome = nomeArquivoOnline(p, mmdd.slice(0, 2));
      const g = grupos.get(nome) ?? {};
      (g[p] ??= {})[mmdd] = dev;
      grupos.set(nome, g);
    }
  }
  const out: Record<string, string> = {};
  for (const nome of [...grupos.keys()].sort()) out[nome] = JSON.stringify(montarPacote(grupos.get(nome)!, agora), null, 1);
  return out;
}

/** Junta os arquivos do Gist num conteúdo só (arquivos estranhos ou inválidos são ignorados). */
export function juntarArquivos(arquivos: Record<string, string>): Conteudo {
  let c: Conteudo = {};
  for (const nome of Object.keys(arquivos).sort()) {
    if (!ARQUIVO.test(nome)) continue;
    const r = validarPacote(arquivos[nome]);
    if (r.ok) c = mesclarConteudo(c, r.conteudo);
  }
  return c;
}

/** Quantos devocionais de `novo` não existem em `base` ou estão diferentes. */
export function contarNovidades(base: Conteudo, novo: Conteudo): number {
  let n = 0;
  for (const p of PUBLICOS) {
    for (const [k, dev] of Object.entries(novo[p] ?? {})) {
      if (JSON.stringify(base[p]?.[k]) !== JSON.stringify(dev)) n++;
    }
  }
  return n;
}

/** Arquivos que mudaram (ou são novos) em relação ao que já está no Gist. */
export function arquivosAlterados(antes: Record<string, string>, depois: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [nome, txt] of Object.entries(depois)) {
    const a = antes[nome];
    const mesmo = a != null && JSON.stringify(juntarArquivos({ [nome]: a })) === JSON.stringify(juntarArquivos({ [nome]: txt }));
    if (!mesmo) out[nome] = txt;
  }
  return out;
}

export const totalOnline = (c: Conteudo) => contar(c).total;

/** Link que o editor abre para conectar o app principal (mesmo celular). */
export const linkConectar = (gist: string) => `devocional://conectar?gist=${gist}`;

export function gistDoLink(url: string): string | null {
  const m = /^devocional:\/\/conectar\/?\?(?:.*&)?gist=([0-9a-f]{20,40})(?:&|$)/i.exec(url.trim());
  return m ? m[1].toLowerCase() : null;
}
