/**
 * Formato de um devocional: tipos, validação e regras de texto.
 * Módulo puro, sem dependências do app (só de `dates`): também é usado pelo
 * Devocional Editor (../../editor), para os dois apps nunca divergirem.
 */
import { isValidMMDD } from './dates';

export interface Devocional {
  categoria: string;
  titulo: string;
  versiculo: string;
  referencia: string;
  texto: string;
}

/** Devocionais de um público, por dia do ano ("MM-DD"). */
export type Livro = Record<string, Devocional>;

export const CAMPOS_DEVOCIONAL = ['categoria', 'titulo', 'versiculo', 'referencia', 'texto'] as const;

export function isDevocional(v: unknown): v is Devocional {
  if (!v || typeof v !== 'object') return false;
  const o = v as Record<string, unknown>;
  return CAMPOS_DEVOCIONAL.every((k) => typeof o[k] === 'string' && (o[k] as string).trim() !== '');
}

/** Filtra entradas inválidas para nunca quebrar a UI. */
export function sanitizeLivro(raw: unknown): Livro {
  const out: Livro = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (isValidMMDD(k) && isDevocional(v)) {
      out[k] = {
        categoria: v.categoria.trim(),
        titulo: v.titulo.trim(),
        versiculo: v.versiculo.trim(),
        referencia: v.referencia.trim(),
        texto: v.texto.trim(),
      };
    }
  }
  return out;
}

/** Parágrafos do texto: separados por uma linha em branco. */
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
