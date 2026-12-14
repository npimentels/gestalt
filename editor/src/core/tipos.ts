import type { Publico } from '../../../devocional/src/core/reading';
import type { LeituraFoto } from './esquema';

export type { Publico };

/** Um devocional em edição. */
export interface Rascunho {
  id: string;
  publico: Publico;
  /** Dia do ano "MM-DD"; "" enquanto não se sabe. */
  mmdd: string;
  categoria: string;
  titulo: string;
  versiculo: string;
  referencia: string;
  texto: string;
  /** Fotos de origem, em ordem. */
  fotos: string[];
  /** Avisos da leitura (palavras incertas, data deduzida...). */
  duvidas: string[];
  revisado: boolean;
  criado_em: number;
  /** Quando foi enviado ao app pela última vez. */
  exportado_em?: number;
}

export type StatusFoto = 'esperando' | 'lendo' | 'pronta' | 'erro';

/** Uma foto na fila de leitura. */
export interface ItemFila {
  id: string;
  lote: string;
  /** Posição no lote (ordem em que as fotos foram tiradas). */
  ordem: number;
  nome: string;
  publico: Publico;
  status: StatusFoto;
  erro?: string;
  leitura?: LeituraFoto;
}

/** Estado de montagem de um lote: o devocional ainda "aberto" para receber continuação. */
export interface EstadoLote {
  aberto: string | null;
  ultimaData: string | null;
}
