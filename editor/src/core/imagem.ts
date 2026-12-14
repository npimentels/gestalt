/**
 * Prepara a foto para a leitura: corrige a rotação e reduz para o maior tamanho
 * que o modelo aproveita (até 2576 px no lado maior e ~3,7 megapixels). Mais que
 * isso o servidor reduziria de qualquer forma; menos que isso perde nitidez nas letras.
 */
const LADO_MAX = 2576;
const PIXELS_MAX = 3_700_000;

export function dimensoesAlvo(w: number, h: number): { w: number; h: number } {
  const escala = Math.min(1, LADO_MAX / Math.max(w, h), Math.sqrt(PIXELS_MAX / (w * h)));
  return { w: Math.round(w * escala), h: Math.round(h * escala) };
}

export async function prepararFoto(arquivo: Blob): Promise<string> {
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(arquivo, { imageOrientation: 'from-image' });
  } catch {
    throw new Error('Formato de imagem não suportado. Use fotos JPG ou PNG.');
  }
  const { w, h } = dimensoesAlvo(bmp.width, bmp.height);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', 0.9));
  if (!blob) throw new Error('Não foi possível processar a foto.');
  return paraBase64(blob);
}

function paraBase64(blob: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(',')[1] ?? '');
    r.onerror = () => rej(r.error);
    r.readAsDataURL(blob);
  });
}
