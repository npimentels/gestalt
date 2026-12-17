export const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) =>
  root.querySelector<T & Element>(sel) as T | null;

/** Texto bíblico escapado, com "SENHOR" em versalete (classe .sc). */
export function textoBiblico(s: string): string {
  return esc(s).replace(/\bSENHOR\b/g, '<span class="sc">Senhor</span>');
}

export function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function html(strings: TemplateStringsArray, ...vals: unknown[]): string {
  return strings.reduce((acc, s, i) => acc + s + (i < vals.length ? String(vals[i] ?? '') : ''), '');
}

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Reinicia uma animação CSS baseada em classe. */
export function replayClass(el: Element, cls: string) {
  el.classList.remove(cls);
  void (el as HTMLElement).offsetWidth;
  el.classList.add(cls);
  el.addEventListener('animationend', () => el.classList.remove(cls), { once: true });
}

export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Copia para a área de transferência (com plano B para WebViews antigas). */
export async function copiar(texto: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    const ta = Object.assign(document.createElement('textarea'), { value: texto });
    ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}
