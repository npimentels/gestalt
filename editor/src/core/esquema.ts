/**
 * O que a IA devolve para cada foto (saída estruturada, validada pelo SDK) e as
 * instruções de transcrição. Módulo puro.
 */
import * as z from 'zod';

export const TrechoSchema = z.object({
  continua_da_foto_anterior: z
    .boolean()
    .describe('true se o trecho começa sem título/data, no meio de um devocional que começou numa página anterior'),
  comeca_no_meio_de_paragrafo: z
    .boolean()
    .describe('true se a primeira linha do texto continua um parágrafo da página anterior'),
  dia: z.number().nullable().describe('dia do mês impresso no topo do devocional; null se não aparece'),
  mes: z.number().nullable().describe('mês (1 a 12) impresso no topo do devocional; null se não aparece'),
  titulo: z.string().describe('título do devocional; "" se não aparece'),
  versiculo: z.string().describe('versículo bíblico de abertura, sem as aspas de fora; "" se não aparece'),
  referencia: z.string().describe('referência do versículo como impressa; "" se não aparece'),
  texto: z.string().describe('corpo do devocional visível nesta foto, parágrafos separados por linha em branco'),
  categoria_sugerida: z.string().describe('tema curto (1 ou 2 palavras); "" se o trecho é só continuação'),
});

export const LeituraFotoSchema = z.object({
  pagina_de_devocional: z.boolean().describe('false se a foto não mostra uma página de devocional legível'),
  trechos: z.array(TrechoSchema).describe('um item por devocional que aparece na foto, na ordem de leitura'),
  duvidas: z.array(z.string()).describe('leituras incertas: "parágrafo N: \'trecho\' — motivo"'),
});

export type Trecho = z.infer<typeof TrechoSchema>;
export type LeituraFoto = z.infer<typeof LeituraFotoSchema>;

export const CATEGORIAS_PADRAO = [
  'Fé', 'Oração', 'Esperança', 'Amor', 'Perdão', 'Família', 'Igreja', 'Missão', 'Gratidão',
  'Obediência', 'Graça', 'Confiança', 'Sabedoria', 'Salvação', 'Santidade', 'Vida cristã',
];

/** Instruções fixas (não mudam entre fotos, a não ser a lista de categorias). */
export function instrucoes(categorias: string[]): string {
  return `Você transcreve fotos de páginas de livros de devocionais diários (meditações cristãs) em português, para um app de leitura pessoal. O objetivo é a transcrição mais fiel possível: o texto no app precisa ser idêntico ao impresso.

Regras de transcrição:
- Copie as palavras exatamente como estão impressas. Não corrija, não atualize a ortografia, não resuma, não reescreva e não complete o que não aparece na foto.
- Junte as linhas de um mesmo parágrafo numa linha só. Separe parágrafos com uma linha em branco.
- Palavra cortada com hífen no fim da linha ("conver-" e "são" na linha seguinte) volta a ser uma palavra só ("conversão"). Hífens que fazem parte da palavra ("disse-lhe", "guarda-chuva") ficam.
- Mantenha pontuação, travessões, aspas e maiúsculas como impressos, inclusive "SENHOR" em maiúsculas. Itálico e negrito viram texto normal.
- Ignore o que não faz parte do devocional: número de página, cabeçalho ou rodapé com o nome do livro ou do mês, a página vizinha cortada na borda da foto, dedos, sombras.
- Se a foto mostra duas páginas, leia primeiro a da esquerda e depois a da direita.

Cada devocional que aparece na foto vira um trecho, na ordem de leitura. Campos:
- dia, mes: a data impressa no topo do devocional ("1º de dezembro" → dia 1, mes 12; "Terça-feira, 15 de março" → dia 15, mes 3). null se a data não aparece neste trecho.
- titulo: o título. Se estiver todo em maiúsculas, escreva com as maiúsculas normais do português (primeira letra e nomes próprios). "" se não aparece.
- versiculo: o versículo bíblico de abertura, sem as aspas de fora. "" se não aparece.
- referencia: a referência desse versículo como impressa (ex.: "Atos 9:3, 4"). "" se não aparece.
- texto: o corpo do devocional visível nesta foto, sem data, título, versículo e referência de abertura.
- continua_da_foto_anterior: true quando o trecho começa no meio de um devocional (topo da página sem data nem título).
- comeca_no_meio_de_paragrafo: true quando a primeira linha do texto continua uma frase da página anterior.
- categoria_sugerida: um tema curto, de preferência um destes: ${categorias.join(', ')}. "" se o trecho é só continuação.

duvidas: para cada palavra ou trecho que você não leu com segurança (borrado, cortado, reflexo, dobra da página), escreva "parágrafo N: 'trecho' — motivo" e use no texto a leitura mais provável. Lista vazia se tudo estiver legível.

pagina_de_devocional: false se a foto não mostra uma página de devocional legível; nesse caso, trechos vazio e o motivo em duvidas.`;
}
