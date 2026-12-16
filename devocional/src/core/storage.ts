import { Preferences } from '@capacitor/preferences';

/**
 * Camada de armazenamento chave → valor (JSON).
 * Troque a implementação em `setStore()` se quiser outro backend.
 */
export interface KeyValueStore {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T): Promise<void>;
}

export const KEYS = {
  leituras: 'leituras',
  favoritos: 'favoritos',
  audience: 'audience',
  tema: 'tema',
  tamanhoTexto: 'tamanho_texto',
  grifos: 'grifos',
  bibliaPos: 'biblia_pos',
  importados: 'devocionais_importados',
  online: 'devocionais_online',
  nome: 'nome',
  nomePerguntado: 'nome_perguntado',
  licaoEstudos: 'licao_estudos',
  licaoEdicao: 'licao_edicao',
  licaoAnotacoes: 'licao_anotacoes',
  devAnotacoes: 'devocional_anotacoes',
  bibliaNotas: 'biblia_notas',
  cpb: 'devocionais_cpb',
  cpbMeta: 'cpb_meta',
} as const;

export class PreferencesStore implements KeyValueStore {
  async get<T>(key: string): Promise<T | null> {
    const { value } = await Preferences.get({ key });
    if (value == null) return null;
    try {
      return JSON.parse(value) as T;
    } catch {
      return null;
    }
  }
  async set<T>(key: string, value: T): Promise<void> {
    await Preferences.set({ key, value: JSON.stringify(value) });
  }
}

export class MemoryStore implements KeyValueStore {
  private data = new Map<string, string>();
  async get<T>(key: string): Promise<T | null> {
    const v = this.data.get(key);
    return v == null ? null : (JSON.parse(v) as T);
  }
  async set<T>(key: string, value: T): Promise<void> {
    this.data.set(key, JSON.stringify(value));
  }
}

let store: KeyValueStore = new PreferencesStore();
export const getStore = () => store;
export const setStore = (s: KeyValueStore) => {
  store = s;
};
