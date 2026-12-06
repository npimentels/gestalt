import { capitulosComGrifo, livroPorId } from '../../core/biblia';
import { state } from '../../core/state';
import { esc, html } from '../dom';
import { icons } from '../icons';
import { trocarPara } from '../router';
import type { View } from '../view';

/** Grade de capítulos de um livro. */
export function livroView(id: string): View {
  return {
    mount(el) {
      const livro = livroPorId(id);
      if (!livro) {
        trocarPara({ nome: 'biblia' });
        return () => {};
      }
      const comGrifo = capitulosComGrifo(state.grifos, id);
      const atual = state.bibliaPos?.livro === id ? state.bibliaPos.cap : 0;
      const botoes = Array.from({ length: livro.caps }, (_, i) => {
        const c = i + 1;
        const cls = ['ch-btn', comGrifo.has(c) ? 'has-hl' : '', c === atual ? 'is-current' : ''].join(' ');
        const extra = [c === atual ? 'último lido' : '', comGrifo.has(c) ? 'tem grifos' : ''].filter(Boolean).join(', ');
        return `<button type="button" class="${cls}" data-cap="${c}"
          aria-label="Capítulo ${c}${extra ? `, ${extra}` : ''}">${c}</button>`;
      }).join('');

      el.innerHTML = html`
        <section class="screen bible-book enter">
          <div class="page-bar">
            <button type="button" class="icon-btn" data-back aria-label="Voltar para os livros">${icons.back}</button>
          </div>
          <h1 class="screen-title">${esc(livro.nome)}</h1>
          <p class="screen-sub">${livro.caps} ${livro.caps === 1 ? 'capítulo' : 'capítulos'} · escolha um para ler</p>
          <div class="ch-grid">${botoes}</div>
        </section>`;

      el.onclick = (e) => {
        const t = e.target as HTMLElement;
        if (t.closest('[data-back]')) return trocarPara({ nome: 'biblia' });
        const c = t.closest<HTMLElement>('[data-cap]')?.dataset.cap;
        if (c) trocarPara({ nome: 'capitulo', livro: id, cap: Number(c) });
      };
      return () => {
        el.onclick = null;
      };
    },
  };
}
