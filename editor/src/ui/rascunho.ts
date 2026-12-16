/** Revisão de um devocional: foto ao lado (em tela cheia), dúvidas da leitura e todos os campos. */
import { PUBLICO_LABEL, PUBLICOS_ATIVOS } from '../../../devocional/src/core/reading';
import { esc } from '../../../devocional/src/ui/dom';
import { confirmar, toast } from '../../../devocional/src/ui/feedback';
import { urlDaFoto } from '../core/armazem';
import { atualizarRascunho, diasRepetidos, estado, excluirRascunhos, rascunhoPorId } from '../core/editor';
import { CATEGORIAS_PADRAO } from '../core/esquema';
import { pendencias } from '../core/montagem';
import type { Publico, Rascunho } from '../core/tipos';
import { MESES } from './datas';
import { ic } from './icones';
import { ir, trocar, voltar } from './rotas';
import { abrirVisor } from './visor';

const pad = (n: number) => String(n).padStart(2, '0');

function aviso(r: Rascunho): string {
  const falta = pendencias(r);
  const rep = r.mmdd && diasRepetidos().has(`${r.publico}/${r.mmdd}`);
  const partes = [
    falta.length ? `Falta preencher: ${falta.join(', ')}.` : '',
    rep ? 'Já existe outro devocional neste dia e público: só um deles vai para o app.' : '',
  ].filter(Boolean);
  return partes.map((p) => `<p>${esc(p)}</p>`).join('');
}

export function rascunhoView(el: HTMLElement, id: string) {
  const r = rascunhoPorId(id);
  if (!r) {
    trocar({ tela: 'inicio' });
    return () => {};
  }
  const [mm, dd] = r.mmdd ? r.mmdd.split('-').map(Number) : [0, 0];
  const categorias = [...new Set([...CATEGORIAS_PADRAO, ...estado.rascunhos.map((x) => x.categoria.trim()).filter(Boolean)])];

  el.innerHTML = `
    <div class="screen ed-form">
      <header class="ed-bar">
        <button type="button" class="icon-btn" data-acao="voltar" aria-label="Voltar">${ic.back}</button>
        <span class="ed-bar-t">Revisar</span>
        <button type="button" class="icon-btn" data-acao="previa" aria-label="Ver como no app">${ic.eye}</button>
        <button type="button" class="icon-btn" data-acao="excluir" aria-label="Excluir">${ic.trash}</button>
      </header>

      ${
        r.fotos.length
          ? `<div class="fotos">${r.fotos
              .map((f, i) => `<button type="button" class="foto" data-foto="${i}" aria-label="Ver foto ${i + 1}"><img data-src="${f}" alt="" /></button>`)
              .join('')}<p class="fotos-nota muted">Toque na foto para conferir o texto.</p></div>`
          : ''
      }

      ${
        r.duvidas.length
          ? `<section class="duvidas">
              <p class="duvidas-t">${ic.alert}Confira na foto</p>
              <ul>${r.duvidas.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>
            </section>`
          : ''
      }

      <div class="campo">
        <span class="campo-l">Dia</span>
        <div class="linha">
          <select name="dia" aria-label="Dia">
            <option value="">Dia</option>
            ${Array.from({ length: 31 }, (_, i) => `<option value="${i + 1}" ${dd === i + 1 ? 'selected' : ''}>${i + 1}</option>`).join('')}
          </select>
          <select name="mes" aria-label="Mês">
            <option value="">Mês</option>
            ${MESES.map((m, i) => `<option value="${i + 1}" ${mm === i + 1 ? 'selected' : ''}>${m}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="campo">
        <span class="campo-l">Público</span>
        <div class="segmented" role="group" aria-label="Público">
          ${PUBLICOS_ATIVOS.map((p) => `<button type="button" data-publico="${p}" class="${r.publico === p ? 'active' : ''}" aria-pressed="${r.publico === p}">${PUBLICO_LABEL[p]}</button>`).join('')}
        </div>
      </div>

      <label class="campo"><span class="campo-l">Categoria</span>
        <input name="categoria" list="cats" value="${esc(r.categoria)}" autocapitalize="sentences" />
        <datalist id="cats">${categorias.map((c) => `<option value="${esc(c)}"></option>`).join('')}</datalist>
      </label>

      <label class="campo"><span class="campo-l">Título</span>
        <input name="titulo" value="${esc(r.titulo)}" autocapitalize="sentences" />
      </label>

      <label class="campo"><span class="campo-l">Versículo</span>
        <textarea name="versiculo" rows="2" autocapitalize="sentences">${esc(r.versiculo)}</textarea>
      </label>

      <label class="campo"><span class="campo-l">Referência</span>
        <input name="referencia" value="${esc(r.referencia)}" placeholder="Ex.: Salmos 23:1" />
      </label>

      <label class="campo"><span class="campo-l">Texto <small>uma linha em branco separa os parágrafos</small></span>
        <textarea name="texto" rows="12" class="texto" autocapitalize="sentences">${esc(r.texto)}</textarea>
      </label>

      <div class="pend" aria-live="polite">${aviso(r)}</div>
      <div class="rev-acoes"></div>
    </div>`;

  const pendEl = el.querySelector<HTMLElement>('.pend')!;
  const acoesEl = el.querySelector<HTMLElement>('.rev-acoes')!;
  const renderAcoes = () => {
    acoesEl.innerHTML = r.revisado
      ? `<button type="button" class="btn btn-secondary btn-block" data-acao="desmarcar">${ic.check}Revisado · desmarcar</button>`
      : `<button type="button" class="btn btn-primary btn-block" data-acao="revisado">${ic.check}Marcar como revisado</button>`;
  };
  renderAcoes();

  // miniaturas
  el.querySelectorAll<HTMLImageElement>('img[data-src]').forEach(async (img) => {
    img.src = await urlDaFoto(img.dataset.src!).catch(() => '');
  });

  // textareas crescem com o conteúdo
  const crescer = (t: HTMLTextAreaElement) => {
    t.style.height = 'auto';
    t.style.height = `${t.scrollHeight + 2}px`;
  };
  const crescerTodos = () => el.querySelectorAll('textarea').forEach(crescer);
  requestAnimationFrame(crescerTodos);
  void document.fonts?.ready.then(crescerTodos);

  const salvar = (m: Partial<Rascunho>) => {
    Object.assign(r, m);
    void atualizarRascunho(r.id, m, true);
    pendEl.innerHTML = aviso(r);
  };

  const onInput = (e: Event) => {
    const t = e.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
    if (t instanceof HTMLTextAreaElement) crescer(t);
    const nome = t.name;
    if (nome === 'dia' || nome === 'mes') {
      const d = Number(el.querySelector<HTMLSelectElement>('[name=dia]')!.value);
      const m = Number(el.querySelector<HTMLSelectElement>('[name=mes]')!.value);
      salvar({ mmdd: d && m ? `${pad(m)}-${pad(d)}` : '' });
    } else if (['categoria', 'titulo', 'versiculo', 'referencia', 'texto'].includes(nome)) {
      salvar({ [nome]: t.value } as Partial<Rascunho>);
    }
  };

  const onClick = async (e: MouseEvent) => {
    const t = e.target as HTMLElement;
    const foto = t.closest<HTMLElement>('[data-foto]');
    if (foto) return abrirVisor(r.fotos, Number(foto.dataset.foto));
    const pub = t.closest<HTMLElement>('[data-publico]');
    if (pub) {
      salvar({ publico: pub.dataset.publico as Publico });
      el.querySelectorAll<HTMLElement>('[data-publico]').forEach((b) => {
        const on = b === pub;
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', String(on));
      });
      return;
    }
    const b = t.closest<HTMLElement>('[data-acao]');
    switch (b?.dataset.acao) {
      case 'voltar':
        return voltar();
      case 'previa':
        return ir({ tela: 'previa', id: r.id });
      case 'excluir':
        if (await confirmar({ titulo: 'Excluir este devocional?', mensagem: 'Ele sai do editor junto com as fotos dele.', ok: 'Excluir' })) {
          await excluirRascunhos([r.id]);
          toast('Devocional excluído.');
          voltar();
        }
        return;
      case 'desmarcar':
        salvar({ revisado: false });
        return renderAcoes();
      case 'revisado': {
        const falta = pendencias(r);
        if (falta.length) {
          toast(`Falta preencher: ${falta.join(', ')}.`, 'erro');
          return;
        }
        salvar({ revisado: true });
        const proximo = estado.rascunhos
          .filter((x) => !x.revisado && x.id !== r.id)
          .sort((a, b) => (a.mmdd || '99').localeCompare(b.mmdd || '99') || a.criado_em - b.criado_em)[0];
        if (proximo) {
          toast('Revisado. Próximo!');
          trocar({ tela: 'rascunho', id: proximo.id });
          window.scrollTo(0, 0);
        } else {
          toast('Tudo revisado!');
          voltar();
        }
        return;
      }
    }
  };

  el.addEventListener('input', onInput);
  el.addEventListener('change', onInput);
  el.addEventListener('click', onClick);
  return () => {
    el.removeEventListener('input', onInput);
    el.removeEventListener('change', onInput);
    el.removeEventListener('click', onClick);
  };
}
