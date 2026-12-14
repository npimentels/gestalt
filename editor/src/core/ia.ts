/**
 * Leitura de uma foto pela API do Claude (saída estruturada).
 *
 * A chave fica só neste celular (armazenamento privado do app) e é enviada
 * direto para a API da Anthropic. Por isso o SDK roda com `dangerouslyAllowBrowser`:
 * é um app pessoal, e a chave é do próprio usuário.
 */
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { instrucoes, LeituraFotoSchema, type LeituraFoto } from './esquema';

export const MODELO = 'claude-opus-5-5';
/** Preço por milhão de tokens (US$), para a estimativa de gasto mostrada no app. */
export const PRECO = { entrada: 4, saida: 20 };

export interface Uso {
  entrada: number;
  saida: number;
}

/** Erro já com mensagem para o usuário. `parar` = não adianta tentar as outras fotos. */
export class ErroLeitura extends Error {
  constructor(
    mensagem: string,
    readonly parar = false,
  ) {
    super(mensagem);
  }
}

function cliente(chave: string) {
  return new Anthropic({
    apiKey: chave,
    dangerouslyAllowBrowser: true,
    maxRetries: 4, // o SDK espera e tenta de novo em limite de uso (429), sobrecarga e falha de rede
    timeout: 5 * 60_000,
  });
}

export async function lerFoto(
  chave: string,
  jpegBase64: string,
  categorias: string[],
  posicao: { n: number; total: number },
  signal?: AbortSignal,
): Promise<{ leitura: LeituraFoto; uso: Uso }> {
  let msg;
  try {
    msg = await cliente(chave).beta.messages.parse(
      {
        model: MODELO,
        max_tokens: 16000,
        // se o filtro de segurança recusar por engano, a própria API tenta de novo em outro modelo
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: {
          effort: 'high', // precisão acima de velocidade
          format: betaZodOutputFormat(LeituraFotoSchema),
        },
        system: instrucoes(categorias),
        messages: [
          {
            role: 'user',
            content: [
              { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: jpegBase64 } },
              { type: 'text', text: `Transcreva esta foto (foto ${posicao.n} de ${posicao.total} do lote).` },
            ],
          },
        ],
      },
      { signal },
    );
  } catch (e) {
    throw traduzirErro(e);
  }
  const uso = { entrada: msg.usage.input_tokens, saida: msg.usage.output_tokens };
  if (msg.stop_reason === 'refusal') throw new ErroLeitura('A IA não aceitou ler esta foto. Tente outra foto da página.');
  if (msg.stop_reason === 'max_tokens') throw new ErroLeitura('A resposta ficou longa demais. Tire a foto de uma página por vez.');
  if (!msg.parsed_output) throw new ErroLeitura('A resposta da IA veio num formato inesperado. Tente de novo.');
  return { leitura: msg.parsed_output, uso };
}

/** Confere a chave sem gastar: consultar um modelo não é cobrado. */
export async function testarChave(chave: string): Promise<void> {
  try {
    await cliente(chave).models.retrieve(MODELO);
  } catch (e) {
    throw traduzirErro(e);
  }
}

function traduzirErro(e: unknown): ErroLeitura {
  if (e instanceof ErroLeitura) return e;
  if (e instanceof Anthropic.APIUserAbortError) return new ErroLeitura('Leitura cancelada.', true);
  if (e instanceof Anthropic.AuthenticationError) {
    return new ErroLeitura('Chave da API inválida. Confira em Configurações.', true);
  }
  if (e instanceof Anthropic.PermissionDeniedError) {
    return new ErroLeitura('Esta chave não tem permissão para usar o modelo. Confira sua conta na Anthropic.', true);
  }
  if (e instanceof Anthropic.RateLimitError) {
    return new ErroLeitura('Limite de uso da sua conta atingido. Espere alguns minutos e toque em "Tentar de novo".', true);
  }
  if (e instanceof Anthropic.BadRequestError) {
    // ex.: sem crédito na conta, imagem recusada — a mensagem da API diz o motivo
    return new ErroLeitura(`A API recusou o pedido: ${motivo(e)}`, true);
  }
  if (e instanceof Anthropic.APIConnectionError) {
    return new ErroLeitura('Sem conexão com a internet (ou a API não respondeu). Tente de novo.', true);
  }
  if (e instanceof Anthropic.APIError) {
    return new ErroLeitura(`Erro da API (${e.status ?? 'sem status'}). Tente de novo em instantes.`);
  }
  return new ErroLeitura('Não foi possível ler esta foto.');
}

/** Só a frase de erro que a API mandou, sem o JSON em volta. */
function motivo(e: InstanceType<typeof Anthropic.APIError>): string {
  const corpo = e.error as { error?: { message?: unknown } } | undefined;
  const m = corpo?.error?.message;
  return typeof m === 'string' && m ? m : e.message;
}

export const custoEstimado = (u: Uso) => (u.entrada * PRECO.entrada + u.saida * PRECO.saida) / 1e6;
