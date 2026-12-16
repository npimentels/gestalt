/**
 * Escola Sabatina: formato das lições (API pública do Sabbath School / Adventech),
 * regras de "lição de hoje", referências bíblicas e registro de estudos.
 * Só funções puras aqui; a busca e o cache ficam em `licao-fonte.ts`.
 */
import { isValidISO, type ISODate } from './dates';

export type Edicao = 'adultos' | 'jovens';
export const EDICOES: Edicao[] = ['adultos', 'jovens'];
export const EDICAO_LABEL: Record<Edicao, string> = { adultos: 'Adultos', jovens: 'Jovens' };
export const EDICAO_GRUPO: Record<Edicao, string> = { adultos: 'Lição Adultos', jovens: 'Lição Jovens' };

export interface Trimestre {
  id: string; // "2026-04" (adultos) | "2026-04-cq" (jovens)
  titulo: string;
  periodo: string; // "Outubro · Novembro · Dezembro 2026"
  inicio: ISODate;
  fim: ISODate;
  capa: string;
  cor: string;
}

export interface LicaoResumo {
  id: string; // "01".."14"
  titulo: string;
  inicio: ISODate;
  fim: ISODate;
  capa?: string;
}

export interface TrimestreCompleto {
  trimestre: Trimestre;
  licoes: LicaoResumo[];
}

export interface DiaResumo {
  id: string; // "01".."07" | "teacher-comments"
  titulo: string;
  data: ISODate | null;
}

export interface LicaoCompleta {
  licao: LicaoResumo;
  dias: DiaResumo[];
}

export interface LeituraDia {
  id: string;
  titulo: string;
  data: ISODate | null;
  /** HTML como veio da API (é limpo na hora de mostrar). */
  html: string;
  /** chave do atributo `verse` → títulos dos trechos ("Atos 2:1-21") */
  refs: Record<string, string[]>;
}

const ID_SEGURO = /^[\w-]{1,40}$/;
export const idSeguro = (s: unknown): s is string => typeof s === 'string' && ID_SEGURO.test(s);

/** "26/09/2026" → "2026-09-26" (null se inválida). */
export function dataDaApi(s: unknown): ISODate | null {
  if (typeof s !== 'string') return null;
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s.trim());
  if (!m) return null;
  const iso = `${m[3]}-${m[2]}-${m[1]}`;
  return isValidISO(iso) ? iso : null;
}

/** Edição a que o trimestre pertence pelo id (a "Edição de Portugal" e outras ficam de fora). */
export function edicaoDoId(id: string): Edicao | null {
  if (/^\d{4}-\d{2}$/.test(id)) return 'adultos';
  if (/^\d{4}-\d{2}-cq$/.test(id)) return 'jovens';
  return null;
}

const txt = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const url = (v: unknown) => (typeof v === 'string' && /^https:\/\//.test(v) ? v : '');
const cor = (v: unknown) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : '#b26a29');

export function lerTrimestre(o: unknown): Trimestre | null {
  if (!o || typeof o !== 'object') return null;
  const q = o as Record<string, unknown>;
  const inicio = dataDaApi(q.start_date);
  const fim = dataDaApi(q.end_date);
  if (!idSeguro(q.id) || !inicio || !fim || !txt(q.title)) return null;
  return { id: q.id, titulo: txt(q.title), periodo: txt(q.human_date), inicio, fim, capa: url(q.cover), cor: cor(q.color_primary) };
}

/** Lista de trimestres da API → só os de Adultos e Jovens, do mais novo para o mais antigo. */
export function lerListaTrimestres(raw: unknown): Trimestre[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map(lerTrimestre)
    .filter((t): t is Trimestre => !!t && !!edicaoDoId(t.id))
    .sort((a, b) => (a.inicio < b.inicio ? 1 : a.inicio > b.inicio ? -1 : 0));
}

export function lerTrimestreCompleto(raw: unknown): TrimestreCompleto | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const trimestre = lerTrimestre(o.quarterly);
  if (!trimestre || !Array.isArray(o.lessons)) return null;
  const licoes: LicaoResumo[] = [];
  for (const l of o.lessons as Record<string, unknown>[]) {
    const inicio = dataDaApi(l?.start_date);
    const fim = dataDaApi(l?.end_date);
    if (!l || !idSeguro(l.id) || !inicio || !fim) continue;
    licoes.push({ id: l.id, titulo: txt(l.title) || `Lição ${l.id}`, inicio, fim, capa: url(l.cover) || undefined });
  }
  return licoes.length ? { trimestre, licoes } : null;
}

export function lerLicaoCompleta(raw: unknown): LicaoCompleta | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const l = o.lesson as Record<string, unknown> | undefined;
  const inicio = dataDaApi(l?.start_date);
  const fim = dataDaApi(l?.end_date);
  if (!l || !idSeguro(l.id) || !inicio || !fim || !Array.isArray(o.days)) return null;
  const dias: DiaResumo[] = [];
  for (const d of o.days as Record<string, unknown>[]) {
    if (!d || !idSeguro(d.id)) continue;
    dias.push({ id: d.id, titulo: txt(d.title) || 'Estudo', data: d.id === 'teacher-comments' ? null : dataDaApi(d.date) });
  }
  return {
    licao: { id: l.id, titulo: txt(l.title) || `Lição ${l.id}`, inicio, fim, capa: url(l.cover) || undefined },
    dias,
  };
}

/** Leitura de um dia: guarda só o texto e os títulos das referências (as traduções bíblicas da API não são usadas). */
export function lerLeituraDia(raw: unknown): LeituraDia | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  if (!idSeguro(o.id) || typeof o.content !== 'string') return null;
  const refs: Record<string, string[]> = {};
  const biblias = Array.isArray(o.bible) ? (o.bible as Record<string, unknown>[]) : [];
  for (const b of biblias) {
    const versos = b?.verses;
    if (!versos || typeof versos !== 'object') continue;
    for (const [k, v] of Object.entries(versos as Record<string, unknown>)) {
      if (refs[k] || typeof v !== 'string') continue;
      const titulos = [...v.matchAll(/<h2>([^<]{1,80})<\/h2>/g)].map((m) => m[1].trim());
      if (titulos.length) refs[k] = titulos;
    }
  }
  return {
    id: o.id,
    titulo: txt(o.title) || 'Estudo',
    data: o.id === 'teacher-comments' ? null : dataDaApi(o.date),
    html: o.content,
    refs,
  };
}

/** Trimestre da edição que está valendo hoje; se o próximo ainda não saiu, o mais recente. */
export function trimestreDeHoje(lista: Trimestre[], edicao: Edicao, hoje: ISODate): Trimestre | null {
  const da = lista.filter((t) => edicaoDoId(t.id) === edicao);
  return da.find((t) => t.inicio <= hoje && hoje <= t.fim) ?? da.find((t) => t.inicio <= hoje) ?? da[da.length - 1] ?? null;
}

export function licaoDeHoje(licoes: LicaoResumo[], hoje: ISODate): LicaoResumo | null {
  return licoes.find((l) => l.inicio <= hoje && hoje <= l.fim) ?? null;
}

/** Os 7 dias de estudo (sábado a sexta), sem o Auxiliar. */
export const diasDeEstudo = (dias: DiaResumo[]) => dias.filter((d) => d.data);

export const ehAuxiliar = (d: { id: string }) => d.id === 'teacher-comments';

/* ------------------------------------------------------------------ */
/* Referências bíblicas                                                */
/* ------------------------------------------------------------------ */

/** Abreviações OSIS usadas pela API → ids do nosso índice da Bíblia. */
const OSIS: Record<string, string> = {
  Gen: 'GEN', Exod: 'EXO', Lev: 'LEV', Num: 'NUM', Deut: 'DEU', Josh: 'JOS', Judg: 'JDG', Ruth: 'RUT',
  '1Sam': '1SA', '2Sam': '2SA', '1Kgs': '1KI', '2Kgs': '2KI', '1Chr': '1CH', '2Chr': '2CH', Ezra: 'EZR',
  Neh: 'NEH', Esth: 'EST', Job: 'JOB', Ps: 'PSA', Prov: 'PRO', Eccl: 'ECC', Song: 'SNG', Isa: 'ISA',
  Jer: 'JER', Lam: 'LAM', Ezek: 'EZK', Dan: 'DAN', Hos: 'HOS', Joel: 'JOL', Amos: 'AMO', Obad: 'OBA',
  Jonah: 'JON', Mic: 'MIC', Nah: 'NAM', Hab: 'HAB', Zeph: 'ZEP', Hag: 'HAG', Zech: 'ZEC', Mal: 'MAL',
  Matt: 'MAT', Mark: 'MRK', Luke: 'LUK', John: 'JHN', Acts: 'ACT', Rom: 'ROM', '1Cor': '1CO', '2Cor': '2CO',
  Gal: 'GAL', Eph: 'EPH', Phil: 'PHP', Col: 'COL', '1Thess': '1TH', '2Thess': '2TH', '1Tim': '1TI',
  '2Tim': '2TI', Titus: 'TIT', Phlm: 'PHM', Heb: 'HEB', Jas: 'JAS', '1Pet': '1PE', '2Pet': '2PE',
  '1John': '1JN', '2John': '2JN', '3John': '3JN', Jude: 'JUD', Rev: 'REV',
};

/** Trecho bíblico: do versículo (cap, v1) até (cap2, v2). Sem versículo = capítulo inteiro. */
export interface Trecho {
  livro: string;
  cap: number;
  v1?: number;
  cap2?: number;
  v2?: number;
}

/** Validação do trecho contra a Bíblia do app (quantos capítulos o livro tem e quantos versículos cada um). */
export type Conferir = (livro: string, cap: number, v?: number) => boolean;

const livroDe = (item: string): { livro: string; num: string } | null => {
  const m = /^(\d?[A-Za-z]+)(\d+)$/.exec(item.trim());
  if (!m || !OSIS[m[1]]) return null;
  return { livro: OSIS[m[1]], num: m[2] };
};

/** Livros (ids do app) citados numa chave de versículo. */
export function livrosDaChave(chave: string): string[] {
  const ids = new Set<string>();
  for (const m of chave.matchAll(/(\d?[A-Za-z]+)\d/g)) if (OSIS[m[1]]) ids.add(OSIS[m[1]]);
  return [...ids];
}

/** "Atos 2:1-21" (título que a API dá) → números. */
function numerosDoTitulo(t: string): { cap: number; v1?: number; cap2?: number; v2?: number } | null {
  const m = /(\d+)(?::(\d+)(?:\s*[-–]\s*(\d+)(?::(\d+))?)?)?\s*$/.exec(t);
  if (!m) return null;
  const cap = Number(m[1]);
  if (!m[2]) return { cap };
  const v1 = Number(m[2]);
  if (!m[3]) return { cap, v1 };
  if (m[4]) return { cap, v1, cap2: Number(m[3]), v2: Number(m[4]) };
  return { cap, v1, cap2: cap, v2: Number(m[3]) };
}

/** Sem título: tenta separar "221" em capítulo e versículo usando a Bíblia do app. */
function adivinhar(livro: string, num: string, ok: Conferir): { cap: number; v?: number } | null {
  if (ok(livro, Number(num)) && num.length <= 2) {
    // "Rev12" sozinho costuma ser o capítulo inteiro
    return { cap: Number(num) };
  }
  for (let i = 1; i < num.length; i++) {
    const cap = Number(num.slice(0, i));
    const v = Number(num.slice(i));
    if (num[i] !== '0' && ok(livro, cap, v)) return { cap, v };
  }
  return ok(livro, Number(num)) ? { cap: Number(num) } : null;
}

/**
 * Converte a chave do link (`verse="Acts21-Acts221,Rev1217"`) nos trechos da nossa Bíblia.
 * Os títulos da API ("Atos 2:1-21") desfazem a ambiguidade de "Acts221" (2:21 ou 22:1?).
 */
export function trechosDaChave(chave: string, titulos: string[] | undefined, ok: Conferir): Trecho[] {
  const itens = chave.split(',').map((s) => s.trim()).filter(Boolean);
  const out: Trecho[] = [];
  itens.forEach((item, i) => {
    const [a, b] = item.split('-');
    const ini = livroDe(a);
    if (!ini) return;
    const fim = b ? livroDe(b) : null;
    const t = titulos && titulos.length === itens.length ? numerosDoTitulo(titulos[i]) : null;
    let trecho: Trecho | null = null;
    if (t) trecho = { livro: ini.livro, ...t };
    else {
      const p = adivinhar(ini.livro, ini.num, ok);
      if (p) {
        trecho = { livro: ini.livro, cap: p.cap, v1: p.v };
        if (fim && fim.livro === ini.livro && p.v) {
          const q = adivinhar(fim.livro, fim.num, ok);
          if (q?.v) {
            trecho.cap2 = q.cap;
            trecho.v2 = q.v;
          }
        }
      }
    }
    if (!trecho || !ok(trecho.livro, trecho.cap, trecho.v1)) return;
    if (trecho.cap2 !== undefined && (trecho.cap2 < trecho.cap || !ok(trecho.livro, trecho.cap2, trecho.v2))) {
      delete trecho.cap2;
      delete trecho.v2;
    }
    if (trecho.cap2 === trecho.cap && trecho.v2 !== undefined && trecho.v1 !== undefined && trecho.v2 <= trecho.v1) {
      delete trecho.cap2;
      delete trecho.v2;
    }
    out.push(trecho);
  });
  return out;
}

/* ------------------------------------------------------------------ */
/* Estudos (dias marcados como estudados)                              */
/* ------------------------------------------------------------------ */

export interface RegistroEstudo {
  /** Dia da lição (a data do estudo no trimestre). */
  data: ISODate;
  /** Dia em que foi marcado (relógio real). */
  em: ISODate;
}

/** "2026-04/12/05" → registro */
export type Estudos = Record<string, RegistroEstudo>;

export const chaveEstudo = (q: string, l: string, d: string) => `${q}/${l}/${d}`;

export function estudosValidos(raw: unknown): Estudos {
  const out: Estudos = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [k, r] of Object.entries(raw as Record<string, unknown>)) {
    const reg = r as Record<string, unknown> | null;
    const partes = k.split('/');
    if (partes.length !== 3 || !partes.every(idSeguro)) continue;
    if (!reg || !isValidISO(reg.data) || !isValidISO(reg.em)) continue;
    out[k] = { data: reg.data, em: reg.em };
  }
  return out;
}

/**
 * Marca um dia da lição como estudado. Só dias que já chegaram; a primeira marcação vale.
 * Retorna o mesmo objeto se nada mudou.
 */
export function marcarEstudo(estudos: Estudos, chave: string, data: ISODate, hoje: ISODate): Estudos {
  if (data > hoje || estudos[chave]) return estudos;
  return { ...estudos, [chave]: { data, em: hoje } };
}

/** Dias (datas) em que a lição foi estudada no próprio dia. */
export function diasEstudadosNoPrazo(estudos: Estudos): Set<ISODate> {
  const s = new Set<ISODate>();
  for (const r of Object.values(estudos)) if (r.em <= r.data) s.add(r.data);
  return s;
}

/** Algum estudo da lição feito para o dia `d` (no prazo ou depois)? */
export function diasEstudados(estudos: Estudos): Set<ISODate> {
  return new Set(Object.values(estudos).map((r) => r.data));
}

/** Quantos dos dias de estudo da lição foram marcados. */
export function progressoLicao(estudos: Estudos, q: string, l: string, dias: DiaResumo[]): number {
  return diasDeEstudo(dias).filter((d) => estudos[chaveEstudo(q, l, d.id)]).length;
}
