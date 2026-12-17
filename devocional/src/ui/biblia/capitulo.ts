import {
  notaDosVersos,
  notasDoCapitulo,
  carregarTextoLivro,
  chaveVerso,
  CORES_GRIFO,
  formatarRef,
  livroPorId,
  NOME_COR,
  paragrafosDoCapitulo,
  textoParaCopiar,
  vizinho,
  type CorGrifo,
} from '../../core/biblia';
import { todayISO } from '../../core/dates';
import { comentarNaBiblia, grifar, removerGrifo, setBibliaPos, state } from '../../core/state';
import { abrirEditor } from '../anotar';
import { copiar, esc, html, textoBiblico } from '../dom';
import { toast } from '../feedback';
import { icons } from '../icons';
import { registrarCamada } from '../layers';
import { botoesPaginaHTML, cliquePagina, ligarBotoesPagina } from '../paginar';
import { rotaRetorno, sugerirDirecao, trocarPara, veioDoInicio, voltar, type Rota } from '../router';
import { atualizarControleTamanho, controleTamanhoHTML, tratarCliqueTamanho } from '../text-size';
import type { View } from '../view';


export function capituloView(id: string, cap: number, verso?: number): View {
  return {
    mount(el) {
      let ativo = true;
      const livro = livroPorId(id);
      if (!livro || cap < 1 || cap > livro.caps) {
        trocarPara(livro ? { nome: 'livro', livro: id } : { nome: 'biblia' });
        return () => {};
      }
      const selecionados = new Set<number>();
      let fecharCamada: (() => void) | null = null;

      // ---- onde parou: o primeiro versículo visível abaixo da barra ----
      let ultimoSalvo = 0;
      let timerPos = 0;
      let rastrear = false;
      // aberto pela lição (para conferir um versículo): não mexe em "onde você parou" na Bíblia
      const deLicao = rotaRetorno()?.nome === 'estudo';
      const salvarPos = (v: number) => {
        if (deLicao) return;
        if (v === ultimoSalvo && state.bibliaPos?.em === todayISO()) return;
        ultimoSalvo = v;
        void setBibliaPos({ livro: id, cap, verso: v, em: todayISO() });
      };
      const fundoDaBarra = () => el.querySelector('.bible-bar')?.getBoundingClientRect().bottom ?? 0;
      const versoNoTopo = (): number => {
        const limite = fundoDaBarra() + 8;
        for (const p of el.querySelectorAll<HTMLElement>('.vs')) {
          if (p.getBoundingClientRect().bottom > limite) return Number(p.dataset.v);
        }
        return ultimoSalvo || 1;
      };
      const aoRolar = () => {
        if (!rastrear) return;
        clearTimeout(timerPos);
        timerPos = window.setTimeout(() => salvarPos(versoNoTopo()), 400);
      };
      window.addEventListener('scroll', aoRolar, { passive: true });
      const desligarPag = ligarBotoesPagina(el);

      const render = async () => {
        const texto = await carregarTextoLivro(id);
        if (!ativo) return;
        if (!texto) {
          trocarPara({ nome: 'biblia' });
          return;
        }
        const versos = texto.caps[cap - 1] ?? [];
        const nVersos = versos.filter(Boolean).length;
        const titulo = texto.titulos[String(cap)];
        const ant = vizinho(id, cap, -1);
        const prox = vizinho(id, cap, 1);
        const navBtn = (v: { livro: string; cap: number } | null, d: -1 | 1) =>
          v
            ? `<button type="button" class="btn btn-secondary ch-step" data-ir="${v.livro}.${v.cap}" data-dir="${d}"
                aria-label="${d === -1 ? 'Capítulo anterior' : 'Próximo capítulo'}: ${esc(formatarRef(v.livro, v.cap))}">
                ${d === -1 ? icons.chevronLeft : ''}<span>${esc(formatarRef(v.livro, v.cap))}</span>${d === 1 ? icons.chevronRight : ''}
              </button>`
            : '<span class="ch-step-vazio"></span>';

        el.innerHTML = html`
          <section class="screen chapter enter">
            <header class="bible-bar">
              <button type="button" class="icon-btn" data-back aria-label="${veioDoInicio() ? (rotaRetorno()?.nome === 'home' ? 'Voltar para o início' : 'Voltar para a lição') : `Voltar para os capítulos de ${esc(livro.nome)}`}">${icons.back}</button>
              <button type="button" class="bible-title" data-capitulos aria-label="Escolher outro capítulo de ${esc(livro.nome)}">
                ${esc(livro.nome)} ${cap}
              </button>
              ${controleTamanhoHTML()}
            </header>
            <header class="flow-head">
              <h1 class="flow-title">${esc(livro.nome)} ${cap}</h1>
              <p class="flow-meta">Bíblia Livre · ${nVersos} ${nVersos === 1 ? 'versículo' : 'versículos'}</p>
              <span class="flow-rule" aria-hidden="true"></span>
            </header>
            <article class="bible-text" lang="pt-BR">
              ${titulo ? `<p class="ps-title">${esc(titulo)}</p>` : ''}
              ${paragrafosDoCapitulo(versos)
                .map(
                  (par) =>
                    `<p class="par">${par
                      .map((v) => {
                        const g = state.grifos[chaveVerso(id, cap, v)];
                        const num = v === 1 ? `<span class="vn vn-1">1</span>` : `<sup class="vn">${v}</sup>`;
                        return `<span class="vs" data-v="${v}">${num}<span class="vs-txt${g ? ` hl-${g.cor}` : ''}">${textoBiblico(versos[v - 1])}</span></span>`;
                      })
                      .join(' ')}</p>`,
                )
                .join('')}
            </article>
            <nav class="ch-nav" aria-label="Capítulos">${navBtn(ant, -1)}${navBtn(prox, 1)}</nav>
            <p class="credit">Bíblia Livre (BLIVRE) · CC BY 3.0 BR</p>
          </section>
          ${botoesPaginaHTML(
            ant ? { alvo: `${ant.livro}.${ant.cap}`, rotulo: `Capítulo anterior: ${formatarRef(ant.livro, ant.cap)}` } : null,
            prox ? { alvo: `${prox.livro}.${prox.cap}`, rotulo: `Próximo capítulo: ${formatarRef(prox.livro, prox.cap)}` } : null,
          )}
          <div class="sheet" role="dialog" aria-label="Grifar versículo" aria-hidden="true">
            <div class="sheet-head">
              <strong data-sheet-ref></strong>
              <button type="button" class="icon-btn" data-sheet-close aria-label="Cancelar seleção">${icons.close}</button>
            </div>
            <div class="swatches" role="group" aria-label="Cor do grifo">
              ${CORES_GRIFO.map(
                (c) => `<button type="button" class="swatch sw-${c}" data-cor="${c}" aria-label="Grifar em ${NOME_COR[c].toLowerCase()}">${icons.check}</button>`,
              ).join('')}
              <button type="button" class="swatch sw-remover" data-remover aria-label="Remover grifo">${icons.eraser}</button>
            </div>
            <div class="lg-acoes">
              <button type="button" class="btn btn-secondary" data-comentar>${icons.nota}<span data-comentar-rot>Comentar</span></button>
              <button type="button" class="btn btn-secondary" data-copiar>${icons.copy}<span>Copiar</span></button>
            </div>
          </div>`;

        atualizarControleTamanho(el);
        pintarNotas();
        window.scrollTo(0, 0);
        const alvo = verso ? el.querySelector<HTMLElement>(`.vs[data-v="${verso}"]`) : null;
        salvarPos(alvo ? verso! : 1);
        requestAnimationFrame(() => {
          if (!ativo) return;
          if (alvo) {
            // o versículo logo abaixo da barra fixa, como se a leitura tivesse parado ali
            const y = alvo.getBoundingClientRect().top + window.scrollY - fundoDaBarra() - 12;
            window.scrollTo(0, Math.max(0, y));
            alvo.classList.add('flash');
          }
          // só depois de posicionar passa a acompanhar a rolagem do leitor
          setTimeout(() => (rastrear = ativo), 100);
        });
      };

      const sheet = () => el.querySelector<HTMLElement>('.sheet');

      const atualizarSheet = () => {
        const s = sheet();
        if (!s) return;
        const versos = [...selecionados].sort((a, b) => a - b);
        if (!versos.length) {
          s.classList.remove('open');
          s.setAttribute('aria-hidden', 'true');
          document.body.classList.remove('sheet-open');
          fecharCamada?.();
          fecharCamada = null;
          return;
        }
        s.querySelector('[data-sheet-ref]')!.textContent = formatarRef(id, cap, versos);
        const cores = versos.map((v) => state.grifos[chaveVerso(id, cap, v)]?.cor);
        const corUnica = cores.every((c) => c && c === cores[0]) ? cores[0] : undefined;
        s.querySelectorAll<HTMLElement>('[data-cor]').forEach((b) => {
          b.classList.toggle('on', b.dataset.cor === corUnica);
          b.setAttribute('aria-pressed', String(b.dataset.cor === corUnica));
        });
        (s.querySelector('[data-remover]') as HTMLElement).hidden = !cores.some(Boolean);
        s.querySelector('[data-comentar-rot]')!.textContent = notaDosVersos(state.notasBiblia, id, cap, versos) ? 'Ver comentário' : 'Comentar';
        if (!s.classList.contains('open')) {
          s.classList.add('open');
          s.setAttribute('aria-hidden', 'false');
          document.body.classList.add('sheet-open');
          fecharCamada = registrarCamada(limparSelecao);
        }
      };

      const limparSelecao = () => {
        fecharCamada = null; // já removida da pilha por quem chamou
        selecionados.clear();
        el.querySelectorAll('.vs.sel').forEach((p) => p.classList.remove('sel'));
        atualizarSheet();
      };

      const fecharSelecao = () => {
        selecionados.clear();
        el.querySelectorAll('.vs.sel').forEach((p) => p.classList.remove('sel'));
        atualizarSheet();
      };

      const pintar = () => {
        el.querySelectorAll<HTMLElement>('.vs').forEach((p) => {
          const span = p.querySelector('.vs-txt')!;
          const g = state.grifos[chaveVerso(id, cap, Number(p.dataset.v))];
          span.className = `vs-txt${g ? ` hl-${g.cor}` : ''}`;
        });
      };

      /** Ícone de comentário depois do último versículo comentado. */
      const pintarNotas = () => {
        el.querySelectorAll('.vs-nota').forEach((b) => b.remove());
        for (const [de, n] of notasDoCapitulo(state.notasBiblia, id, cap)) {
          const vs = el.querySelector<HTMLElement>(`.vs[data-v="${Math.min(n.ate, 999)}"]`) ?? el.querySelector<HTMLElement>(`.vs[data-v="${de}"]`);
          vs?.insertAdjacentHTML(
            'beforeend',
            `<button type="button" class="lg-nota vs-nota" data-nota-v="${de}" aria-label="Ver comentário">${icons.nota}</button>`,
          );
        }
      };

      const comentar = (versos: number[]) => {
        const existente = notaDosVersos(state.notasBiblia, id, cap, versos);
        let faixa = [...versos];
        if (existente) {
          const de = Number(existente.chave.split('.')[2]);
          for (let v = de; v <= existente.nota.ate; v++) faixa.push(v);
        }
        faixa = [...new Set(faixa)].sort((a, b) => a - b);
        void carregarTextoLivro(id).then((texto) => {
          if (!ativo) return;
          const corpo = faixa.map((v) => texto?.caps[cap - 1]?.[v - 1] ?? '').join(' ');
          abrirEditor({
            titulo: 'Comentário',
            ref: formatarRef(id, cap, faixa),
            trecho: corpo,
            cor: state.grifos[chaveVerso(id, cap, faixa[0])]?.cor,
            valor: existente?.nota.texto ?? '',
            placeholder: 'O que este versículo diz para você?',
            podeApagar: !!existente,
            async salvar(v) {
              await comentarNaBiblia(id, cap, faixa, v);
              if (!ativo) return;
              pintarNotas();
              toast(v.trim() ? 'Comentário salvo.' : 'Comentário apagado.');
            },
          });
        });
      };

      el.onclick = async (e) => {
        const t = e.target as HTMLElement;
        if (await tratarCliqueTamanho(t, el)) return;
        const notaV = t.closest<HTMLElement>('[data-nota-v]')?.dataset.notaV;
        if (notaV) return comentar([Number(notaV)]);
        if (t.closest('[data-comentar]')) {
          const versos = [...selecionados].sort((a, b) => a - b);
          fecharSelecao();
          return comentar(versos);
        }
        if (t.closest('[data-back]') && veioDoInicio()) return voltar(rotaRetorno()!);
        if (t.closest('[data-back]') || t.closest('[data-capitulos]')) {
          return trocarPara({ nome: 'livro', livro: id });
        }
        const pag = cliquePagina(t);
        const ir = pag?.alvo ?? t.closest<HTMLElement>('[data-ir]')?.dataset.ir;
        if (ir) {
          const [l, c] = ir.split('.');
          const dir = pag?.dir ?? (t.closest<HTMLElement>('[data-ir]')?.dataset.dir === '-1' ? -1 : 1);
          sugerirDirecao(dir < 0 ? 'voltar' : 'avancar');
          return trocarPara({ nome: 'capitulo', livro: l, cap: Number(c) } as Rota);
        }
        if (t.closest('[data-sheet-close]')) return fecharSelecao();

        const cor = t.closest<HTMLElement>('[data-cor]')?.dataset.cor as CorGrifo | undefined;
        if (cor) {
          const chaves = [...selecionados].map((v) => chaveVerso(id, cap, v));
          await grifar(chaves, cor);
          pintar();
          return fecharSelecao();
        }
        if (t.closest('[data-remover]')) {
          await removerGrifo([...selecionados].map((v) => chaveVerso(id, cap, v)));
          pintar();
          return fecharSelecao();
        }
        if (t.closest('[data-copiar]')) {
          const texto = await carregarTextoLivro(id);
          if (texto && (await copiar(textoParaCopiar(id, cap, [...selecionados], texto)))) {
            toast('Versículo copiado.');
          } else {
            toast('Não foi possível copiar.', 'erro');
          }
          return fecharSelecao();
        }

        const vs = t.closest<HTMLElement>('.vs');
        if (vs) {
          const v = Number(vs.dataset.v);
          if (selecionados.has(v)) selecionados.delete(v);
          else selecionados.add(v);
          vs.classList.toggle('sel', selecionados.has(v));
          vs.classList.remove('flash');
          atualizarSheet();
        }
      };

      void render();

      return () => {
        if (rastrear) {
          clearTimeout(timerPos);
          salvarPos(versoNoTopo());
        }
        ativo = false;
        rastrear = false;
        window.removeEventListener('scroll', aoRolar);
        desligarPag();
        el.onclick = null;
        fecharCamada?.();
        document.body.classList.remove('sheet-open');
      };
    },
  };
}
