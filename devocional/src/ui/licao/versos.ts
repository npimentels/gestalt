/** Toque num versículo da lição: o trecho na Bíblia do app (sem internet), com "Abrir capítulo". */
import { carregarTextoLivro, livroPorId, type TextoLivro } from '../../core/biblia';
import { livrosDaChave, trechosDaChave, type Trecho } from '../../core/licao';
import { esc, textoBiblico } from '../dom';
import { abrirFolha } from '../folha';
import { icons } from '../icons';
import { abrirComRetorno, type Rota } from '../router';

/** Máximo de versículos mostrados por trecho na folha (o resto, em "Abrir capítulo"). */
const MAX_VERSOS = 40;

function tituloDoTrecho(t: Trecho): string {
  const nome = livroPorId(t.livro)?.nome ?? t.livro;
  if (t.v1 === undefined) return `${nome} ${t.cap}`;
  if (t.cap2 === undefined) return `${nome} ${t.cap}:${t.v1}`;
  if (t.cap2 === t.cap) return `${nome} ${t.cap}:${t.v1}-${t.v2}`;
  return `${nome} ${t.cap}:${t.v1}-${t.cap2}:${t.v2}`;
}

function versosDoTrecho(t: Trecho, texto: TextoLivro): { cap: number; v: number; txt: string }[] {
  const out: { cap: number; v: number; txt: string }[] = [];
  const capFim = t.cap2 ?? t.cap;
  for (let c = t.cap; c <= capFim && out.length < MAX_VERSOS + 1; c++) {
    const versos = texto.caps[c - 1] ?? [];
    const ini = c === t.cap ? (t.v1 ?? 1) : 1;
    const fim = c === capFim ? (t.v2 ?? (t.v1 !== undefined && t.cap2 === undefined ? t.v1 : versos.length)) : versos.length;
    for (let v = ini; v <= fim && out.length < MAX_VERSOS + 1; v++) {
      if (versos[v - 1]) out.push({ cap: c, v, txt: versos[v - 1] });
    }
  }
  return out;
}

export async function abrirVersos(chave: string, titulos: string[] | undefined, origem: Rota) {
  // carrega os livros citados para conferir capítulos/versículos
  const textos = new Map<string, TextoLivro>();
  await Promise.all(livrosDaChave(chave).map(async (id) => {
    const t = await carregarTextoLivro(id);
    if (t) textos.set(id, t);
  }));
  const ok = (livro: string, cap: number, v?: number) => {
    const t = textos.get(livro);
    const versos = t?.caps[cap - 1];
    return !!versos && (v === undefined || (v >= 1 && v <= versos.length));
  };
  const trechos = trechosDaChave(chave, titulos, ok);

  if (!trechos.length) {
    abrirFolha({
      rotulo: 'Referência bíblica',
      html: `<div class="vf-ref">${esc(titulos?.join('; ') || 'Referência')}</div>
        <p class="vf-cred">Não encontrei este trecho na Bíblia do app.</p>
        <button type="button" class="btn btn-secondary btn-block" data-folha-fechar>Fechar</button>`,
    });
    return;
  }

  const blocos = trechos
    .map((t) => {
      const vs = versosDoTrecho(t, textos.get(t.livro)!);
      const mais = vs.length > MAX_VERSOS;
      const corpo = vs
        .slice(0, MAX_VERSOS)
        .map((x, i) => {
          const novoCap = i > 0 && x.cap !== vs[i - 1].cap;
          return `${novoCap ? `<span class="vf-cap">Capítulo ${x.cap}</span>` : ''}<span class="vf-v"><sup>${x.v}</sup>${textoBiblico(x.txt)}</span> `;
        })
        .join('');
      return `
        <section class="vf-bloco">
          <div class="vf-ref">${esc(tituloDoTrecho(t))}</div>
          <p class="vf-txt">${corpo}${mais ? '<span class="vf-mais">…</span>' : ''}</p>
          ${trechos.length > 1 ? `<button type="button" class="vf-abrir" data-abrir="${t.livro}.${t.cap}.${t.v1 ?? ''}">Abrir capítulo ${icons.chevronRight}</button>` : ''}
        </section>`;
    })
    .join('');

  const p = trechos[0];
  abrirFolha({
    rotulo: 'Versículos',
    html: `
      <div class="vf">${blocos}</div>
      <p class="vf-cred">Bíblia Livre · no seu celular, sem internet</p>
      <div class="vf-bt">
        <button type="button" class="btn btn-secondary" data-folha-fechar>Fechar</button>
        <button type="button" class="btn btn-primary" data-abrir="${p.livro}.${p.cap}.${p.v1 ?? ''}">Abrir capítulo</button>
      </div>`,
    aoClicar(alvo, folha) {
      const a = alvo.closest<HTMLElement>('[data-abrir]')?.dataset.abrir;
      if (!a) return;
      const [livro, cap, v] = a.split('.');
      folha.fechar();
      abrirComRetorno({ nome: 'capitulo', livro, cap: Number(cap), verso: v ? Number(v) : undefined }, origem);
    },
  });
}
