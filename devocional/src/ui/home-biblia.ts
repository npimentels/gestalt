import { carregarTextoLivro, formatarRef, livroPorId, type PosBiblia } from '../core/biblia';
import { quandoFoi, type ISODate } from '../core/dates';
import { textoDoVersiculo, versiculoDoDia, type VersiculoComTexto } from '../core/versiculo-dia';
import { citar } from '../core/content';
import { esc, html, textoBiblico } from './dom';
import { icons } from './icons';

export interface DadosPainel {
  vdia: VersiculoComTexto | null;
  /** posição salva + trecho do versículo em que parou */
  pos: (PosBiblia & { trecho: string }) | null;
}

export async function carregarPainel(hoje: ISODate, pos: PosBiblia | null): Promise<DadosPainel> {
  const [vdia, trecho] = await Promise.all([
    textoDoVersiculo(versiculoDoDia(hoje)),
    pos
      ? carregarTextoLivro(pos.livro).then((t) => t?.caps[pos.cap - 1]?.[(pos.verso ?? 1) - 1] ?? '')
      : Promise.resolve(''),
  ]);
  return { vdia, pos: pos ? { ...pos, trecho } : null };
}

export function versiculoDoDiaHTML(v: VersiculoComTexto | null): string {
  if (!v) return '';
  return html`
    <button type="button" class="card vday" data-vdia="${v.livro}.${v.cap}.${v.versos[0]}"
      aria-label="Versículo do dia, ${esc(v.referencia)}. Abrir na Bíblia">
      <span class="dash-label">${icons.sun} Versículo do dia</span>
      <span class="vday-text">${textoBiblico(citar(v.texto))}</span>
      <span class="vday-foot">
        <span class="vday-ref">${esc(v.referencia)}</span>
        <span class="vday-open">Ler capítulo ${icons.chevronRight}</span>
      </span>
    </button>`;
}

export function continuarBibliaHTML(p: DadosPainel['pos'], hoje: ISODate): string {
  if (!p || !livroPorId(p.livro)) {
    return html`
      <button type="button" class="card bcont is-empty" data-continuar-biblia>
        <span class="bcont-icon" aria-hidden="true">${icons.bible}</span>
        <span class="bcont-body">
          <span class="dash-label">Bíblia</span>
          <span class="bcont-ref">Comece a ler a Bíblia</span>
          <span class="bcont-meta">O app guarda onde você parou.</span>
        </span>
        <span class="continue-go" aria-hidden="true">${icons.arrowRight}</span>
      </button>`;
  }
  const ref = formatarRef(p.livro, p.cap, p.verso ? [p.verso] : []);
  const quando = p.em ? `Você parou aqui ${quandoFoi(p.em, hoje)}` : 'Você parou aqui';
  return html`
    <button type="button" class="card bcont" data-continuar-biblia aria-label="Continuar lendo a Bíblia em ${esc(ref)}">
      <span class="bcont-icon" aria-hidden="true">${icons.bible}</span>
      <span class="bcont-body">
        <span class="dash-label">Continue na Bíblia</span>
        <span class="bcont-ref">${esc(ref)}</span>
        ${p.trecho ? `<span class="bcont-snippet">${esc(p.trecho)}</span>` : ''}
        <span class="bcont-meta">${esc(quando)}</span>
      </span>
      <span class="continue-go" aria-hidden="true">${icons.arrowRight}</span>
    </button>`;
}
