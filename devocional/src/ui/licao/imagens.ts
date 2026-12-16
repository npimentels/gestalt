/**
 * Capas das lições guardadas no aparelho, já reduzidas (as originais têm ~500 KB):
 * abrem sem internet e rolam leves. Sem internet e sem cópia guardada, fica o degradê da cor do trimestre.
 */
import { CacheIndexedDB, type CacheLicao } from '../../core/licao-fonte';

const prontas = new Map<string, string>(); // url original → object URL
const pendentes = new Map<string, Promise<string | null>>();
let cache: CacheLicao | null = null;
const c = () => (cache ??= new CacheIndexedDB());

async function reduzir(blob: Blob, largura: number): Promise<Blob> {
  const bmp = await createImageBitmap(blob);
  const escala = Math.min(1, largura / bmp.width);
  const w = Math.round(bmp.width * escala);
  const h = Math.round(bmp.height * escala);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  return await new Promise((ok, erro) => canvas.toBlob((b) => (b ? ok(b) : erro(new Error('toBlob'))), 'image/jpeg', 0.84));
}

/** Object URL da capa (guardada ou baixada agora); null se não deu. */
export function imagemLocal(url: string | undefined, largura = 480): Promise<string | null> {
  if (!url) return Promise.resolve(null);
  const chave = `img:${largura}:${url}`;
  const ja = prontas.get(chave);
  if (ja) return Promise.resolve(ja);
  const p0 = pendentes.get(chave);
  if (p0) return p0;
  const p = (async () => {
    let blob = (await c().get<Blob>(chave))?.v ?? null;
    if (!blob) {
      try {
        const r = await fetch(url);
        if (!r.ok) return null;
        blob = await reduzir(await r.blob(), largura);
        await c().set(chave, blob, Date.now());
      } catch {
        return null;
      }
    }
    const obj = URL.createObjectURL(blob);
    prontas.set(chave, obj);
    return obj;
  })().finally(() => pendentes.delete(chave));
  pendentes.set(chave, p);
  return p;
}

/** URL já pronta (para desenhar sem esperar). */
export const imagemPronta = (url: string | undefined, largura = 480) =>
  url ? (prontas.get(`img:${largura}:${url}`) ?? null) : null;

/**
 * Preenche as imagens marcadas com `data-capa="url"` dentro de `raiz`
 * (como `background-image` ou `src`) e as revela com um fade suave.
 */
export function carregarCapas(raiz: ParentNode) {
  raiz.querySelectorAll<HTMLElement>('[data-capa]').forEach((el) => {
    const url = el.dataset.capa;
    const largura = Number(el.dataset.largura) || 480;
    delete el.dataset.capa;
    const aplicar = (obj: string) => {
      if (el instanceof HTMLImageElement) el.src = obj;
      else el.style.backgroundImage = `url("${obj}")`;
      el.classList.add('capa-ok');
    };
    const pronta = imagemPronta(url, largura);
    if (pronta) {
      el.classList.add('sem-fade');
      return aplicar(pronta);
    }
    void imagemLocal(url, largura).then((obj) => obj && el.isConnected && aplicar(obj));
  });
}
