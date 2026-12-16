/** Pergunta (ou muda) o nome usado na saudação da tela inicial. */
import { NOME_MAX } from '../core/saudacao';
import { setNome, state } from '../core/state';
import { esc } from './dom';
import { toast } from './feedback';
import { abrirFolha } from './folha';
import { icons } from './icons';

export function abrirNome(primeiraVez = false) {
  const folha = abrirFolha({
    rotulo: 'Seu nome',
    posicao: 'topo',
    html: `
      <form class="nome-form" data-nome-form>
        <div class="nome-ic">${icons.sun}</div>
        <p class="nome-t">${primeiraVez ? 'Como podemos te chamar?' : 'Seu nome'}</p>
        <p class="nome-s">${
          primeiraVez
            ? 'Seu nome aparece na saudação da tela inicial. Dá para mudar depois no Menu.'
            : 'Aparece na saudação da tela inicial. Deixe em branco para não usar nome.'
        }</p>
        <input class="campo-nome" name="nome" value="${esc(state.nome)}" maxlength="${NOME_MAX}"
          autocomplete="given-name" autocapitalize="words" enterkeyhint="done" placeholder="Seu nome" aria-label="Seu nome" />
        <button type="submit" class="btn btn-primary btn-block">${primeiraVez ? 'Continuar' : 'Salvar'}</button>
        <button type="button" class="btn btn-ghost btn-block" data-folha-fechar>${primeiraVez ? 'Agora não' : 'Cancelar'}</button>
      </form>`,
    aoFechar() {
      // "Agora não" também conta como perguntado: não insiste a cada abertura
      if (primeiraVez && !state.nomePerguntado) void setNome('');
    },
  });
  const form = folha.el.querySelector<HTMLFormElement>('[data-nome-form]')!;
  const input = form.querySelector<HTMLInputElement>('input')!;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    await setNome(input.value);
    folha.fechar();
    if (!primeiraVez) toast(state.nome ? `Pronto, ${state.nome}!` : 'Nome removido.');
  });
  if (!primeiraVez) setTimeout(() => input.focus(), 280);
}
