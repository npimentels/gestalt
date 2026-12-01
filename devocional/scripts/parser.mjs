// Parser do formato de texto simples dos devocionais (funções puras, sem I/O).

export const PUBLICOS = ['adulto', 'jovem', 'mulher'];
export const CAMPOS = ['categoria', 'titulo', 'versiculo', 'referencia', 'texto'];
const PLACEHOLDER = /COLE AQUI/i;

const DIAS_NO_MES = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/** "MM-DD" válida? 02-29 é aceita (só aparece em anos bissextos). */
export function chaveValida(chave) {
  const m = /^(\d{2})-(\d{2})$/.exec(chave);
  if (!m) return false;
  const mes = Number(m[1]);
  const dia = Number(m[2]);
  return mes >= 1 && mes <= 12 && dia >= 1 && dia <= DIAS_NO_MES[mes - 1];
}

/** Linhas → parágrafos separados por "\n\n". Linhas de um mesmo parágrafo viram uma só. */
export function normalizarTexto(linhas) {
  const paragrafos = [];
  let atual = [];
  for (const linha of linhas) {
    const t = linha.trim();
    if (t === '') {
      if (atual.length) paragrafos.push(atual.join(' '));
      atual = [];
    } else {
      atual.push(t);
    }
  }
  if (atual.length) paragrafos.push(atual.join(' '));
  return paragrafos.join('\n\n');
}

/**
 * Lê um texto no formato:
 *
 *   ### JOVEM            (opcional; troca o público dos blocos seguintes)
 *   === 09-10 ===
 *   categoria: ...
 *   titulo: ...
 *   versiculo: ...
 *   referencia: ...
 *   texto:
 *   Parágrafo 1
 *
 *   Parágrafo 2
 *
 * @param {string} conteudo
 * @param {string} [publicoPadrao='adulto'] público dos blocos antes de qualquer "### TITULO"
 * @param {string} [origem=''] nome do arquivo (para as mensagens)
 * @returns {{ dados: Record<string, Record<string, object>>, avisos: string[] }}
 */
export function parseConteudo(conteudo, publicoPadrao = 'adulto', origem = '') {
  const dados = { adulto: {}, jovem: {}, mulher: {} };
  const avisos = [];
  const pref = origem ? `${origem}: ` : '';
  const linhas = conteudo.replace(/^﻿/, '').replace(/\r\n?/g, '\n').split('\n');

  let publico = publicoPadrao;
  let bloco = null; // { chave, linha, publico, campos, textoLinhas, emTexto }

  const fechar = () => {
    if (!bloco) return;
    const b = bloco;
    bloco = null;
    const onde = `${pref}bloco ${b.chave} (${b.publico}, linha ${b.linha})`;
    if (b.textoLinhas) b.campos.texto = normalizarTexto(b.textoLinhas);

    if (!chaveValida(b.chave)) {
      avisos.push(`${onde}: data inválida "${b.chave}" — ignorado.`);
      return;
    }
    const faltando = CAMPOS.filter((c) => !b.campos[c] || !b.campos[c].trim());
    if (faltando.length) {
      avisos.push(`${onde}: incompleto, falta ${faltando.join(', ')} — ignorado.`);
      return;
    }
    if (CAMPOS.some((c) => PLACEHOLDER.test(b.campos[c]))) {
      avisos.push(`${onde}: ainda contém "COLE AQUI" — ignorado.`);
      return;
    }
    if (dados[b.publico][b.chave]) {
      avisos.push(`${onde}: data repetida no arquivo — a última versão foi mantida.`);
    }
    dados[b.publico][b.chave] = Object.fromEntries(CAMPOS.map((c) => [c, b.campos[c].trim()]));
  };

  linhas.forEach((linha, i) => {
    const nLinha = i + 1;

    const secao = /^\s*###\s*(.+?)\s*#*\s*$/.exec(linha);
    if (secao) {
      fechar();
      const nome = secao[1]
        .toLowerCase()
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '');
      if (PUBLICOS.includes(nome)) {
        publico = nome;
      } else {
        avisos.push(`${pref}linha ${nLinha}: seção desconhecida "${secao[1]}" — blocos seguintes ignorados.`);
        publico = null;
      }
      return;
    }

    const cab = /^\s*===\s*(.*?)\s*===\s*$/.exec(linha);
    if (cab) {
      fechar();
      if (publico) {
        bloco = { chave: cab[1], linha: nLinha, publico, campos: {}, textoLinhas: null };
      }
      return;
    }

    if (!bloco) {
      if (linha.trim() && publico) {
        avisos.push(`${pref}linha ${nLinha}: texto fora de um bloco "=== MM-DD ===" — ignorado.`);
      }
      return;
    }

    if (bloco.textoLinhas) {
      bloco.textoLinhas.push(linha);
      return;
    }

    const campo = /^\s*(categoria|titulo|título|versiculo|versículo|referencia|referência|texto)\s*:\s*(.*)$/i.exec(linha);
    if (campo) {
      const nome = campo[1]
        .toLowerCase()
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '');
      if (nome === 'texto') {
        bloco.textoLinhas = campo[2].trim() ? [campo[2]] : [];
      } else {
        bloco.campos[nome] = campo[2].trim();
      }
    } else if (linha.trim()) {
      avisos.push(`${pref}linha ${nLinha}: linha não reconhecida no bloco ${bloco.chave} — ignorada.`);
    }
  });
  fechar();

  return { dados, avisos };
}

/** Mescla: mesma chave é sobrescrita, o resto é preservado. Retorna JSON ordenado por data. */
export function mesclar(existente, novo) {
  const tudo = { ...existente, ...novo };
  return Object.fromEntries(Object.keys(tudo).sort().map((k) => [k, tudo[k]]));
}
