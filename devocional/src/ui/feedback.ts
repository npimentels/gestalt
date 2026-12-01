import { esc } from './dom';

// ---------- Balão (tooltip) ----------
let balao: HTMLDivElement | null = null;
let balaoTimer: ReturnType<typeof setTimeout> | undefined;

/** Mostra um balão acima do elemento; some sozinho em ~1,4s. */
export function mostrarBalao(alvo: Element, texto: string, ms = 1400) {
  esconderBalao(true);
  const b = document.createElement('div');
  b.className = 'balloon';
  b.setAttribute('role', 'status');
  b.textContent = texto;
  document.body.appendChild(b);

  const r = alvo.getBoundingClientRect();
  const bw = b.offsetWidth;
  const margem = 10;
  const centro = r.left + r.width / 2;
  const left = Math.min(Math.max(centro - bw / 2, margem), window.innerWidth - bw - margem);
  b.style.left = `${left}px`;
  b.style.top = `${r.top + window.scrollY - b.offsetHeight - 10}px`;
  b.style.setProperty('--arrow-x', `${centro - left}px`);
  requestAnimationFrame(() => b.classList.add('show'));

  balao = b;
  balaoTimer = setTimeout(esconderBalao, ms);
}

export function esconderBalao(imediato = false) {
  clearTimeout(balaoTimer);
  if (!balao) return;
  const b = balao;
  balao = null;
  if (imediato) {
    b.remove();
    return;
  }
  b.classList.remove('show');
  setTimeout(() => b.remove(), 200);
}

// ---------- Toast ----------
let toastTimer: ReturnType<typeof setTimeout> | undefined;

export function toast(texto: string, tipo: 'ok' | 'erro' = 'ok') {
  document.querySelector('.toast')?.remove();
  clearTimeout(toastTimer);
  const t = document.createElement('div');
  t.className = `toast toast-${tipo}`;
  t.setAttribute('role', tipo === 'erro' ? 'alert' : 'status');
  t.textContent = texto;
  document.body.appendChild(t);
  requestAnimationFrame(() => t.classList.add('show'));
  toastTimer = setTimeout(() => {
    t.classList.remove('show');
    setTimeout(() => t.remove(), 250);
  }, 3200);
}

// ---------- Diálogo de confirmação ----------
export function confirmar(opts: {
  titulo: string;
  mensagem: string;
  ok: string;
  cancelar?: string;
}): Promise<boolean> {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'dialog-backdrop';
    wrap.innerHTML = `
      <div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dlg-t" aria-describedby="dlg-m">
        <h2 id="dlg-t">${esc(opts.titulo)}</h2>
        <p id="dlg-m">${esc(opts.mensagem)}</p>
        <div class="dialog-actions">
          <button type="button" class="btn btn-ghost" data-r="0">${esc(opts.cancelar ?? 'Cancelar')}</button>
          <button type="button" class="btn btn-primary" data-r="1">${esc(opts.ok)}</button>
        </div>
      </div>`;
    const fechar = (r: boolean) => {
      wrap.classList.remove('show');
      document.removeEventListener('keydown', onKey);
      setTimeout(() => wrap.remove(), 200);
      resolve(r);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && fechar(false);
    wrap.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t === wrap) return fechar(false);
      const btn = t.closest<HTMLElement>('[data-r]');
      if (btn) fechar(btn.dataset.r === '1');
    });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(wrap);
    requestAnimationFrame(() => wrap.classList.add('show'));
    wrap.querySelector<HTMLButtonElement>('[data-r="0"]')?.focus();
  });
}
