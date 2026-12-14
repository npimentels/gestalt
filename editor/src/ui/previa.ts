/** O devocional como vai aparecer no app (mesmo visual da leitura). */
import { citar, paragrafos } from '../../../devocional/src/core/formato';
import { esc } from '../../../devocional/src/ui/dom';
import { rascunhoPorId } from '../core/editor';
import { dataLonga } from './datas';
import { ic } from './icones';
import { trocar, voltar } from './rotas';

export function previaView(el: HTMLElement, id: string) {
  const r = rascunhoPorId(id);
  if (!r) {
    trocar({ tela: 'inicio' });
    return () => {};
  }
  el.innerHTML = `
    <div class="screen reader previa">
      <header class="ed-bar">
        <button type="button" class="icon-btn" data-acao="voltar" aria-label="Voltar">${ic.back}</button>
        <span class="ed-bar-t">Como fica no app</span>
      </header>
      <header class="flow-head">
        <h1 class="flow-title">${esc(r.titulo || 'Sem título')}</h1>
        <p class="flow-meta">${dataLonga(r.mmdd)} · ${esc(r.categoria || 'Sem categoria')}</p>
        <span class="flow-rule" aria-hidden="true"></span>
      </header>
      <blockquote class="epigraph">
        <p>${esc(citar(r.versiculo))}</p>
        <cite>${esc(r.referencia)}</cite>
      </blockquote>
      <div class="reading">${paragrafos(r.texto).map((p) => `<p>${esc(p)}</p>`).join('')}</div>
    </div>`;
  const onClick = (e: MouseEvent) => {
    if ((e.target as HTMLElement).closest('[data-acao="voltar"]')) voltar();
  };
  el.addEventListener('click', onClick);
  return () => el.removeEventListener('click', onClick);
}
