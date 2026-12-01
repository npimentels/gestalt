import { isValidMMDD, mmdd, type ISODate } from './dates';
import type { Publico } from './reading';

export interface Devocional {
  categoria: string;
  titulo: string;
  versiculo: string;
  referencia: string;
  texto: string;
}

export type Livro = Record<string, Devocional>;

const loaders: Record<Publico, () => Promise<{ default: unknown }>> = {
  adulto: () => import('../data/adulto.json'),
  jovem: () => import('../data/jovem.json'),
  mulher: () => import('../data/mulher.json'),
};

const cache = new Map<Publico, Livro>();

function isDevocional(v: unknown): v is Devocional {
  if (!v || typeof v !== 'object') return false;
  const o = v as Record<string, unknown>;
  return ['categoria', 'titulo', 'versiculo', 'referencia', 'texto'].every(
    (k) => typeof o[k] === 'string' && (o[k] as string).trim() !== '',
  );
}

/** Filtra entradas inválidas para nunca quebrar a UI. */
export function sanitizeLivro(raw: unknown): Livro {
  const out: Livro = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (isValidMMDD(k) && isDevocional(v)) out[k] = v;
  }
  return out;
}

export async function carregarLivro(publico: Publico): Promise<Livro> {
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

export function paragrafos(texto: string): string[] {
  return texto
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/**
 * Envolve o versículo em aspas “ ”. Aspas que já existem dentro dele
 * viram aspas simples ‘ ’ (convenção do português para citação dentro de citação).
 */
export function citar(versiculo: string): string {
  let abre = true;
  const interno = versiculo
    .trim()
    .replace(/[“]/g, '‘')
    .replace(/[”]/g, '’')
    .replace(/"/g, () => ((abre = !abre) ? '’' : '‘'));
  return `“${interno}”`;
}
