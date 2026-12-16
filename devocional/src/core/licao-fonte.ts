/**
 * Busca as lições na API pública do Sabbath School (Adventech) e guarda tudo no aparelho,
 * para a lição abrir sem internet. Ordem: o que está guardado aparece na hora; quando
 * convém, confere a API por trás e atualiza.
 */
import type { ISODate } from './dates';
import {
  lerLeituraDia,
  lerLicaoCompleta,
  lerListaTrimestres,
  lerTrimestreCompleto,
  idSeguro,
  type LeituraDia,
  type LicaoCompleta,
  type Trimestre,
  type TrimestreCompleto,
} from './licao';

export const API_LICAO = 'https://sabbath-school.adventech.io/api/v2/pt';

/* ------------------------------------------------------------------ */
/* Cache                                                               */
/* ------------------------------------------------------------------ */

export interface Guardado<T> {
  v: T;
  /** Quando foi baixado (ms). */
  em: number;
}

export interface CacheLicao {
  get<T>(chave: string): Promise<Guardado<T> | null>;
  set<T>(chave: string, v: T, em: number): Promise<void>;
}

export class CacheMemoria implements CacheLicao {
  dados = new Map<string, Guardado<unknown>>();
  async get<T>(chave: string) {
    return (this.dados.get(chave) as Guardado<T> | undefined) ?? null;
  }
  async set<T>(chave: string, v: T, em: number) {
    this.dados.set(chave, { v, em });
  }
}

/** IndexedDB do WebView: aguenta trimestres inteiros (o Preferences é para valores pequenos). */
export class CacheIndexedDB implements CacheLicao {
  private db: Promise<IDBDatabase> | null = null;
  private abrir(): Promise<IDBDatabase> {
    this.db ??= new Promise((ok, erro) => {
      const req = indexedDB.open('licoes', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('dados');
      req.onsuccess = () => ok(req.result);
      req.onerror = () => erro(req.error);
    });
    this.db.catch(() => (this.db = null));
    return this.db;
  }
  async get<T>(chave: string): Promise<Guardado<T> | null> {
    try {
      const db = await this.abrir();
      return await new Promise((ok) => {
        const req = db.transaction('dados').objectStore('dados').get(chave);
        req.onsuccess = () => ok((req.result as Guardado<T> | undefined) ?? null);
        req.onerror = () => ok(null);
      });
    } catch {
      return null;
    }
  }
  async set<T>(chave: string, v: T, em: number): Promise<void> {
    try {
      const db = await this.abrir();
      await new Promise<void>((ok) => {
        const tx = db.transaction('dados', 'readwrite');
        tx.objectStore('dados').put({ v, em } satisfies Guardado<T>, chave);
        tx.oncomplete = () => ok();
        tx.onerror = tx.onabort = () => ok();
      });
    } catch {
      /* sem espaço ou IndexedDB indisponível: segue só com a internet */
    }
  }
}

/* ------------------------------------------------------------------ */
/* Fonte                                                               */
/* ------------------------------------------------------------------ */

export class SemInternet extends Error {
  constructor() {
    super('Sem internet');
  }
}

const HORA = 3600_000;
/** Lista de trimestres: confere de novo depois disso (é assim que o trimestre novo aparece). */
const VALIDADE_LISTA = 6 * HORA;
/** Índices do trimestre/lição em andamento (correções raras). */
const VALIDADE_INDICE = 24 * HORA;

type Ler<T> = (raw: unknown) => T | null;

export class FonteLicao {
  private emAndamento = new Map<string, Promise<unknown>>();
  private atualizando = new Set<string>();
  /** Chamado quando uma atualização em segundo plano trouxe algo diferente do que estava guardado. */
  aoAtualizar: ((caminho: string) => void) | null = null;

  constructor(
    private cache: CacheLicao,
    private f: typeof fetch = (...a) => fetch(...a),
    private agora: () => number = Date.now,
  ) {}

  private async baixar<T>(caminho: string, ler: Ler<T>): Promise<T> {
    let resp: Response;
    try {
      resp = await this.f(`${API_LICAO}/${caminho}`, { cache: 'no-cache' });
    } catch {
      throw new SemInternet();
    }
    if (!resp.ok) throw new Error(`A lição não respondeu (${resp.status}).`);
    const v = ler(await resp.json());
    if (!v) throw new Error('Formato da lição não reconhecido.');
    await this.cache.set(caminho, v, this.agora());
    return v;
  }

  /**
   * Guardado se existir e estiver dentro da validade; senão baixa.
   * Sem internet, devolve o guardado mesmo vencido.
   */
  private obter<T>(caminho: string, ler: Ler<T>, validade = Infinity, forcar = false): Promise<T> {
    const atual = this.emAndamento.get(caminho) as Promise<T> | undefined;
    if (atual) return atual;
    const p = (async () => {
      const g = await this.cache.get<T>(caminho);
      if (g && !forcar && this.agora() - g.em < validade) return g.v;
      if (g && !forcar) {
        // vencido: mostra o guardado agora e confere a API por trás
        this.atualizarDepois(caminho, ler, g.v);
        return g.v;
      }
      try {
        return await this.baixar(caminho, ler);
      } catch (e) {
        if (g) return g.v;
        throw e;
      }
    })().finally(() => this.emAndamento.delete(caminho));
    this.emAndamento.set(caminho, p);
    return p;
  }

  private atualizarDepois<T>(caminho: string, ler: Ler<T>, antes: T) {
    if (this.atualizando.has(caminho)) return;
    this.atualizando.add(caminho);
    this.baixar(caminho, ler)
      .then((novo) => {
        if (JSON.stringify(novo) !== JSON.stringify(antes)) this.aoAtualizar?.(caminho);
      })
      .catch(() => {})
      .finally(() => this.atualizando.delete(caminho));
  }

  /** Só o que já está no aparelho (para desenhar a tela na hora). */
  async guardado<T>(caminho: string): Promise<T | null> {
    return (await this.cache.get<T>(caminho))?.v ?? null;
  }

  trimestres(forcar = false): Promise<Trimestre[]> {
    return this.obter('quarterlies/index.json', (r) => {
      const l = lerListaTrimestres(r);
      return l.length ? l : null;
    }, VALIDADE_LISTA, forcar);
  }

  trimestre(q: string, emAndamento = false): Promise<TrimestreCompleto> {
    if (!idSeguro(q)) return Promise.reject(new Error('Trimestre inválido.'));
    return this.obter(caminhoTrimestre(q), lerTrimestreCompleto, emAndamento ? VALIDADE_INDICE : Infinity);
  }

  licao(q: string, l: string, emAndamento = false): Promise<LicaoCompleta> {
    if (!idSeguro(q) || !idSeguro(l)) return Promise.reject(new Error('Lição inválida.'));
    return this.obter(caminhoLicao(q, l), lerLicaoCompleta, emAndamento ? VALIDADE_INDICE : Infinity);
  }

  dia(q: string, l: string, d: string): Promise<LeituraDia> {
    if (!idSeguro(q) || !idSeguro(l) || !idSeguro(d)) return Promise.reject(new Error('Estudo inválido.'));
    return this.obter(caminhoDia(q, l, d), lerLeituraDia);
  }

  /**
   * Baixa o trimestre inteiro (todas as lições e dias que ainda não estão no aparelho),
   * poucos de cada vez para não pesar. Retorna quantos textos baixou.
   */
  async baixarTrimestre(q: string, hoje: ISODate, aoAvancar?: (feitos: number, total: number) => void): Promise<number> {
    const tc = await this.trimestre(q, true);
    const emAndamento = (l: { inicio: ISODate; fim: ISODate }) => l.inicio <= hoje && hoje <= l.fim;
    const licoes = await rodarEmLotes(tc.licoes, 3, (l) => this.licao(q, l.id, emAndamento(l)).catch(() => null));
    const faltando: [string, string][] = [];
    for (const lc of licoes) {
      if (!lc) continue;
      for (const d of lc.dias) {
        if (!(await this.cache.get(caminhoDia(q, lc.licao.id, d.id)))) faltando.push([lc.licao.id, d.id]);
      }
    }
    let feitos = 0;
    aoAvancar?.(0, faltando.length);
    await rodarEmLotes(faltando, 4, async ([l, d]) => {
      await this.dia(q, l, d).catch(() => null);
      aoAvancar?.(++feitos, faltando.length);
    });
    return faltando.length;
  }
}

export const caminhoTrimestre = (q: string) => `quarterlies/${q}/index.json`;
export const caminhoLicao = (q: string, l: string) => `quarterlies/${q}/lessons/${l}/index.json`;
export const caminhoDia = (q: string, l: string, d: string) => `quarterlies/${q}/lessons/${l}/days/${d}/read/index.json`;

async function rodarEmLotes<T, R>(itens: T[], n: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(itens.length);
  let i = 0;
  const trabalhador = async () => {
    while (i < itens.length) {
      const k = i++;
      out[k] = await fn(itens[k]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(n, itens.length) }, trabalhador));
  return out;
}

let fonte: FonteLicao | null = null;
export const fonteLicao = () => (fonte ??= new FonteLicao(new CacheIndexedDB()));
export const definirFonteLicao = (f: FonteLicao) => {
  fonte = f;
};
