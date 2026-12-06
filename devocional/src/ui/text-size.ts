import { setTamanhoTexto, state } from '../core/state';
import { aplicarEscala, ESCALAS, mudarNivel, porcentagem } from '../core/textsize';
import { mostrarBalao } from './feedback';
import { icons } from './icons';

/** Controle A− / A+ (tamanho do texto de leitura), usado na Leitura e na Bíblia. */
export const controleTamanhoHTML = () => `
  <div class="size-ctl" role="group" aria-label="Tamanho do texto">
    <button type="button" data-size="-1" aria-label="Diminuir texto">${icons.textSmaller}</button>
    <button type="button" data-size="1" aria-label="Aumentar texto">${icons.textLarger}</button>
  </div>`;

export function atualizarControleTamanho(root: ParentNode) {
  const n = state.tamanhoTexto;
  const menos = root.querySelector<HTMLButtonElement>('[data-size="-1"]');
  const mais = root.querySelector<HTMLButtonElement>('[data-size="1"]');
  if (menos) menos.disabled = n <= 0;
  if (mais) mais.disabled = n >= ESCALAS.length - 1;
}

/**
 * Trata um clique; retorna true se era um botão de tamanho.
 * Mantém o mesmo trecho na tela ao mudar o tamanho.
 */
export async function tratarCliqueTamanho(alvo: HTMLElement, root: ParentNode): Promise<boolean> {
  const btn = alvo.closest<HTMLButtonElement>('[data-size]');
  if (!btn) return false;
  if (btn.disabled) return true;
  const novo = mudarNivel(state.tamanhoTexto, Number(btn.dataset.size));
  if (novo === state.tamanhoTexto) return true;
  const doc = document.documentElement;
  const proporcao = doc.scrollHeight > 0 ? window.scrollY / doc.scrollHeight : 0;
  aplicarEscala(novo);
  window.scrollTo(0, proporcao * doc.scrollHeight);
  await setTamanhoTexto(novo);
  atualizarControleTamanho(root);
  mostrarBalao(btn, `Texto ${porcentagem(novo)}`, 1000);
  return true;
}
