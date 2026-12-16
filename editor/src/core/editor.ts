/**
 * Estado do editor e fila de leitura das fotos.
 *
 * As fotos de um lote são lidas até 2 por vez, mas montadas sempre na ordem em que
 * foram tiradas: um devocional que passa de uma página para outra só é emendado quando
 * todas as fotos anteriores do lote já foram lidas. Tudo fica salvo a cada passo, então
 * fechar o app no meio não perde nada (ao abrir de novo, a fila continua).
 */
import { montarPacote, type Conteudo } from '../../../devocional/src/core/pacote';
import { PUBLICOS, PUBLICOS_ATIVOS } from '../../../devocional/src/core/reading';
import { apagarFoto, armazem, lerFotoBase64, salvarFoto, type Config } from './armazem';
import { CATEGORIAS_PADRAO } from './esquema';
import { ErroLeitura, lerFoto, type Uso } from './ia';
import { prepararFoto } from './imagem';
import { aplicarLeitura, pendencias } from './montagem';
import type { EstadoLote, ItemFila, Publico, Rascunho } from './tipos';

/** Fotos por vez ao escolher da galeria (um mês com 2 páginas por dia). */
export const MAX_FOTOS_POR_VEZ = 62;
const LEITURAS_SIMULTANEAS = 2;

export const estado = {
  config: { chave: '', publico: 'adulto', token: '', gist: '' } as Config,
  rascunhos: [] as Rascunho[],
  fila: [] as ItemFila[],
  lotes: {} as Record<string, EstadoLote>,
  gasto: { entrada: 0, saida: 0 } as Uso,
  /** Motivo de a fila estar parada (chave inválida, sem internet...). */
  pausa: '' as string,
  /** "Preparando fotos 3 de 31" enquanto as fotos são reduzidas e salvas. */
  preparando: '' as string,
};

type Ouvinte = () => void;
const ouvintes = new Set<Ouvinte>();
export const aoMudar = (fn: Ouvinte) => {
  ouvintes.add(fn);
  return () => ouvintes.delete(fn);
};
const avisar = () => ouvintes.forEach((fn) => fn());

const novoId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;

export async function carregar() {
  const [config, rascunhos, fila, lotes, gasto] = await Promise.all([
    armazem.config(),
    armazem.rascunhos(),
    armazem.fila(),
    armazem.lotes(),
    armazem.gasto(),
  ]);
  estado.config = {
    chave: config.chave ?? '',
    publico: PUBLICOS_ATIVOS.includes(config.publico) ? config.publico : 'adulto',
    token: config.token ?? '',
    gist: config.gist ?? '',
  };
  estado.rascunhos = rascunhos;
  // uma leitura interrompida (app fechado) volta para a fila
  estado.fila = fila.map((i) => (i.status === 'lendo' ? { ...i, status: 'esperando' } : i));
  estado.lotes = lotes;
  estado.gasto = gasto;
  void processar();
}

const salvarTudo = () =>
  Promise.all([
    armazem.salvarRascunhos(estado.rascunhos),
    armazem.salvarFila(estado.fila),
    armazem.salvarLotes(estado.lotes),
  ]);

// ---------- configurações ----------
export async function salvarConfig(c: Partial<Config>) {
  estado.config = { ...estado.config, ...c };
  await armazem.salvarConfig(estado.config);
  avisar();
}

export async function zerarGasto() {
  estado.gasto = { entrada: 0, saida: 0 };
  await armazem.salvarGasto(estado.gasto);
  avisar();
}

// ---------- fotos e fila ----------
/** Momento em que a foto foi tirada: pelo nome do arquivo da câmera (IMG_20261214_093012...) ou pela data do arquivo. */
export function momentoDaFoto(a: { lastModified: number; name: string }): number {
  const m = /(20\d{2})(\d{2})(\d{2})[_-]?(\d{2})(\d{2})(\d{2})/.exec(a.name);
  if (m) {
    const [, y, mo, d, h, mi, se] = m.map(Number);
    const t = new Date(y, mo - 1, d, h, mi, se).getTime();
    if (!Number.isNaN(t)) return t;
  }
  return a.lastModified;
}

/** Ordem de leitura: a ordem em que as fotos foram tiradas (empate: nome do arquivo). */
export function ordenarFotos<T extends { lastModified: number; name: string }>(arquivos: T[]): T[] {
  return [...arquivos].sort(
    (a, b) => momentoDaFoto(a) - momentoDaFoto(b) || a.name.localeCompare(b.name, 'pt-BR', { numeric: true }),
  );
}

export async function adicionarFotos(arquivos: File[]): Promise<{ aceitas: number; recusadas: string[] }> {
  const lote = novoId();
  const ordenadas = ordenarFotos(arquivos).slice(0, MAX_FOTOS_POR_VEZ);
  const recusadas: string[] = [];
  estado.lotes[lote] = { aberto: null, ultimaData: null };
  let ordem = 0;
  for (const [i, arq] of ordenadas.entries()) {
    estado.preparando = `Preparando fotos: ${i + 1} de ${ordenadas.length}`;
    avisar();
    try {
      const base64 = await prepararFoto(arq);
      const id = novoId();
      await salvarFoto(id, base64);
      estado.fila.push({ id, lote, ordem: ordem++, nome: arq.name, publico: estado.config.publico, status: 'esperando' });
      await armazem.salvarFila(estado.fila);
    } catch {
      recusadas.push(arq.name);
    }
  }
  estado.preparando = '';
  await armazem.salvarLotes(estado.lotes);
  avisar();
  void processar();
  return { aceitas: ordem, recusadas };
}

let rodando = 0;

/** Lê as fotos que estão esperando, até LEITURAS_SIMULTANEAS ao mesmo tempo. */
export async function processar() {
  while (!estado.pausa && estado.config.chave && rodando < LEITURAS_SIMULTANEAS) {
    const item = estado.fila.find((i) => i.status === 'esperando');
    if (!item) break;
    item.status = 'lendo';
    rodando++;
    avisar();
    void lerItem(item).finally(() => {
      rodando--;
      void processar();
    });
  }
}

function categoriasConhecidas(): string[] {
  const usadas = estado.rascunhos.map((r) => r.categoria.trim()).filter(Boolean);
  return [...new Set([...CATEGORIAS_PADRAO, ...usadas])].slice(0, 40);
}

async function lerItem(item: ItemFila) {
  const doLote = estado.fila.filter((i) => i.lote === item.lote);
  const total = Math.max(...doLote.map((i) => i.ordem)) + 1;
  try {
    const base64 = await lerFotoBase64(item.id);
    const { leitura, uso } = await lerFoto(estado.config.chave, base64, categoriasConhecidas(), { n: item.ordem + 1, total });
    estado.gasto = { entrada: estado.gasto.entrada + uso.entrada, saida: estado.gasto.saida + uso.saida };
    void armazem.salvarGasto(estado.gasto);
    item.status = 'pronta';
    item.leitura = leitura;
    delete item.erro;
    montar();
  } catch (e) {
    item.status = 'erro';
    item.erro = e instanceof Error ? e.message : 'Não foi possível ler esta foto.';
    if (e instanceof ErroLeitura && e.parar) estado.pausa = e.message;
  }
  await salvarTudo();
  avisar();
}

/** Monta, em ordem, as fotos já lidas de cada lote; para na primeira que ainda não está pronta. */
function montar() {
  const lotes = [...new Set(estado.fila.map((i) => i.lote))];
  for (const lote of lotes) {
    const itens = estado.fila.filter((i) => i.lote === lote).sort((a, b) => a.ordem - b.ordem);
    let m = { rascunhos: estado.rascunhos, lote: estado.lotes[lote] ?? { aberto: null, ultimaData: null } };
    for (const item of itens) {
      if (item.status !== 'pronta' || !item.leitura) break;
      m = aplicarLeitura(m, item.leitura, { id: item.id, publico: item.publico }, novoId);
      estado.fila = estado.fila.filter((i) => i !== item);
      // foto que não virou devocional não precisa ficar guardada
      if (!m.rascunhos.some((r) => r.fotos.includes(item.id))) void apagarFoto(item.id);
    }
    estado.rascunhos = m.rascunhos;
    estado.lotes[lote] = m.lote;
    if (!estado.fila.some((i) => i.lote === lote)) delete estado.lotes[lote];
  }
}

export async function tentarDeNovo(id?: string) {
  estado.pausa = '';
  for (const i of estado.fila) if (i.status === 'erro' && (!id || i.id === id)) i.status = 'esperando';
  await armazem.salvarFila(estado.fila);
  avisar();
  void processar();
}

/** Desiste de uma foto: o devocional anterior não recebe mais continuação por ela. */
export async function pularFoto(id: string) {
  const item = estado.fila.find((i) => i.id === id);
  if (!item || item.status === 'lendo') return;
  estado.fila = estado.fila.filter((i) => i !== item);
  const lote = estado.lotes[item.lote];
  if (lote) lote.aberto = null;
  void apagarFoto(id);
  estado.pausa = '';
  montar();
  await salvarTudo();
  avisar();
  void processar();
}

/** Tira da fila tudo o que ainda não foi lido. */
export async function cancelarFila() {
  const restam = estado.fila.filter((i) => i.status !== 'lendo');
  estado.fila = estado.fila.filter((i) => i.status === 'lendo');
  for (const i of restam) void apagarFoto(i.id);
  estado.pausa = '';
  for (const k of Object.keys(estado.lotes)) if (!estado.fila.some((i) => i.lote === k)) delete estado.lotes[k];
  await salvarTudo();
  avisar();
}

// ---------- rascunhos ----------
export const rascunhoPorId = (id: string) => estado.rascunhos.find((r) => r.id === id) ?? null;

export function novoRascunho(): Rascunho {
  const r: Rascunho = {
    id: novoId(),
    publico: estado.config.publico,
    mmdd: '',
    categoria: '',
    titulo: '',
    versiculo: '',
    referencia: '',
    texto: '',
    fotos: [],
    duvidas: [],
    revisado: false,
    criado_em: Date.now(),
  };
  estado.rascunhos.push(r);
  void armazem.salvarRascunhos(estado.rascunhos);
  avisar();
  return r;
}

export async function atualizarRascunho(id: string, mudancas: Partial<Rascunho>, silencioso = false) {
  const r = rascunhoPorId(id);
  if (!r) return;
  Object.assign(r, mudancas);
  await armazem.salvarRascunhos(estado.rascunhos);
  if (!silencioso) avisar();
}

export async function excluirRascunhos(ids: string[]) {
  const sair = estado.rascunhos.filter((r) => ids.includes(r.id));
  estado.rascunhos = estado.rascunhos.filter((r) => !ids.includes(r.id));
  const emUso = new Set([...estado.rascunhos.flatMap((r) => r.fotos), ...estado.fila.map((i) => i.id)]);
  for (const f of sair.flatMap((r) => r.fotos)) if (!emUso.has(f)) void apagarFoto(f);
  for (const lote of Object.values(estado.lotes)) if (lote.aberto && ids.includes(lote.aberto)) lote.aberto = null;
  await salvarTudo();
  avisar();
}

/** Rascunhos de mesmo público e dia (só o último iria para o app). */
export function diasRepetidos(rascunhos = estado.rascunhos): Set<string> {
  const vistos = new Map<string, number>();
  for (const r of rascunhos) if (r.mmdd) vistos.set(`${r.publico}/${r.mmdd}`, (vistos.get(`${r.publico}/${r.mmdd}`) ?? 0) + 1);
  return new Set([...vistos].filter(([, n]) => n > 1).map(([k]) => k));
}

/** Pacote com os rascunhos completos (os incompletos ficam de fora). */
export function montarExportacao(rascunhos = estado.rascunhos) {
  const prontos = rascunhos.filter((r) => !pendencias(r).length);
  const conteudo: Conteudo = {};
  for (const r of [...prontos].sort((a, b) => a.criado_em - b.criado_em)) {
    const livro = (conteudo[r.publico] ??= {});
    livro[r.mmdd] = {
      categoria: r.categoria.trim(),
      titulo: r.titulo.trim(),
      versiculo: r.versiculo.trim(),
      referencia: r.referencia.trim(),
      texto: r.texto.trim(),
    };
  }
  return { pacote: montarPacote(conteudo, new Date(), estado.config.gist || undefined), conteudo, prontos, incompletos: rascunhos.length - prontos.length };
}

export const publicoValido = (p: string): p is Publico => PUBLICOS.includes(p as Publico);
