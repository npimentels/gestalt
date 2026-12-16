import { anotacoesValidas, type AnotacoesDia, type AnotacoesLicao } from './licao-notas';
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
} from './biblia';
import { definirImportados } from './content';
import { conteudoValido, mesclarConteudo, type Conteudo } from './pacote';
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
  nome: '',
  nomePerguntado: false,
  edicao: 'adultos',
  estudos: {},
  anotacoes: {},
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
  state.nome = limparNome(nome);
  state.nomePerguntado = perguntado === true || !!state.nome;
  state.importados = conteudoValido(importados);
  definirImportados(state.importados);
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

/** Guarda as anotações de um dia da lição (undefined = apaga). */
export async function salvarAnotacoes(chave: string, dia: AnotacoesDia | undefined) {
  const novo = { ...state.anotacoes };
  if (dia) novo[chave] = dia;
  else delete novo[chave];
  state.anotacoes = novo;
  await getStore().set(KEYS.licaoAnotacoes, novo);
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

/**
 * Substitui leituras e favoritos (restauração de backup).
 * Grifos só são substituídos se vierem no backup (backups antigos não têm).
 */
export async function substituirDados(
  leituras: Leituras,
  favoritos: ISODate[],
  grifos?: Grifos,
  estudos?: Estudos,
  anotacoes?: AnotacoesLicao,
) {
  const s = getStore();
  await s.set(KEYS.leituras, leituras);
  await s.set(KEYS.favoritos, favoritos);
  if (grifos) await s.set(KEYS.grifos, grifos);
  if (estudos) await s.set(KEYS.licaoEstudos, estudos);
  if (anotacoes) await s.set(KEYS.licaoAnotacoes, anotacoes);
  state.leituras = leituras;
  state.favoritos = favoritos;
  if (grifos) state.grifos = grifos;
  if (estudos) state.estudos = estudos;
  if (anotacoes) state.anotacoes = anotacoes;
  emit();
}

/** Acrescenta devocionais importados (em dia repetido, vale o novo). */
export async function importarDevocionais(novo: Conteudo) {
  const c = mesclarConteudo(state.importados, novo);
  await getStore().set(KEYS.importados, c);
  state.importados = c;
  definirImportados(c);
  emit();
}

/** Atualiza "hoje" se o dia virou. Retorna true se mudou. */
export function atualizarHoje(): boolean {
  const t = todayISO();
  if (t === state.hoje) return false;
  state.hoje = t;
  emit();
  return true;
}
