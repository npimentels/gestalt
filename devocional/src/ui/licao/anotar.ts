/**
 * Grifos e comentários no estudo da lição.
 * - Selecionar um trecho (pressionar e arrastar) abre o painel: cores, comentar, copiar.
 * - Tocar num trecho grifado abre o mesmo painel para trocar a cor, comentar ou apagar.
 * - No fim do estudo, "Minhas anotações": a anotação livre do dia e a lista de trechos grifados.
 */
import { CORES_GRIFO, NOME_COR, type CorGrifo } from '../../core/biblia';
import {
  ajustarSelecao,
  anotarDia,
  comentarMarca,
  grifarTrecho,
  localizarMarcas,
  mudarCorMarca,
  NOTA_MAX,
  removerMarca,
  type MarcaLicao,
} from '../../core/licao-notas';
import { salvarAnotacoes, state } from '../../core/state';
import { copiar, esc, reducedMotion } from '../dom';
import { toast } from '../feedback';
import { abrirFolha } from '../folha';
import { icons } from '../icons';
import { registrarCamada } from '../layers';
import { pintarMarcas, selecaoEm, textoCorrido } from './marcas';

type Modo = { tipo: 'novo'; ini: number; fim: number } | { tipo: 'marca'; id: string } | null;

export interface Anotador {
  /** Trata o clique se for de grifo/anotação. */
  tratarClique(t: HTMLElement): Promise<boolean>;
  desligar(): void;
}

const curto = (s: string, n: number) => {
  const t = s.replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t;
};

let ultimaCor: CorGrifo = 'amarelo';

export function ligarAnotacoes(opts: {
  raiz: HTMLElement;
  leitura: HTMLElement;
  secao: HTMLElement;
  chave: string;
  /** "Lição 12 · O remanescente do tempo do fim" (para o texto copiado) */
  referencia: string;
}): Anotador {
  const { raiz, leitura, secao, chave } = opts;
  const texto = textoCorrido(leitura);
  let modo: Modo = null;
  let fecharCamada: (() => void) | null = null;
  let ligado = true;

  const dia = () => state.anotacoes[chave];
  const localizadas = () => localizarMarcas(dia()?.marcas ?? [], texto);
  const marcaPorId = (id: string) => dia()?.marcas.find((m) => m.id === id);

  // ---------- painel de baixo ----------
  const sheet = document.createElement('div');
  sheet.className = 'sheet lg-sheet';
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-label', 'Grifar trecho');
  sheet.setAttribute('aria-hidden', 'true');
  raiz.appendChild(sheet);
  // tocar no painel não pode desfazer a seleção do texto
  const segurar = (e: Event) => e.preventDefault();
  sheet.addEventListener('pointerdown', segurar);
  sheet.addEventListener('mousedown', segurar);

  const trechoDoModo = (): string => {
    if (modo?.tipo === 'novo') return texto.slice(modo.ini, modo.fim);
    if (modo?.tipo === 'marca') return marcaPorId(modo.id)?.texto ?? '';
    return '';
  };

  function pintarSheet() {
    const m = modo?.tipo === 'marca' ? marcaPorId(modo.id) : undefined;
    const cor = m?.cor;
    sheet.innerHTML = `
      <div class="sheet-head">
        <strong>${m ? 'Trecho grifado' : 'Grifar trecho'}</strong>
        <button type="button" class="icon-btn" data-lg-fechar aria-label="Fechar">${icons.close}</button>
      </div>
      <p class="lg-trecho">“${esc(curto(trechoDoModo(), 150))}”</p>
      <div class="swatches" role="group" aria-label="Cor do grifo">
        ${CORES_GRIFO.map(
          (c) =>
            `<button type="button" class="swatch sw-${c}${c === cor ? ' on' : ''}" data-lg-cor="${c}" aria-pressed="${c === cor}"
              aria-label="Grifar em ${NOME_COR[c].toLowerCase()}">${icons.check}</button>`,
        ).join('')}
        ${m ? `<button type="button" class="swatch sw-remover" data-lg-remover aria-label="Apagar grifo">${icons.eraser}</button>` : ''}
      </div>
      <div class="lg-acoes">
        <button type="button" class="btn btn-secondary" data-lg-comentar>${icons.nota}<span>${m?.nota ? 'Ver comentário' : 'Comentar'}</span></button>
        <button type="button" class="btn btn-secondary" data-lg-copiar>${icons.copy}<span>Copiar</span></button>
      </div>`;
  }

  function abrirSheet(novo: Modo) {
    modo = novo;
    pintarSheet();
    if (!sheet.classList.contains('open')) {
      sheet.classList.add('open');
      sheet.setAttribute('aria-hidden', 'false');
      document.body.classList.add('sheet-open');
      fecharCamada = registrarCamada(() => {
        fecharCamada = null;
        fecharSheet();
      });
    }
  }

  function fecharSheet(limparSelecao = true) {
    const eraNovo = modo?.tipo === 'novo';
    modo = null;
    sheet.classList.remove('open');
    sheet.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('sheet-open');
    fecharCamada?.();
    fecharCamada = null;
    if (limparSelecao && eraNovo) window.getSelection()?.removeAllRanges();
  }

  // ---------- pintura ----------
  function pintar(destacar?: string) {
    pintarMarcas(leitura, localizadas(), destacar);
    secao.innerHTML = secaoHTML();
  }

  function secaoHTML(): string {
    const d = dia();
    const achadas = new Set(localizadas().map((m) => m.id));
    const marcas = d?.marcas ?? [];
    const nota = d?.nota
      ? `<button type="button" class="anot-nota" data-nota-dia>
          <span class="anot-txt">${esc(d.nota)}</span>
          <span class="anot-ed">${icons.pencil}Editar</span>
        </button>`
      : `<button type="button" class="anot-vazio" data-nota-dia>
          <span class="anot-ic">${icons.pencil}</span>
          <span><b>Escrever uma anotação</b><small>Uma lição, uma oração, um propósito. Só você vê.</small></span>
        </button>`;
    const lista = marcas.length
      ? `<div class="anot-lista">${marcas
          .map(
            (m) => `
            <button type="button" class="anot-item" data-ir-marca="${esc(m.id)}">
              <i class="anot-cor sw-${m.cor}" aria-hidden="true"></i>
              <span class="anot-b">
                <span class="anot-q">“${esc(curto(m.texto, 160))}”</span>
                ${m.nota ? `<span class="anot-c">${icons.nota}<span>${esc(m.nota)}</span></span>` : ''}
                ${achadas.has(m.id) ? '' : '<span class="anot-perdida">Este trecho mudou no texto da lição.</span>'}
              </span>
            </button>`,
          )
          .join('')}</div>`
      : `<p class="anot-dica">${icons.highlight}<span>Para grifar, pressione uma palavra e arraste até o fim do trecho.</span></p>`;
    return `
      <p class="sec-t">Minhas anotações</p>
      <div class="card anot">${nota}${lista}</div>`;
  }

  // ---------- seleção ----------
  let timerSel = 0;
  const aoSelecionar = () => {
    clearTimeout(timerSel);
    timerSel = window.setTimeout(() => {
      if (!ligado) return;
      const s = selecaoEm(leitura);
      const ajust = s && ajustarSelecao(texto, s.ini, s.fim);
      if (ajust) abrirSheet({ tipo: 'novo', ...ajust });
      else if (modo?.tipo === 'novo') fecharSheet(false);
    }, 140);
  };
  document.addEventListener('selectionchange', aoSelecionar);

  // ---------- ações ----------
  async function grifarNovo(cor: CorGrifo): Promise<string | null> {
    if (modo?.tipo !== 'novo') return null;
    const { ini, fim } = modo;
    const novo = grifarTrecho(dia(), texto, ini, fim, cor);
    if (!novo) return null;
    ultimaCor = cor;
    await salvarAnotacoes(chave, novo);
    // o grifo que cobre a seleção (pode ter juntado outros)
    return novo.marcas.find((m) => m.ini <= ini && m.fim >= fim)?.id ?? null;
  }

  function flash(id: string) {
    const marks = leitura.querySelectorAll<HTMLElement>(`mark.lg[data-g="${CSS.escape(id)}"]`);
    if (!marks.length) return false;
    marks[0].scrollIntoView({ block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth' });
    marks.forEach((x) => {
      x.classList.remove('lg-flash');
      void x.offsetWidth;
      x.classList.add('lg-flash');
    });
    return true;
  }

  function editarComentario(m: MarcaLicao) {
    abrirEditor({
      titulo: 'Comentário',
      trecho: m.texto,
      cor: m.cor,
      valor: m.nota ?? '',
      placeholder: 'O que este trecho diz para você?',
      podeApagar: !!m.nota,
      async salvar(v) {
        const d = dia();
        if (!d) return;
        await salvarAnotacoes(chave, comentarMarca(d, m.id, v));
        if (ligado) pintar();
        toast(v.trim() ? 'Comentário salvo.' : 'Comentário apagado.');
      },
    });
  }

  function editarNotaDia() {
    const atual = dia()?.nota ?? '';
    abrirEditor({
      titulo: 'Minhas anotações',
      valor: atual,
      placeholder: 'O que você aprendeu hoje? Uma oração, uma pergunta, um propósito…',
      podeApagar: !!atual,
      async salvar(v) {
        await salvarAnotacoes(chave, anotarDia(dia(), v));
        if (ligado) pintar();
        toast(v.trim() ? 'Anotação salva.' : 'Anotação apagada.');
      },
    });
  }

  async function tratarClique(t: HTMLElement): Promise<boolean> {
    // painel
    if (sheet.contains(t)) {
      if (t.closest('[data-lg-fechar]')) {
        fecharSheet();
        return true;
      }
      const cor = t.closest<HTMLElement>('[data-lg-cor]')?.dataset.lgCor as CorGrifo | undefined;
      if (cor) {
        if (modo?.tipo === 'novo') {
          const id = await grifarNovo(cor);
          fecharSheet();
          if (ligado) pintar(id ?? undefined);
        } else if (modo?.tipo === 'marca') {
          const d = dia();
          if (d) await salvarAnotacoes(chave, mudarCorMarca(d, modo.id, cor));
          ultimaCor = cor;
          const id = modo.id;
          fecharSheet();
          if (ligado) pintar(id);
        }
        return true;
      }
      if (t.closest('[data-lg-remover]') && modo?.tipo === 'marca') {
        const d = dia();
        const m = marcaPorId(modo.id);
        fecharSheet();
        if (d && m) {
          await salvarAnotacoes(chave, removerMarca(d, m.id));
          if (ligado) pintar();
          toast(m.nota ? 'Grifo e comentário apagados.' : 'Grifo apagado.');
        }
        return true;
      }
      if (t.closest('[data-lg-comentar]')) {
        let id = modo?.tipo === 'marca' ? modo.id : null;
        if (modo?.tipo === 'novo') {
          id = await grifarNovo(ultimaCor);
          if (ligado) pintar(id ?? undefined);
        }
        fecharSheet();
        const m = id ? marcaPorId(id) : undefined;
        if (m) editarComentario(m);
        return true;
      }
      if (t.closest('[data-lg-copiar]')) {
        const trecho = trechoDoModo().replace(/\s+/g, ' ').trim();
        fecharSheet();
        if (trecho && (await copiar(`“${trecho}”\n${opts.referencia} (Lição da Escola Sabatina)`))) toast('Trecho copiado.');
        else toast('Não foi possível copiar.', 'erro');
        return true;
      }
      return true;
    }

    // ícone de comentário no texto
    const nota = t.closest<HTMLElement>('.lg-nota');
    if (nota) {
      const m = marcaPorId(nota.dataset.g!);
      if (m) editarComentario(m);
      return true;
    }

    // seção "Minhas anotações"
    if (t.closest('[data-nota-dia]')) {
      editarNotaDia();
      return true;
    }
    const ir = t.closest<HTMLElement>('[data-ir-marca]')?.dataset.irMarca;
    if (ir) {
      const m = marcaPorId(ir);
      if (!m) return true;
      if (flash(ir)) window.setTimeout(() => ligado && abrirSheet({ tipo: 'marca', id: ir }), reducedMotion() ? 0 : 450);
      else editarComentario(m);
      return true;
    }

    // tocar num trecho grifado (sem seleção em andamento; versículos têm prioridade)
    const mark = t.closest<HTMLElement>('mark.lg');
    if (mark && !t.closest('[data-ref]') && window.getSelection()?.isCollapsed !== false) {
      abrirSheet({ tipo: 'marca', id: mark.dataset.g! });
      return true;
    }
    return false;
  }

  pintar();

  return {
    tratarClique,
    desligar() {
      ligado = false;
      clearTimeout(timerSel);
      document.removeEventListener('selectionchange', aoSelecionar);
      fecharSheet(false);
      sheet.remove();
    },
  };
}

/** Editor de texto (comentário de um trecho ou anotação do dia), no alto da tela por causa do teclado. */
function abrirEditor(o: {
  titulo: string;
  trecho?: string;
  cor?: CorGrifo;
  valor: string;
  placeholder: string;
  podeApagar: boolean;
  salvar: (v: string) => Promise<void>;
}) {
  const folha = abrirFolha({
    rotulo: o.titulo,
    posicao: 'topo',
    html: `
      <form class="nota-form" data-nota-form>
        <p class="nota-t">${esc(o.titulo)}</p>
        ${o.trecho ? `<p class="nota-trecho"><span class="hl-${o.cor ?? 'amarelo'}">${esc(curto(o.trecho, 220))}</span></p>` : ''}
        <textarea class="campo-nota" name="nota" rows="5" maxlength="${NOTA_MAX}" placeholder="${esc(o.placeholder)}"
          aria-label="${esc(o.titulo)}">${esc(o.valor)}</textarea>
        <button type="submit" class="btn btn-primary btn-block">Salvar</button>
        <div class="nota-rodape">
          ${o.podeApagar ? '<button type="button" class="btn btn-ghost" data-nota-apagar>Apagar</button>' : '<span></span>'}
          <button type="button" class="btn btn-ghost" data-folha-fechar>Cancelar</button>
        </div>
      </form>`,
    async aoClicar(t, f) {
      if (t.closest('[data-nota-apagar]')) {
        f.fechar();
        await o.salvar('');
      }
    },
  });
  const form = folha.el.querySelector<HTMLFormElement>('[data-nota-form]')!;
  const campo = form.querySelector<HTMLTextAreaElement>('textarea')!;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = campo.value;
    folha.fechar();
    if (v.trim() === o.valor.trim()) return;
    await o.salvar(v);
  });
  setTimeout(() => {
    campo.focus();
    campo.setSelectionRange(campo.value.length, campo.value.length);
  }, 280);
}
