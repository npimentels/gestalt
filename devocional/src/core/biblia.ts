import indice from '../data/biblia/index.json';
import { isValidISO, type ISODate } from './dates';

/** Livro da Bíblia (índice estático, pequeno). */
export interface LivroBiblia {
  id: string; // "JHN"
  nome: string; // "João"
  abrev: string; // "Jo"
  t: 'AT' | 'NT';
  caps: number; // quantidade de capítulos
}

export interface TextoLivro {
  /** caps[c-1][v-1] = texto do versículo */
  caps: string[][];
  /** Títulos de salmos etc. por capítulo ("23" → "Salmo de Davi:") */
  titulos: Record<string, string>;
}

export const LIVROS = indice as LivroBiblia[];
const porId = new Map(LIVROS.map((l) => [l.id, l]));
export const livroPorId = (id: string) => porId.get(id) ?? null;

export const CREDITO_BIBLIA =
  'Bíblia Livre (BLIVRE) © 2018 Diego Santos, Mario Sérgio e Marco Teles — licença CC BY 3.0 BR. Notas de rodapé não incluídas.';

// ---------- carregamento (um arquivo por livro, sob demanda) ----------
const loaders = import.meta.glob<{ default: TextoLivro }>('../data/biblia/livros/*.json');
const cache = new Map<string, TextoLivro>();

export async function carregarTextoLivro(id: string): Promise<TextoLivro | null> {
  const hit = cache.get(id);
  if (hit) return hit;
  const loader = loaders[`../data/biblia/livros/${id}.json`];
  if (!loader) return null;
  const mod = await loader();
  cache.set(id, mod.default);
  return mod.default;
}

// ---------- posições e referências ----------
export interface PosBiblia {
  livro: string;
  cap: number;
  /** versículo em que a leitura parou (primeiro visível na tela) */
  verso?: number;
  /** dia da última leitura */
  em?: ISODate;
}
export function posValida(p: unknown): p is PosBiblia {
  if (!p || typeof p !== 'object') return false;
  const o = p as Record<string, unknown>;
  const l = typeof o.livro === 'string' ? livroPorId(o.livro) : null;
  if (!l || !Number.isInteger(o.cap) || (o.cap as number) < 1 || (o.cap as number) > l.caps) return false;
  if (o.verso !== undefined && (!Number.isInteger(o.verso) || (o.verso as number) < 1)) return false;
  if (o.em !== undefined && !isValidISO(o.em)) return false;
  return true;
}

/**
 * Agrupa os versículos de um capítulo em parágrafos para a leitura corrida.
 * A Bíblia Livre não marca parágrafos: um novo começa depois de um versículo que fecha
 * a frase (. ! ? ou aspas/parênteses depois deles) quando o parágrafo já tem `alvo`
 * caracteres; passando de `max`, quebra em qualquer versículo. Um resto curto no fim
 * se junta ao parágrafo anterior. Retorna os números dos versículos (versículos vazios ficam de fora).
 */
export function paragrafosDoCapitulo(versos: string[], alvo = 480, max = 900): number[][] {
  const pars: number[][] = [];
  let atual: number[] = [];
  let tam = 0;
  versos.forEach((t, i) => {
    if (!t) return;
    atual.push(i + 1);
    tam += t.length;
    const fimDeFrase = /[.!?][”’"')\]]*$/.test(t.trim());
    if ((tam >= alvo && fimDeFrase) || tam >= max) {
      pars.push(atual);
      atual = [];
      tam = 0;
    }
  });
  if (atual.length) {
    const curto = atual.reduce((n, v) => n + versos[v - 1].length, 0) < 140;
    if (curto && pars.length) pars[pars.length - 1].push(...atual);
    else pars.push(atual);
  }
  return pars;
}

export function vizinho(livro: string, cap: number, delta: -1 | 1): PosBiblia | null {
  const i = LIVROS.findIndex((l) => l.id === livro);
  if (i < 0) return null;
  const c = cap + delta;
  if (c >= 1 && c <= LIVROS[i].caps) return { livro, cap: c };
  const j = i + delta;
  if (j < 0 || j >= LIVROS.length) return null;
  return { livro: LIVROS[j].id, cap: delta === 1 ? 1 : LIVROS[j].caps };
}

/** Chave de um versículo: "JHN.3.16" */
export const chaveVerso = (livro: string, cap: number, v: number) => `${livro}.${cap}.${v}`;

const RE_CHAVE = /^([1-3A-Z]{3})\.(\d+)\.(\d+)$/;
export function lerChave(chave: string): { livro: string; cap: number; v: number } | null {
  const m = RE_CHAVE.exec(chave);
  if (!m || !livroPorId(m[1])) return null;
  return { livro: m[1], cap: Number(m[2]), v: Number(m[3]) };
}

/** Junta números em faixas: [16,17,18,20] → "16-18, 20" */
export function faixas(versos: number[]): string {
  const ord = [...new Set(versos)].sort((a, b) => a - b);
  const partes: string[] = [];
  for (let i = 0; i < ord.length; i++) {
    const ini = ord[i];
    while (i + 1 < ord.length && ord[i + 1] === ord[i] + 1) i++;
    partes.push(ini === ord[i] ? `${ini}` : `${ini}-${ord[i]}`);
  }
  return partes.join(', ');
}

/** "João 3:16-18, 20" (ou "João 3" sem versos) */
export function formatarRef(livro: string, cap: number, versos: number[] = []): string {
  const nome = livroPorId(livro)?.nome ?? livro;
  return versos.length ? `${nome} ${cap}:${faixas(versos)}` : `${nome} ${cap}`;
}

// ---------- grifos ----------
export const CORES_GRIFO = ['amarelo', 'verde', 'azul', 'rosa'] as const;
export type CorGrifo = (typeof CORES_GRIFO)[number];
export const NOME_COR: Record<CorGrifo, string> = {
  amarelo: 'Amarelo',
  verde: 'Verde',
  azul: 'Azul',
  rosa: 'Rosa',
};

export interface Grifo {
  cor: CorGrifo;
  /** quando foi grifado (ms desde 1970) — usado para ordenar a lista */
  em: number;
}
export type Grifos = Record<string, Grifo>;

export function grifoValido(chave: string, g: unknown): g is Grifo {
  if (!lerChave(chave) || !g || typeof g !== 'object') return false;
  const o = g as Record<string, unknown>;
  return CORES_GRIFO.includes(o.cor as CorGrifo) && typeof o.em === 'number' && Number.isFinite(o.em);
}

export function aplicarGrifo(grifos: Grifos, chaves: string[], cor: CorGrifo, agora = Date.now()): Grifos {
  const novo = { ...grifos };
  for (const k of chaves) novo[k] = { cor, em: agora };
  return novo;
}

export function removerGrifos(grifos: Grifos, chaves: string[]): Grifos {
  const novo = { ...grifos };
  for (const k of chaves) delete novo[k];
  return novo;
}

/** Capítulos de um livro que têm algum grifo. */
export function capitulosComGrifo(grifos: Grifos, livro: string): Set<number> {
  const s = new Set<number>();
  for (const k of Object.keys(grifos)) {
    const c = lerChave(k);
    if (c && c.livro === livro) s.add(c.cap);
  }
  return s;
}

export interface GrupoGrifo {
  livro: string;
  cap: number;
  versos: number[];
  cor: CorGrifo;
  em: number;
}

/**
 * Agrupa versículos seguidos do mesmo capítulo e mesma cor
 * (ex.: João 3:16 e 3:17 em amarelo → "João 3:16-17"). Mais recentes primeiro.
 */
export function agruparGrifos(grifos: Grifos): GrupoGrifo[] {
  const itens = Object.entries(grifos)
    .map(([k, g]) => ({ ...lerChave(k)!, ...g }))
    .filter((x) => x.livro)
    .sort((a, b) => {
      const ia = LIVROS.findIndex((l) => l.id === a.livro);
      const ib = LIVROS.findIndex((l) => l.id === b.livro);
      return ia - ib || a.cap - b.cap || a.v - b.v;
    });
  const grupos: GrupoGrifo[] = [];
  for (const it of itens) {
    const ult = grupos[grupos.length - 1];
    if (ult && ult.livro === it.livro && ult.cap === it.cap && ult.cor === it.cor && ult.versos[ult.versos.length - 1] === it.v - 1) {
      ult.versos.push(it.v);
      ult.em = Math.max(ult.em, it.em);
    } else {
      grupos.push({ livro: it.livro, cap: it.cap, versos: [it.v], cor: it.cor, em: it.em });
    }
  }
  return grupos.sort((a, b) => b.em - a.em);
}

// ---------- comentários em versículos ----------
export const NOTA_VERSO_MAX = 4000;

/** Comentário sobre os versículos v (da chave) até `ate`, no mesmo capítulo. */
export interface NotaVerso {
  texto: string;
  ate: number;
  em: number;
}
/** chave do primeiro versículo ("JHN.3.16") → comentário */
export type NotasBiblia = Record<string, NotaVerso>;

export function notaVersoValida(chave: string, n: unknown): n is NotaVerso {
  const c = lerChave(chave);
  if (!c || !n || typeof n !== 'object') return false;
  const o = n as Record<string, unknown>;
  return (
    typeof o.texto === 'string' && !!o.texto.trim() && o.texto.length <= NOTA_VERSO_MAX &&
    Number.isInteger(o.ate) && (o.ate as number) >= c.v && (o.ate as number) <= c.v + 200 &&
    typeof o.em === 'number' && Number.isFinite(o.em)
  );
}

export function limparNotasBiblia(raw: unknown): NotasBiblia {
  const r: NotasBiblia = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return r;
  for (const [k, n] of Object.entries(raw as Record<string, unknown>)) if (notaVersoValida(k, n)) r[k] = n;
  return r;
}

/** Comentários do capítulo, ordenados: [versículo inicial, comentário]. */
export function notasDoCapitulo(notas: NotasBiblia, livro: string, cap: number): [number, NotaVerso][] {
  const r: [number, NotaVerso][] = [];
  for (const [k, n] of Object.entries(notas)) {
    const c = lerChave(k);
    if (c && c.livro === livro && c.cap === cap) r.push([c.v, n]);
  }
  return r.sort((a, b) => a[0] - b[0]);
}

/** O comentário que toca algum dos versículos escolhidos (o primeiro, se houver mais de um). */
export function notaDosVersos(notas: NotasBiblia, livro: string, cap: number, versos: number[]): { chave: string; nota: NotaVerso } | null {
  if (!versos.length) return null;
  const a = Math.min(...versos);
  const b = Math.max(...versos);
  for (const [v, n] of notasDoCapitulo(notas, livro, cap)) {
    if (v <= b && n.ate >= a) return { chave: chaveVerso(livro, cap, v), nota: n };
  }
  return null;
}

/**
 * Comenta os versículos escolhidos. Se já existir comentário sobre eles, ele é trocado
 * (e passa a valer para a faixa toda). Texto vazio apaga.
 */
export function comentarVersos(notas: NotasBiblia, livro: string, cap: number, versos: number[], texto: string, agora = Date.now()): NotasBiblia {
  if (!versos.length) return notas;
  const novo = { ...notas };
  let a = Math.min(...versos);
  let b = Math.max(...versos);
  const existente = notaDosVersos(notas, livro, cap, versos);
  if (existente) {
    delete novo[existente.chave];
    a = Math.min(a, lerChave(existente.chave)!.v);
    b = Math.max(b, existente.nota.ate);
  }
  const t = texto.replace(/\r\n?/g, '\n').trim().slice(0, NOTA_VERSO_MAX);
  if (t) novo[chaveVerso(livro, cap, a)] = { texto: t, ate: b, em: agora };
  return novo;
}

export interface NotaListada {
  livro: string;
  cap: number;
  de: number;
  ate: number;
  texto: string;
  em: number;
}

/** Todos os comentários, mais recentes primeiro (para "Meus grifos"). */
export function listarNotasBiblia(notas: NotasBiblia): NotaListada[] {
  return Object.entries(notas)
    .map(([k, n]) => {
      const c = lerChave(k)!;
      return { livro: c.livro, cap: c.cap, de: c.v, ate: n.ate, texto: n.texto, em: n.em };
    })
    .sort((x, y) => y.em - x.em);
}

/** Texto para copiar: versos com números + referência. */
export function textoParaCopiar(livro: string, cap: number, versos: number[], texto: TextoLivro): string {
  const ord = [...new Set(versos)].sort((a, b) => a - b);
  const corpo =
    ord.length === 1
      ? texto.caps[cap - 1]?.[ord[0] - 1] ?? ''
      : ord.map((v) => `${v} ${texto.caps[cap - 1]?.[v - 1] ?? ''}`).join(' ');
  return `“${corpo}”\n${formatarRef(livro, cap, ord)} (Bíblia Livre)`;
}
