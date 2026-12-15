/**
 * Onde o editor guarda as coisas: rascunhos, fila e configurações nas Preferences
 * (armazenamento privado do app); fotos como arquivos na pasta de dados do app.
 */
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Preferences } from '@capacitor/preferences';
import type { EstadoLote, ItemFila, Publico, Rascunho } from './tipos';
import type { Uso } from './ia';

export interface Config {
  chave: string;
  publico: Publico;
  /** Token do GitHub (só permissão de Gist), para publicar online. */
  token: string;
  /** Gist onde os devocionais ficam publicados ("" = ainda não publicou). */
  gist: string;
}

async function ler<T>(key: string, padrao: T): Promise<T> {
  const { value } = await Preferences.get({ key });
  if (value == null) return padrao;
  try {
    return JSON.parse(value) as T;
  } catch {
    return padrao;
  }
}
const gravar = (key: string, v: unknown) => Preferences.set({ key, value: JSON.stringify(v) });

export const armazem = {
  config: () => ler<Config>('config', { chave: '', publico: 'adulto', token: '', gist: '' }),
  salvarConfig: (c: Config) => gravar('config', c),
  rascunhos: () => ler<Rascunho[]>('rascunhos', []),
  salvarRascunhos: (r: Rascunho[]) => gravar('rascunhos', r),
  fila: () => ler<ItemFila[]>('fila', []),
  salvarFila: (f: ItemFila[]) => gravar('fila', f),
  lotes: () => ler<Record<string, EstadoLote>>('lotes', {}),
  salvarLotes: (l: Record<string, EstadoLote>) => gravar('lotes', l),
  gasto: () => ler<Uso>('gasto', { entrada: 0, saida: 0 }),
  salvarGasto: (u: Uso) => gravar('gasto', u),
};

const caminho = (id: string) => `fotos/${id}.jpg`;

export async function salvarFoto(id: string, base64: string) {
  await Filesystem.writeFile({ path: caminho(id), data: base64, directory: Directory.Data, recursive: true });
}

export async function lerFotoBase64(id: string): Promise<string> {
  const { data } = await Filesystem.readFile({ path: caminho(id), directory: Directory.Data });
  return typeof data === 'string' ? data : await blobParaBase64(data);
}

export async function apagarFoto(id: string) {
  await Filesystem.deleteFile({ path: caminho(id), directory: Directory.Data }).catch(() => {});
}

const urls = new Map<string, string>();
/** Endereço para mostrar a foto num <img>. */
export async function urlDaFoto(id: string): Promise<string> {
  const hit = urls.get(id);
  if (hit) return hit;
  let url: string;
  if (Capacitor.isNativePlatform()) {
    const { uri } = await Filesystem.getUri({ path: caminho(id), directory: Directory.Data });
    url = Capacitor.convertFileSrc(uri);
  } else {
    url = `data:image/jpeg;base64,${await lerFotoBase64(id)}`;
  }
  urls.set(id, url);
  return url;
}

function blobParaBase64(b: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(',')[1] ?? '');
    r.onerror = () => rej(r.error);
    r.readAsDataURL(b);
  });
}
