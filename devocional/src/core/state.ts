import { todayISO, type ISODate } from './dates';
import { getStore, KEYS } from './storage';
import { ESCALA_PADRAO, nivelValido } from './textsize';
import { marcarLido, PUBLICOS, type Leituras, type Publico } from './reading';

export type Tema = 'claro' | 'escuro' | 'auto';

export interface AppState {
  hoje: ISODate;
  publico: Publico;
  tema: Tema;
  leituras: Leituras;
  favoritos: ISODate[];
  /** Índice em ESCALAS (tamanho do texto de leitura). */
  tamanhoTexto: number;
}

export const state: AppState = {
  hoje: todayISO(),
  publico: 'adulto',
  tema: 'auto',
  leituras: {},
  favoritos: [],
  tamanhoTexto: ESCALA_PADRAO,
};

type Listener = () => void;
const listeners = new Set<Listener>();
export const subscribe = (fn: Listener) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const emit = () => listeners.forEach((fn) => fn());

export async function carregarEstado(): Promise<void> {
  const s = getStore();
  const [leituras, favoritos, publico, tema, tamanho] = await Promise.all([
    s.get<Leituras>(KEYS.leituras),
    s.get<ISODate[]>(KEYS.favoritos),
    s.get<Publico>(KEYS.audience),
    s.get<Tema>(KEYS.tema),
    s.get<number>(KEYS.tamanhoTexto),
  ]);
  state.tamanhoTexto = nivelValido(tamanho);
  state.leituras = leituras && typeof leituras === 'object' ? leituras : {};
  state.favoritos = Array.isArray(favoritos) ? favoritos : [];
  state.publico = publico && PUBLICOS.includes(publico) ? publico : 'adulto';
  state.tema = tema === 'claro' || tema === 'escuro' || tema === 'auto' ? tema : 'auto';
  state.hoje = todayISO();
}

export async function setPublico(p: Publico) {
  if (state.publico === p) return;
  state.publico = p;
  await getStore().set(KEYS.audience, p);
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

/** Substitui leituras e favoritos (restauração de backup). */
export async function substituirDados(leituras: Leituras, favoritos: ISODate[]) {
  const s = getStore();
  await s.set(KEYS.leituras, leituras);
  await s.set(KEYS.favoritos, favoritos);
  state.leituras = leituras;
  state.favoritos = favoritos;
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
