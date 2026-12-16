/**
 * Grifos e comentários em texto corrido (lição da Escola Sabatina e devocional).
 * - Tocar numa frase a seleciona (como um versículo na Bíblia); tocar em outras soma à seleção.
 * - Pressionar e arrastar seleciona um trecho livre.
 * - Com algo selecionado, o painel de baixo oferece cores, comentar e copiar.
 * - Tocar num trecho grifado abre o mesmo painel para trocar a cor, comentar ou apagar.
 * - "Minhas anotações", no fim do texto: anotação livre do dia e a lista de trechos grifados.
 */
import { CORES_GRIFO, NOME_COR, type CorGrifo } from '../core/biblia';
import {
  ajustarSelecao,
  anotarDia,
  comentarMarca,
  fraseEm,
  grifarTrecho,
  localizarMarcas,
  mudarCorMarca,
  NOTA_MAX,
  removerMarca,
  type AnotacoesDia,
  type MarcaLicao,
} from '../core/licao-notas';
import { copiar, esc, reducedMotion } from './dom';
import { toast } from './feedback';
import { abrirFolha } from './folha';
import { icons } from './icons';
import { registrarCamada } from './layers';
import { mostrarSelecao, pintarMarcas, pontoDoToque, selecaoEm, textoCorrido } from './marcas';

interface Faixa {
  ini: number;
  fim: number;
}
type Modo = { tipo: 'novo'; faixas: Faixa[]; arrasto: boolean } | { tipo: 'marca'; id: string } | null;

export interface FonteAnotacoes {
  ler(): AnotacoesDia | undefined;
  salvar(d: AnotacoesDia | undefined): Promise<void>;
}

export interface Anotador {
  /** Trata o clique se for de grifo/anotação/seleção. */
  tratarClique(ev: MouseEvent): Promise<boolean>;
  desligar(): void;
}

const curto = (s: string, n: number) => {
  const t = s.replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t;
};

let ultimaCor: CorGrifo = 'amarelo';

/** Junta faixas que se tocam ou só têm espaço entre si; devolve em ordem. */
function juntarFaixas(texto: string, fs: Faixa[]): Faixa[] {
  const ord = [...fs].sort((a, b) => a.ini - b.ini);
  const r: Faixa[] = [];
  for (const f of ord) {
    const u = r[r.length - 1];
    if (u && f.ini <= u.fim + 1 && !texto.slice(u.fim, f.ini).trim()) u.fim = Math.max(u.fim, f.fim);
    else if (u && f.ini < u.fim) u.fim = Math.max(u.fim, f.fim);
    else r.push({ ...f });
  }
  return r;
}

export function ligarAnotacoes(opts: {
  raiz: HTMLElement;
  leitura: HTMLElement;
  secao: HTMLElement;
  fonte: FonteAnotacoes;
  /** Linha que acompanha o texto copiado, ex.: "Lição 12 · O remanescente (Escola Sabatina)" */
  referencia: string;
}): Anotador {
  const { raiz, leitura, secao, fonte } = opts;
  const texto = textoCorrido(leitura);
  let modo: Modo = null;
  let fecharCamada: (() => void) | null = null;
  let ligado = true;

  const dia = fonte.ler;
  const localizadas = () => localizarMarcas(dia()?.marcas ?? [], texto);
  const marcaPorId = (id: string) => dia()?.marcas.find((m) => m.id === id);
  const salvar = async (d: AnotacoesDia | undefined) => {
    await fonte.salvar(d);
  };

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
    if (modo?.tipo === 'novo') return juntarFaixas(texto, modo.faixas).map((f) => texto.slice(f.ini, f.fim)).join(' … ');
    if (modo?.tipo === 'marca') return marcaPorId(modo.id)?.texto ?? '';
    return '';
  };

  function pintarSheet() {
    const m = modo?.tipo === 'marca' ? marcaPorId(modo.id) : undefined;
    const cor = m?.cor;
    const n = modo?.tipo === 'novo' && !modo.arrasto ? modo.faixas.length : 0;
    const titulo = m ? 'Trecho grifado' : n > 1 ? `${n} frases selecionadas` : n === 1 ? 'Frase selecionada' : 'Trecho selecionado';
    sheet.innerHTML = `
      <div class="sheet-head">
        <strong>${titulo}</strong>
        <button type="button" class="icon-btn" data-lg-fechar aria-label="Cancelar seleção">${icons.close}</button>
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
    mostrarSelecao(leitura, modo?.tipo === 'novo' && !modo.arrasto ? modo.faixas : []);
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
    const eraArrasto = modo?.tipo === 'novo' && modo.arrasto;
    modo = null;
    mostrarSelecao(leitura, []);
    sheet.classList.remove('open');
    sheet.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('sheet-open');
    fecharCamada?.();
    fecharCamada = null;
    if (limparSelecao && eraArrasto) window.getSelection()?.removeAllRanges();
  }

  // ---------- pintura ----------
  function pintar(destacar?: string[]) {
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
                ${achadas.has(m.id) ? '' : '<span class="anot-perdida">Este trecho mudou no texto.</span>'}
              </span>
            </button>`,
          )
          .join('')}</div>`
      : `<p class="anot-dica">${icons.highlight}<span>Toque numa frase para grifar ou comentar. Para um trecho livre, pressione uma palavra e arraste.</span></p>`;
    return `
      <p class="sec-t">Minhas anotações</p>
      <div class="card anot">${nota}${lista}</div>`;
  }

  // ---------- seleção por arrasto ----------
  let timerSel = 0;
  const aoSelecionar = () => {
    clearTimeout(timerSel);
    timerSel = window.setTimeout(() => {
      if (!ligado) return;
      const s = selecaoEm(leitura);
      const ajust = s && ajustarSelecao(texto, s.ini, s.fim);
      if (ajust) abrirSheet({ tipo: 'novo', faixas: [ajust], arrasto: true });
      else if (modo?.tipo === 'novo' && modo.arrasto) fecharSheet(false);
    }, 140);
  };
  document.addEventListener('selectionchange', aoSelecionar);

  // ---------- ações ----------
  /** Grifa o que está selecionado; devolve os ids dos grifos resultantes. */
  async function grifarSelecao(cor: CorGrifo): Promise<string[]> {
    if (modo?.tipo !== 'novo') return [];
    let d = dia();
    const faixas = juntarFaixas(texto, modo.faixas);
    for (const f of faixas) d = grifarTrecho(d, texto, f.ini, f.fim, cor);
    if (!d) return [];
    ultimaCor = cor;
    await salvar(d);
    const ids = faixas
      .map((f) => {
        const a = ajustarSelecao(texto, f.ini, f.fim);
        return a ? d!.marcas.find((m) => m.ini <= a.ini && m.fim >= a.fim)?.id : undefined;
      })
      .filter((x): x is string => !!x);
    return [...new Set(ids)];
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
        await salvar(comentarMarca(d, m.id, v));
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
        await salvar(anotarDia(dia(), v));
        if (ligado) pintar();
        toast(v.trim() ? 'Anotação salva.' : 'Anotação apagada.');
      },
    });
  }

  /** Toque numa frase: entra ou sai da seleção. */
  function tocarFrase(ev: MouseEvent): boolean {
    const p = pontoDoToque(leitura, ev.clientX, ev.clientY);
    if (!p) return false;
    const f = fraseEm(texto, p.pos, p.bIni, p.bFim);
    if (!f) return false;
    const atuais = modo?.tipo === 'novo' && !modo.arrasto ? modo.faixas : [];
    const ja = atuais.findIndex((x) => x.ini === f.ini && x.fim === f.fim);
    const faixas = ja >= 0 ? atuais.filter((_, i) => i !== ja) : [...atuais, f];
    if (faixas.length) abrirSheet({ tipo: 'novo', faixas, arrasto: false });
    else fecharSheet();
    return true;
  }

  async function tratarClique(ev: MouseEvent): Promise<boolean> {
    const t = ev.target as HTMLElement;
    // painel
    if (sheet.contains(t)) {
      if (t.closest('[data-lg-fechar]')) {
        fecharSheet();
        return true;
      }
      const cor = t.closest<HTMLElement>('[data-lg-cor]')?.dataset.lgCor as CorGrifo | undefined;
      if (cor) {
        if (modo?.tipo === 'novo') {
          const ids = await grifarSelecao(cor);
          fecharSheet();
          if (ligado) pintar(ids);
        } else if (modo?.tipo === 'marca') {
          const d = dia();
          if (d) await salvar(mudarCorMarca(d, modo.id, cor));
          ultimaCor = cor;
          const id = modo.id;
          fecharSheet();
          if (ligado) pintar([id]);
        }
        return true;
      }
      if (t.closest('[data-lg-remover]') && modo?.tipo === 'marca') {
        const d = dia();
        const m = marcaPorId(modo.id);
        fecharSheet();
        if (d && m) {
          await salvar(removerMarca(d, m.id));
          if (ligado) pintar();
          toast(m.nota ? 'Grifo e comentário apagados.' : 'Grifo apagado.');
        }
        return true;
      }
      if (t.closest('[data-lg-comentar]')) {
        let id = modo?.tipo === 'marca' ? modo.id : null;
        if (modo?.tipo === 'novo') {
          const ids = await grifarSelecao(ultimaCor);
          id = ids[0] ?? null;
          if (ligado) pintar(ids);
        }
        fecharSheet();
        const m = id ? marcaPorId(id) : undefined;
        if (m) editarComentario(m);
        return true;
      }
      if (t.closest('[data-lg-copiar]')) {
        const trecho = trechoDoModo().replace(/\s+/g, ' ').trim();
        fecharSheet();
        if (trecho && (await copiar(`“${trecho}”\n${opts.referencia}`))) toast('Trecho copiado.');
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

    if (!leitura.contains(t) || t.closest('[data-ref], a')) return false;
    // durante uma seleção por arrasto, o toque só a desfaz (quem cuida é o sistema)
    if (window.getSelection()?.isCollapsed === false) return false;

    // tocar num trecho grifado
    const mark = t.closest<HTMLElement>('mark.lg');
    if (mark && !(modo?.tipo === 'novo' && !modo.arrasto)) {
      abrirSheet({ tipo: 'marca', id: mark.dataset.g! });
      return true;
    }
    // tocar numa frase
    return tocarFrase(ev);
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

/** Editor de texto (comentário ou anotação), no alto da tela por causa do teclado. */
export function abrirEditor(o: {
  titulo: string;
  trecho?: string;
  /** referência mostrada acima do trecho (ex.: "João 3:16") */
  ref?: string;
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
        <p class="nota-t">${esc(o.titulo)}${o.ref ? ` <small>${esc(o.ref)}</small>` : ''}</p>
        ${o.trecho ? `<p class="nota-trecho"><span class="${o.cor ? `hl-${o.cor}` : ''}">${esc(curto(o.trecho, 220))}</span></p>` : ''}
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
