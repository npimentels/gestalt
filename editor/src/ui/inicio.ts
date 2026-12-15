import { PUBLICO_LABEL, PUBLICOS } from '../../../devocional/src/core/reading';
import { esc } from '../../../devocional/src/ui/dom';
import { toast } from '../../../devocional/src/ui/feedback';
import {
  adicionarFotos,
  aoMudar,
  cancelarFila,
  diasRepetidos,
  estado,
  excluirRascunhos,
  MAX_FOTOS_POR_VEZ,
  novoRascunho,
  pularFoto,
  salvarConfig,
  tentarDeNovo,
} from '../core/editor';
import { pendencias } from '../core/montagem';
import type { Publico, Rascunho } from '../core/tipos';
import { confirmar } from '../../../devocional/src/ui/feedback';
import { exportar } from './exportar';
import { publicarOnline } from './publicar';
import { ic } from './icones';
import { MESES_CURTOS } from './datas';
import { ir } from './rotas';

function progresso() {
  const lotes = [...new Set(estado.fila.map((i) => i.lote))];
  let total = 0;
  let feitas = 0;
  for (const l of lotes) {
    const itens = estado.fila.filter((i) => i.lote === l);
    const n = Math.max(...itens.map((i) => i.ordem)) + 1;
    total += n;
    feitas += n - itens.filter((i) => i.status !== 'pronta').length;
  }
  return { total, feitas };
}

function cartaoFila(): string {
  if (estado.preparando) {
    return `<section class="card fila"><div class="fila-top"><strong>${esc(estado.preparando)}</strong></div>
      <div class="barra barra-viva"><span></span></div></section>`;
  }
  if (!estado.fila.length) return '';
  const { total, feitas } = progresso();
  const lendo = estado.fila.filter((i) => i.status === 'lendo');
  const erros = estado.fila.filter((i) => i.status === 'erro');
  const esperando = estado.fila.filter((i) => i.status === 'esperando').length;
  const titulo = estado.pausa ? 'Leitura parada' : lendo.length ? 'Lendo as fotos…' : erros.length ? 'Algumas fotos falharam' : 'Na fila';
  return `
    <section class="card fila" aria-live="polite">
      <div class="fila-top"><strong>${titulo}</strong><span class="muted">${feitas} de ${total}</span></div>
      <div class="barra${lendo.length ? ' barra-viva' : ''}"><span style="width:${total ? Math.round((feitas / total) * 100) : 0}%"></span></div>
      ${!estado.config.chave ? `<p class="fila-erro">Coloque sua chave da Anthropic nas configurações para começar.</p>` : ''}
      ${estado.pausa ? `<p class="fila-erro">${esc(estado.pausa)}</p>` : ''}
      ${
        erros.length
          ? `<ul class="fila-lista">${erros
              .map(
                (i) => `<li><div><strong>Foto ${i.ordem + 1}</strong>${i.erro && i.erro !== estado.pausa ? `<small>${esc(i.erro)}</small>` : ''}</div>
                  <button type="button" class="mini" data-acao="repetir" data-id="${i.id}">Tentar de novo</button>
                  <button type="button" class="mini mini-ghost" data-acao="pular" data-id="${i.id}">Pular</button></li>`,
              )
              .join('')}</ul>`
          : ''
      }
      <p class="fila-nota muted">${
        lendo.length || esperando
          ? `Deixe o app aberto. ${esperando ? `${esperando} ${esperando === 1 ? 'foto espera' : 'fotos esperam'} a vez.` : ''}`
          : erros.length
            ? 'As fotos seguintes esperam estas para montar os devocionais na ordem.'
            : ''
      }</p>
      <div class="fila-acoes">
        ${estado.pausa || erros.length > 1 ? `<button type="button" class="btn btn-secondary" data-acao="repetir">${ic.retry}Tentar todas de novo</button>` : ''}
        <button type="button" class="btn btn-ghost" data-acao="cancelar">Parar e descartar o resto</button>
      </div>
    </section>`;
}

function linha(r: Rascunho, repetidos: Set<string>): string {
  const falta = pendencias(r);
  const chips: string[] = [];
  if (r.revisado) chips.push(`<span class="chip chip-ok">${ic.check}Revisado</span>`);
  else chips.push(`<span class="chip">A revisar</span>`);
  if (falta.length) chips.push(`<span class="chip chip-aviso">Falta ${esc(falta.join(', '))}</span>`);
  else if (r.duvidas.length && !r.revisado) chips.push(`<span class="chip chip-aviso">${r.duvidas.length} ${r.duvidas.length === 1 ? 'dúvida' : 'dúvidas'}</span>`);
  if (r.mmdd && repetidos.has(`${r.publico}/${r.mmdd}`)) chips.push(`<span class="chip chip-aviso">Dia repetido</span>`);
  if (r.exportado_em) chips.push(`<span class="chip">Enviado</span>`);
  const [mm, dd] = r.mmdd ? r.mmdd.split('-') : ['', ''];
  return `
    <li>
      <button type="button" class="ras${r.revisado ? ' is-ok' : ''}" data-abrir="${r.id}">
        <span class="ras-dia">${r.mmdd ? `${Number(dd)}<small>${MESES_CURTOS[Number(mm) - 1]}</small>` : '?'}</span>
        <span class="ras-corpo">
          <strong>${esc(r.titulo || 'Sem título')}</strong>
          <span class="ras-cat">${esc(r.categoria || 'Sem categoria')}</span>
          <span class="chips">${chips.join('')}</span>
        </span>
      </button>
    </li>`;
}

function listaRascunhos(): string {
  const rs = estado.rascunhos;
  if (!rs.length) {
    return `<div class="empty">
      <div class="empty-icon">${ic.camera}</div>
      <p class="empty-title">Nenhum devocional ainda</p>
      <p class="empty-sub">Adicione as fotos das páginas: cada devocional lido aparece aqui para você revisar.</p>
    </div>`;
  }
  const repetidos = diasRepetidos();
  const porPublico = PUBLICOS.map((p) => ({
    p,
    itens: rs
      .filter((r) => r.publico === p)
      .sort((a, b) => (a.mmdd || '99').localeCompare(b.mmdd || '99') || a.criado_em - b.criado_em),
  })).filter((g) => g.itens.length);
  const aRevisar = rs.filter((r) => !r.revisado).length;
  const exportados = rs.filter((r) => r.exportado_em).length;
  return `
    <div class="lista-top">
      <p class="muted">${rs.length} ${rs.length === 1 ? 'devocional' : 'devocionais'}${aRevisar ? ` · ${aRevisar} a revisar` : ' · tudo revisado'}</p>
      ${exportados ? `<button type="button" class="mini mini-ghost" data-acao="limpar">Remover os já enviados</button>` : ''}
    </div>
    ${porPublico
      .map(
        (g) => `
        ${porPublico.length > 1 || g.p !== 'adulto' ? `<p class="ed-label">${PUBLICO_LABEL[g.p]}</p>` : ''}
        <ul class="ras-lista">${g.itens.map((r) => linha(r, repetidos)).join('')}</ul>`,
      )
      .join('')}`;
}

export function inicioView(el: HTMLElement) {
  const render = () => {
    const prontos = estado.rascunhos.filter((r) => !pendencias(r).length).length;
    el.innerHTML = `
      <div class="screen">
        <header class="ed-head">
          <div>
            <h1 class="ed-title">Editor</h1>
            <p class="muted">Devocionais para o app</p>
          </div>
          <button type="button" class="icon-btn" data-acao="config" aria-label="Configurações">${ic.gear}</button>
        </header>

        ${
          !estado.config.chave
            ? `<button type="button" class="card aviso-chave" data-acao="config">
                ${ic.key}<span><strong>Configure a leitura de fotos</strong><small>Coloque sua chave da Anthropic para o Claude ler as páginas.</small></span>${ic.chevronRight}
              </button>`
            : ''
        }

        <section class="card add">
          <p class="ed-label">Público das próximas fotos</p>
          <div class="segmented" role="group" aria-label="Público">
            ${PUBLICOS.map(
              (p) => `<button type="button" data-publico="${p}" class="${estado.config.publico === p ? 'active' : ''}" aria-pressed="${estado.config.publico === p}">${PUBLICO_LABEL[p]}</button>`,
            ).join('')}
          </div>
          <label class="btn btn-primary btn-block add-fotos${estado.preparando ? ' is-off' : ''}">
            ${ic.camera}<span>Adicionar fotos</span>
            <input type="file" accept="image/*" multiple hidden data-fotos ${estado.preparando ? 'disabled' : ''} />
          </label>
          <p class="add-nota muted">Escolha as páginas na ordem do livro (até ${MAX_FOTOS_POR_VEZ} de uma vez). Cada foto custa cerca de US$ 0,10.</p>
          <button type="button" class="btn btn-ghost btn-block" data-acao="novo">${ic.pencil}Digitar um devocional</button>
        </section>

        ${cartaoFila()}

        <section class="lista">${listaRascunhos()}</section>
      </div>
      ${
        estado.rascunhos.length
          ? estado.config.token
            ? `<div class="rodape-fixo"><div class="rodape-linha">
                <button type="button" class="btn btn-primary" data-acao="publicar" ${prontos ? '' : 'disabled'}>
                  ${ic.cloud}Publicar${prontos ? ` (${prontos})` : ''}</button>
                <button type="button" class="btn btn-secondary btn-icone" data-acao="exportar" ${prontos ? '' : 'disabled'} aria-label="Salvar arquivo">${ic.share}</button>
              </div></div>`
            : `<div class="rodape-fixo"><button type="button" class="btn btn-primary btn-block" data-acao="exportar" ${prontos ? '' : 'disabled'}>
              ${ic.share}Enviar para o app${prontos ? ` (${prontos})` : ''}</button></div>`
          : ''
      }`;
  };

  const onClick = async (e: MouseEvent) => {
    const t = e.target as HTMLElement;
    const abrir = t.closest<HTMLElement>('[data-abrir]');
    if (abrir) return ir({ tela: 'rascunho', id: abrir.dataset.abrir! });
    const pub = t.closest<HTMLElement>('[data-publico]');
    if (pub) return salvarConfig({ publico: pub.dataset.publico as Publico });
    const b = t.closest<HTMLElement>('[data-acao]');
    if (!b) return;
    switch (b.dataset.acao) {
      case 'config':
        return ir({ tela: 'config' });
      case 'novo':
        return ir({ tela: 'rascunho', id: novoRascunho().id });
      case 'repetir':
        return tentarDeNovo(b.dataset.id);
      case 'pular':
        if (
          await confirmar({
            titulo: 'Pular esta foto?',
            mensagem: 'O texto dela não entra. Se um devocional continuava nela, você completa depois na revisão.',
            ok: 'Pular',
          })
        )
          await pularFoto(b.dataset.id!);
        return;
      case 'cancelar':
        if (
          await confirmar({
            titulo: 'Parar a leitura?',
            mensagem: 'As fotos que ainda não foram lidas saem da fila. Os devocionais já montados continuam aqui.',
            ok: 'Parar',
          })
        )
          await cancelarFila();
        return;
      case 'exportar':
        return exportar();
      case 'publicar':
        return publicarOnline();
      case 'limpar': {
        const ids = estado.rascunhos.filter((r) => r.exportado_em).map((r) => r.id);
        if (
          await confirmar({
            titulo: `Remover ${ids.length} do editor?`,
            mensagem: 'Eles já foram enviados ao app (ou publicados). Saem só daqui do editor, junto com as fotos.',
            ok: 'Remover',
          })
        ) {
          await excluirRascunhos(ids);
          toast('Removidos do editor.');
        }
        return;
      }
    }
  };

  const onChange = async (e: Event) => {
    const input = e.target as HTMLInputElement;
    if (!input.matches('[data-fotos]') || !input.files?.length) return;
    const arquivos = [...input.files];
    input.value = '';
    if (arquivos.length > MAX_FOTOS_POR_VEZ) {
      toast(`Só as primeiras ${MAX_FOTOS_POR_VEZ} fotos entram desta vez. Adicione o resto depois.`, 'erro');
    }
    const { aceitas, recusadas } = await adicionarFotos(arquivos);
    if (recusadas.length) toast(`${recusadas.length} ${recusadas.length === 1 ? 'arquivo não é foto válida' : 'arquivos não são fotos válidas'} e ficaram de fora.`, 'erro');
    else if (aceitas) toast(`${aceitas} ${aceitas === 1 ? 'foto na fila' : 'fotos na fila'}.`);
  };

  el.addEventListener('click', onClick);
  el.addEventListener('change', onChange);
  render();
  const sair = aoMudar(render);
  return () => {
    sair();
    el.removeEventListener('click', onClick);
    el.removeEventListener('change', onChange);
  };
}
