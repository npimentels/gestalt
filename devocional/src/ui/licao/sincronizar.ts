/**
 * Guarda o trimestre em andamento no aparelho, em segundo plano:
 * ao abrir o app (uma vez por dia e por edição), ao voltar para ele e ao trocar de edição.
 * As telas acompanham o andamento por `aoMudarDownload`.
 */
import { trimestreDeHoje } from '../../core/licao';
import { fonteLicao } from '../../core/licao-fonte';
import { state } from '../../core/state';
import { imagemLocal } from './imagens';

export interface Andamento {
  baixando: boolean;
  feitos: number;
  total: number;
}

let andamento: Andamento = { baixando: false, feitos: 0, total: 0 };
const ouvintes = new Set<() => void>();
const avisar = () => ouvintes.forEach((f) => f());

export const andamentoDownload = () => andamento;
export function aoMudarDownload(f: () => void) {
  ouvintes.add(f);
  return () => ouvintes.delete(f);
}

/** Algo novo chegou da API (ex.: o trimestre seguinte foi publicado). */
const novidades = new Set<() => void>();
export function aoChegarNovidade(f: () => void) {
  novidades.add(f);
  return () => novidades.delete(f);
}

let feito = '';
let rodando: Promise<void> | null = null;

export function prepararLicao(forcar = false): Promise<void> {
  const chave = `${state.edicao}|${state.hoje}`;
  if (rodando) return rodando;
  if (!forcar && feito === chave) return Promise.resolve();
  const f = fonteLicao();
  f.aoAtualizar ??= () => novidades.forEach((n) => n());
  rodando = (async () => {
    try {
      const lista = await f.trimestres();
      const t = trimestreDeHoje(lista, state.edicao, state.hoje);
      if (!t) return;
      void imagemLocal(t.capa, 360);
      andamento = { baixando: true, feitos: 0, total: 0 };
      avisar();
      await f.baixarTrimestre(t.id, state.hoje, (feitos, total) => {
        andamento = { baixando: total > 0, feitos, total };
        avisar();
      });
      // capas das lições do trimestre (pequenas, para o card e a semana abrirem sem internet)
      const tc = await f.trimestre(t.id);
      for (const l of tc.licoes) if (l.inicio <= state.hoje && state.hoje <= l.fim) void imagemLocal(l.capa, 720);
      feito = chave;
    } catch {
      /* sem internet: tenta de novo na próxima vez que o app voltar */
    } finally {
      andamento = { baixando: false, feitos: 0, total: 0 };
      avisar();
      rodando = null;
    }
  })();
  return rodando;
}
