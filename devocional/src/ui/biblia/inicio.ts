import {
  agruparGrifos,
  carregarTextoLivro,
  CREDITO_BIBLIA,
  formatarRef,
  listarNotasBiblia,
  LIVROS,
  livroPorId,
  NOME_COR,
  type GrupoGrifo,
} from '../../core/biblia';
import { state } from '../../core/state';
import { esc, html } from '../dom';
import { icons } from '../icons';
import { trocarPara } from '../router';
import type { View } from '../view';

function cabecalho(aba: 'livros' | 'grifos'): string {
  const n = Object.keys(state.grifos).length + Object.keys(state.notasBiblia).length;
  const pos = state.bibliaPos;
  const continuar = pos
    ? html`
      <button type="button" class="card continue" data-continuar>
        <span class="continue-txt">
          <span class="continue-label">Continuar lendo</span>
          <span class="continue-ref">${esc(formatarRef(pos.livro, pos.cap, pos.verso ? [pos.verso] : []))}</span>
        </span>
        <span class="continue-go" aria-hidden="true">${icons.arrowRight}</span>
      </button>`
    : '';
  return html`
    <h1 class="screen-title">Bíblia</h1>
    ${continuar}
    <div class="segmented bible-tabs" role="tablist" aria-label="Bíblia">
      <button type="button" role="tab" data-aba="livros" class="${aba === 'livros' ? 'active' : ''}"
        aria-selected="${aba === 'livros'}">Livros</button>
      <button type="button" role="tab" data-aba="grifos" class="${aba === 'grifos' ? 'active' : ''}"
        aria-selected="${aba === 'grifos'}">Meus grifos${n ? ` <span class="tab-count">${n}</span>` : ''}</button>
    </div>`;
}

/** Cliques comuns às duas abas. Retorna true se tratou. */
function cliqueComum(t: HTMLElement): boolean {
  const aba = t.closest<HTMLElement>('[data-aba]');
  if (aba) {
    trocarPara({ nome: aba.dataset.aba === 'grifos' ? 'grifos' : 'biblia' });
    return true;
  }
  if (t.closest('[data-continuar]') && state.bibliaPos) {
    const { livro, cap, verso } = state.bibliaPos;
    trocarPara({ nome: 'capitulo', livro, cap, verso });
    return true;
  }
  return false;
}

const credito = () => `<p class="credit">${esc(CREDITO_BIBLIA)}</p>`;

export const bibliaView: View = {
  mount(el) {
    const grade = (t: 'AT' | 'NT') =>
      LIVROS.filter((l) => l.t === t)
        .map(
          (l) => `<button type="button" class="book-btn" data-livro="${l.id}"
            aria-label="${esc(l.nome)}, ${l.caps} ${l.caps === 1 ? 'capítulo' : 'capítulos'}">
            <span>${esc(l.nome)}</span><small>${l.caps}</small></button>`,
        )
        .join('');

    el.innerHTML = html`
      <section class="screen bible enter">
        ${cabecalho('livros')}
        <h2 class="section-label">Antigo Testamento</h2>
        <div class="book-grid">${grade('AT')}</div>
        <h2 class="section-label">Novo Testamento</h2>
        <div class="book-grid">${grade('NT')}</div>
        ${credito()}
      </section>`;

    el.onclick = (e) => {
      const t = e.target as HTMLElement;
      if (cliqueComum(t)) return;
      const livro = t.closest<HTMLElement>('[data-livro]')?.dataset.livro;
      if (livro) trocarPara({ nome: 'livro', livro });
    };
    return () => {
      el.onclick = null;
    };
  },
};

export const grifosView: View = {
  mount(el) {
    let ativo = true;
    const grupos = agruparGrifos(state.grifos);

    const lista = async () => {
      const ids = [...new Set(grupos.map((g) => g.livro))];
      const textos = new Map(await Promise.all(ids.map(async (id) => [id, await carregarTextoLivro(id)] as const)));
      return grupos
        .map((g: GrupoGrifo) => {
          const txt = textos.get(g.livro);
          const corpo = g.versos
            .map((v) => txt?.caps[g.cap - 1]?.[v - 1] ?? '')
            .join(' ');
          return html`
            <li>
              <button type="button" class="card hl-item" data-abrir="${g.livro}.${g.cap}.${g.versos[0]}"
                aria-label="${esc(formatarRef(g.livro, g.cap, g.versos))}, grifo ${NOME_COR[g.cor]}">
                <span class="hl-bar sw-${g.cor}" aria-hidden="true"></span>
                <span class="hl-body">
                  <strong>${esc(formatarRef(g.livro, g.cap, g.versos))}</strong>
                  <span class="hl-text">${esc(corpo)}</span>
                </span>
              </button>
            </li>`;
        })
        .join('');
    };

    const notas = listarNotasBiblia(state.notasBiblia);
    const comentarios = () =>
      notas
        .map((n) => {
          const versos = Array.from({ length: n.ate - n.de + 1 }, (_, i) => n.de + i);
          const ref = formatarRef(n.livro, n.cap, versos);
          return html`
            <li>
              <button type="button" class="card hl-item" data-abrir="${n.livro}.${n.cap}.${n.de}" aria-label="Comentário em ${esc(ref)}">
                <span class="hl-ic" aria-hidden="true">${icons.nota}</span>
                <span class="hl-body">
                  <strong>${esc(ref)}</strong>
                  <span class="hl-text hl-nota">${esc(n.texto)}</span>
                </span>
              </button>
            </li>`;
        })
        .join('');

    const render = async () => {
      const blocos = [
        notas.length ? `<p class="sec-t">Comentários</p><ul class="hl-list">${comentarios()}</ul>` : '',
        grupos.length ? `${notas.length ? '<p class="sec-t">Grifos</p>' : ''}<ul class="hl-list">${await lista()}</ul>` : '',
      ];
      const itens = blocos.join('');
      if (!ativo) return;
      el.innerHTML = html`
        <section class="screen bible enter">
          ${cabecalho('grifos')}
          ${itens ||
          html`<div class="card empty">
            <div class="empty-icon">${icons.highlight}</div>
            <p class="empty-title">Nenhum versículo grifado ainda</p>
            <p class="empty-sub">Na leitura da Bíblia, toque em um versículo e escolha uma cor para grifá-lo ou escreva um comentário.</p>
          </div>`}
          ${credito()}
        </section>`;
    };

    el.onclick = (e) => {
      const t = e.target as HTMLElement;
      if (cliqueComum(t)) return;
      const k = t.closest<HTMLElement>('[data-abrir]')?.dataset.abrir;
      if (!k) return;
      const [livro, cap, v] = k.split('.');
      if (livroPorId(livro)) trocarPara({ nome: 'capitulo', livro, cap: Number(cap), verso: Number(v) });
    };

    void render();
    return () => {
      ativo = false;
      el.onclick = null;
    };
  },
};
