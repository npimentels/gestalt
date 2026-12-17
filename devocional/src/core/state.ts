import { anotacoesValidas, CHAVE_DEVOCIONAL, type AnotacoesDia, type AnotacoesLicao } from './licao-notas';
import { todayISO, type ISODate } from './dates';
import { getStore, KEYS } from './storage';
import { limparNome } from './saudacao';
import { ESCALA_PADRAO, nivelValido } from './textsize';
import {
  aplicarGrifo,
  grifoValido,
  posValida,
  removerGrifos,
  type CorGrifo,
  type Grifos,
  type PosBiblia,
  comentarVersos,
  limparNotasBiblia,
  type NotasBiblia,
} from './biblia';
import { definirCpb, definirImportados } from './content';
import { metaCpbValida, type MetaCpb, type MetaPublicoCpb, type PublicoCpb } from './cpb';
import { podarAnotacoesDev, podarConteudo } from './janela';
import { conteudoValido, mesclarConteudo, type Conteudo } from './pacote';
import type { Livro } from './formato';
import { marcarLido, PUBLICOS_ATIVOS, type Leituras, type Publico } from './reading';
import {
  diasEstudados,
  diasEstudadosNoPrazo,
  EDICOES,
  estudosValidos,
  marcarEstudo,
  type Edicao,
  type Estudos,
} from './licao';

export type Tema = 'claro' | 'escuro' | 'auto';

export interface AppState {
  hoje: ISODate;
  publico: Publico;
  tema: Tema;
  leituras: Leituras;
  favoritos: ISODate[];
  /** Índice em ESCALAS (tamanho do texto de leitura). */
  tamanhoTexto: number;
  /** Versículos grifados ("JHN.3.16" → cor) */
  grifos: Grifos;
  /** Último capítulo aberto na Bíblia */
  bibliaPos: PosBiblia | null;
  /** Devocionais importados do Devocional Editor (valem por cima dos embutidos) */
  importados: Conteudo;
  /** Nome para a saudação ("Bom dia, Ana"); "" = sem nome */
  nome: string;
  /** Já perguntou o nome uma vez (não pergunta de novo ao abrir) */
  nomePerguntado: boolean;
  /** Escola Sabatina: edição escolhida e dias estudados */
  edicao: Edicao;
  estudos: Estudos;
  /** Grifos e comentários na lição, por dia ("trimestre/lição/dia") */
  anotacoes: AnotacoesLicao;
  /** Grifos e comentários nos devocionais ("público/MM-DD") */
  anotacoesDev: AnotacoesLicao;
  /** Comentários em versículos da Bíblia */
  notasBiblia: NotasBiblia;
  /** Devocionais baixados do site da CPB (o editor vale por cima) e o que o app lembra do site */
  cpb: Conteudo;
  cpbMeta: MetaCpb;
}

export const state: AppState = {
  hoje: todayISO(),
  publico: 'adulto',
  tema: 'auto',
  leituras: {},
  favoritos: [],
  tamanhoTexto: ESCALA_PADRAO,
  grifos: {},
  bibliaPos: null,
  importados: {},
  cpb: {},
  cpbMeta: {},
  nome: '',
  nomePerguntado: false,
  edicao: 'adultos',
  estudos: {},
  anotacoes: {},
  anotacoesDev: {},
  notasBiblia: {},
};

// Conjuntos de datas derivados dos estudos (recalculados só quando os estudos mudam).
let cacheEstudos: { de: Estudos; prazo: Set<ISODate>; todos: Set<ISODate> } | null = null;
function derivados() {
  if (cacheEstudos?.de !== state.estudos) {
    cacheEstudos = { de: state.estudos, prazo: diasEstudadosNoPrazo(state.estudos), todos: diasEstudados(state.estudos) };
  }
  return cacheEstudos;
}
/** Datas em que a lição foi estudada no próprio dia (contam para o foguinho). */
export const licaoNoPrazo = () => derivados().prazo;
/** Datas com lição estudada (no dia ou depois). */
export const licaoEstudada = () => derivados().todos;

type Listener = () => void;
const listeners = new Set<Listener>();
export const subscribe = (fn: Listener) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const emit = () => listeners.forEach((fn) => fn());

export async function carregarEstado(): Promise<void> {
  const s = getStore();
  const [leituras, favoritos, publico, tema, tamanho, grifos, pos, importados, nome, perguntado, estudos, edicao] = await Promise.all([
    s.get<Leituras>(KEYS.leituras),
    s.get<ISODate[]>(KEYS.favoritos),
    s.get<Publico>(KEYS.audience),
    s.get<Tema>(KEYS.tema),
    s.get<number>(KEYS.tamanhoTexto),
    s.get<Grifos>(KEYS.grifos),
    s.get<PosBiblia>(KEYS.bibliaPos),
    s.get<Conteudo>(KEYS.importados),
    s.get<string>(KEYS.nome),
    s.get<boolean>(KEYS.nomePerguntado),
    s.get<Estudos>(KEYS.licaoEstudos),
    s.get<Edicao>(KEYS.licaoEdicao),
  ]);
  state.anotacoes = anotacoesValidas(await s.get<AnotacoesLicao>(KEYS.licaoAnotacoes));
  state.anotacoesDev = anotacoesValidas(await s.get<AnotacoesLicao>(KEYS.devAnotacoes), CHAVE_DEVOCIONAL);
  state.notasBiblia = limparNotasBiblia(await s.get<NotasBiblia>(KEYS.bibliaNotas));
  state.nome = limparNome(nome);
  state.nomePerguntado = perguntado === true || !!state.nome;
  state.importados = conteudoValido(importados);
  definirImportados(state.importados);
  state.cpb = conteudoValido(await s.get<Conteudo>(KEYS.cpb));
  definirCpb(state.cpb);
  state.cpbMeta = metaCpbValida(await s.get<MetaCpb>(KEYS.cpbMeta));
  state.grifos = limparGrifos(grifos);
  state.bibliaPos = posValida(pos) ? pos : null;
  state.tamanhoTexto = nivelValido(tamanho);
  state.leituras = leituras && typeof leituras === 'object' ? leituras : {};
  state.favoritos = Array.isArray(favoritos) ? favoritos : [];
  // "Mulher" saiu do app: quem estava nele passa para Adulto
  state.publico = publico && PUBLICOS_ATIVOS.includes(publico) ? publico : 'adulto';
  state.estudos = estudosValidos(estudos);
  state.edicao = edicao && EDICOES.includes(edicao) ? edicao : state.publico === 'jovem' ? 'jovens' : 'adultos';
  state.tema = tema === 'claro' || tema === 'escuro' || tema === 'auto' ? tema : 'auto';
  state.hoje = todayISO();
  await limparMesesPassados();
}

/**
 * Apaga os devocionais (e os grifos e comentários feitos neles) de meses que já passaram.
 * Roda ao abrir o app e quando o mês vira. Devolve quantos devocionais saíram.
 */
export async function limparMesesPassados(): Promise<number> {
  const s = getStore();
  const c = podarConteudo(state.importados, state.hoje);
  const site = podarConteudo(state.cpb, state.hoje);
  const a = podarAnotacoesDev(state.anotacoesDev, state.hoje);
  if (c.removidos) {
    state.importados = c.conteudo;
    definirImportados(c.conteudo);
    await s.set(KEYS.importados, c.conteudo);
  }
  if (site.removidos) {
    state.cpb = site.conteudo;
    definirCpb(site.conteudo);
    await s.set(KEYS.cpb, site.conteudo);
  }
  if (a.removidas) {
    state.anotacoesDev = a.anotacoes;
    await s.set(KEYS.devAnotacoes, a.anotacoes);
  }
  if (c.removidos || site.removidos || a.removidas) emit();
  return c.removidos + site.removidos;
}

/**
 * Guarda devocionais baixados da CPB (só os da janela de meses, ver janela.ts) e o que o app lembra do site.
 * Avisa as telas só se chegou devocional novo.
 */
export async function salvarCpb(publico: PublicoCpb, novos: Livro, meta: MetaPublicoCpb) {
  const s = getStore();
  state.cpbMeta = { ...state.cpbMeta, [publico]: meta };
  await s.set(KEYS.cpbMeta, state.cpbMeta);
  if (!Object.keys(novos).length) return emit();
  const junto = mesclarConteudo(state.cpb, { [publico]: novos });
  const c = podarConteudo(junto, state.hoje).conteudo;
  state.cpb = c;
  definirCpb(c);
  await s.set(KEYS.cpb, c);
  emit();
}

export async function setPublico(p: Publico) {
  if (state.publico === p) return;
  state.publico = p;
  await getStore().set(KEYS.audience, p);
  emit();
}

export async function setNome(nome: string) {
  state.nome = limparNome(nome);
  state.nomePerguntado = true;
  await getStore().set(KEYS.nome, state.nome);
  await getStore().set(KEYS.nomePerguntado, true);
  emit();
}

export async function setEdicao(e: Edicao) {
  if (state.edicao === e) return;
  state.edicao = e;
  await getStore().set(KEYS.licaoEdicao, e);
  emit();
}

/** Marca um dia da lição como estudado (a data de estudo é a de hoje, pelo relógio real). */
export async function registrarEstudo(chave: string, data: ISODate): Promise<boolean> {
  state.hoje = todayISO();
  const novo = marcarEstudo(state.estudos, chave, data, state.hoje);
  if (novo === state.estudos) return false;
  state.estudos = novo;
  await getStore().set(KEYS.licaoEstudos, novo);
  emit();
  return true;
}

/** Guarda as anotações de um dia da lição ou de um devocional (undefined = apaga). */
export async function salvarAnotacoes(onde: 'licao' | 'devocional', chave: string, dia: AnotacoesDia | undefined) {
  const campo = onde === 'licao' ? 'anotacoes' : 'anotacoesDev';
  const novo = { ...state[campo] };
  if (dia) novo[chave] = dia;
  else delete novo[chave];
  state[campo] = novo;
  await getStore().set(onde === 'licao' ? KEYS.licaoAnotacoes : KEYS.devAnotacoes, novo);
  emit();
}

/** Comenta (ou apaga, com texto vazio) os versículos escolhidos. */
export async function comentarNaBiblia(livro: string, cap: number, versos: number[], texto: string) {
  state.notasBiblia = comentarVersos(state.notasBiblia, livro, cap, versos, texto);
  await getStore().set(KEYS.bibliaNotas, state.notasBiblia);
  emit();
}

export async function setTema(t: Tema) {
  state.tema = t;
  await getStore().set(KEYS.tema, t);
  emit();
}

export async function setTamanhoTexto(nivel: number) {
  state.tamanhoTexto = nivelValido(nivel);
  await getStore().set(KEYS.tamanhoTexto, state.tamanhoTexto);
}

function limparGrifos(raw: unknown): Grifos {
  const out: Grifos = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, g] of Object.entries(raw as Record<string, unknown>)) if (grifoValido(k, g)) out[k] = g;
  return out;
}

export async function grifar(chaves: string[], cor: CorGrifo) {
  state.grifos = aplicarGrifo(state.grifos, chaves, cor);
  await getStore().set(KEYS.grifos, state.grifos);
}

export async function removerGrifo(chaves: string[]) {
  state.grifos = removerGrifos(state.grifos, chaves);
  await getStore().set(KEYS.grifos, state.grifos);
}

export async function setBibliaPos(pos: PosBiblia) {
  state.bibliaPos = pos;
  await getStore().set(KEYS.bibliaPos, pos);
}

/** Registra a leitura de um dia (a data de leitura é sempre a de hoje, pelo relógio real). */
export async function registrarLeitura(data: ISODate) {
  state.hoje = todayISO();
  const novo = marcarLido(state.leituras, data, state.hoje, state.publico);
  if (novo === state.leituras) return;
  state.leituras = novo;
  await getStore().set(KEYS.leituras, novo);
  emit();
}

export const isFavorito = (data: ISODate) => state.favoritos.includes(data);

export async function alternarFavorito(data: ISODate): Promise<boolean> {
  const on = !isFavorito(data);
  state.favoritos = on
    ? [...state.favoritos, data].sort()
    : state.favoritos.filter((d) => d !== data);
  await getStore().set(KEYS.favoritos, state.favoritos);
  emit();
  return on;
}

/** O que mais pode vir num backup; cada item só é substituído se vier no arquivo (backups antigos não têm). */
export interface DadosExtras {
  grifos?: Grifos;
  estudos?: Estudos;
  anotacoes?: AnotacoesLicao;
  anotacoesDev?: AnotacoesLicao;
  notasBiblia?: NotasBiblia;
}

/** Substitui leituras e favoritos (restauração de backup) e o que vier em `extras`. */
export async function substituirDados(leituras: Leituras, favoritos: ISODate[], extras: DadosExtras = {}) {
  const s = getStore();
  await s.set(KEYS.leituras, leituras);
  await s.set(KEYS.favoritos, favoritos);
  if (extras.grifos) await s.set(KEYS.grifos, extras.grifos);
  if (extras.estudos) await s.set(KEYS.licaoEstudos, extras.estudos);
  if (extras.anotacoes) await s.set(KEYS.licaoAnotacoes, extras.anotacoes);
  if (extras.anotacoesDev) await s.set(KEYS.devAnotacoes, extras.anotacoesDev);
  if (extras.notasBiblia) await s.set(KEYS.bibliaNotas, extras.notasBiblia);
  state.leituras = leituras;
  state.favoritos = favoritos;
  if (extras.grifos) state.grifos = extras.grifos;
  if (extras.estudos) state.estudos = extras.estudos;
  if (extras.anotacoes) state.anotacoes = extras.anotacoes;
  if (extras.anotacoesDev) state.anotacoesDev = extras.anotacoesDev;
  if (extras.notasBiblia) state.notasBiblia = extras.notasBiblia;
  emit();
  if (extras.anotacoesDev) await limparMesesPassados();
}

/**
 * Acrescenta devocionais importados (em dia repetido, vale o novo).
 * Só entram os do mês atual e dos próximos (ver `janela.ts`); devolve quantos entraram.
 */
export async function importarDevocionais(novo: Conteudo): Promise<number> {
  const { conteudo: cabe, removidos } = podarConteudo(novo, state.hoje);
  const total = Object.values(novo).reduce((n, l) => n + Object.keys(l ?? {}).length, 0);
  if (total === removidos) return 0;
  const c = mesclarConteudo(state.importados, cabe);
  await getStore().set(KEYS.importados, c);
  state.importados = c;
  definirImportados(c);
  emit();
  return total - removidos;
}

/** Atualiza "hoje" se o dia virou. Retorna true se mudou. */
export function atualizarHoje(): boolean {
  const t = todayISO();
  if (t === state.hoje) return false;
  const virouMes = t.slice(0, 7) !== state.hoje.slice(0, 7);
  state.hoje = t;
  emit();
  if (virouMes) void limparMesesPassados();
  return true;
}
