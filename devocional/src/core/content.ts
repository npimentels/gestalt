import { mmdd, type ISODate } from './dates';
import { sanitizeLivro, type Devocional, type Livro } from './formato';
import type { Conteudo } from './pacote';
import type { Publico } from './reading';

export { citar, paragrafos, sanitizeLivro, type Devocional, type Livro } from './formato';

const loaders: Record<Publico, () => Promise<{ default: unknown }>> = {
  adulto: () => import('../data/adulto.json'),
  jovem: () => import('../data/jovem.json'),
  mulher: () => import('../data/mulher.json'),
};

const cache = new Map<Publico, Livro>();

/** Devocionais importados pelo usuário (Menu → Importar devocionais). */
let importados: Conteudo = {};

/** Devocionais baixados do site da CPB (ver cpb-sync.ts). */
let cpb: Conteudo = {};

/** Define os devocionais importados; eles valem por cima dos que vêm no app. */
export function definirImportados(c: Conteudo) {
  importados = c;
}

export function definirCpb(c: Conteudo) {
  cpb = c;
}

/**
 * Livro de um público, em camadas (a de cima vale no mesmo dia):
 * editor (importados) > site da CPB > devocionais que vêm no app.
 */
export async function carregarLivro(publico: Publico): Promise<Livro> {
  const base = await carregarEmbutido(publico);
  const site = cpb[publico];
  const extra = importados[publico];
  return site || extra ? { ...base, ...site, ...extra } : base;
}

/** De onde veio o devocional do dia (para mostrar o crédito da CPB na leitura). */
export function origemDoDia(publico: Publico, data: ISODate): 'editor' | 'cpb' | 'app' {
  const k = mmdd(data);
  if (importados[publico]?.[k]) return 'editor';
  if (cpb[publico]?.[k]) return 'cpb';
  return 'app';
}

async function carregarEmbutido(publico: Publico): Promise<Livro> {
  const hit = cache.get(publico);
  if (hit) return hit;
  let livro: Livro = {};
  try {
    const mod = await loaders[publico]();
    livro = sanitizeLivro(mod.default);
  } catch {
    livro = {};
  }
  cache.set(publico, livro);
  return livro;
}

export function devocionalDoDia(livro: Livro, data: ISODate): Devocional | null {
  return livro[mmdd(data)] ?? null;
}
