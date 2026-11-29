// Chamada de IA de texto, num lugar só.
//
// O modelo decide o provedor: "claude-..." vai direto para a API da Anthropic
// (segredo ANTHROPIC_API_KEY); qualquer outro ("google/gemini-...") vai pelo
// gateway da Lovable (LOVABLE_API_KEY), como antes. Cada função escolhe o modelo
// por uma variável (ANALYSIS_MODEL, LIVE_COACH_MODEL...), sem mudar código.
//
// Se o Claude não estiver disponível (sem chave, recusa, erro, limite), a
// chamada cai no modelo de reserva pelo gateway: a análise e a dica não deixam
// de sair por causa de um provedor.

import Anthropic from "npm:@anthropic-ai/sdk@1.8.0";

export type MensagemIa = { role: "user" | "assistant"; content: string };

export interface PedidoIa {
  /** "claude-sonnet-5-5", "claude-haiku-5-5"... ou um modelo do gateway ("google/gemini-2.5-flash"). */
  modelo: string;
  /** Modelo do gateway usado quando o Claude não responde. */
  reserva: string;
  system: string;
  mensagens: MensagemIa[];
  /** A resposta deve ser um objeto JSON. */
  json?: boolean;
  /** Pouco raciocínio e resposta curta (dica ao vivo). */
  rapido?: boolean;
  maxTokens?: number;
  /** Só no gateway: os modelos atuais do Claude não aceitam temperatura. */
  temperatura?: number;
}

export interface RespostaIa {
  ok: boolean;
  status: number;
  texto: string;
  provedor: "anthropic" | "lovable-gateway";
  /** Modelo que respondeu de fato (o de reserva, se o Claude falhou). */
  modelo: string;
  /** Tokens de entrada já no preço normal (cache lido conta 10%, cache gravado 125%). */
  entrada: number;
  saida: number;
  erro?: string;
}

export const ehClaude = (modelo: string) => /^claude-/.test(modelo);

/** US$ por milhão de tokens (entrada, saída). Tabela de nov/2026. */
export function precoDoModelo(modelo: string): { entrada: number; saida: number } {
  const m = modelo.toLowerCase();
  if (m.includes("claude-haiku")) return { entrada: 0.1, saida: 0.5 };
  if (m.includes("claude-sonnet")) return { entrada: 2, saida: 10 };
  if (m.includes("claude-opus")) return { entrada: 4, saida: 20 };
  if (m.includes("flash-lite")) return { entrada: 0.1, saida: 0.4 };
  if (m.includes("pro")) return { entrada: 1.25, saida: 10 };
  return { entrada: 0.3, saida: 2.5 }; // Gemini Flash
}

export const custoEstimado = (r: Pick<RespostaIa, "modelo" | "entrada" | "saida">) => {
  const p = precoDoModelo(r.modelo);
  return (r.entrada * p.entrada + r.saida * p.saida) / 1e6;
};

const SO_JSON = "\n\nResponda somente com o objeto JSON pedido, sem texto antes ou depois e sem blocos de código.";

// Modelos com troca automática no servidor quando recusam (Haiku não tem).
const COM_FALLBACK = /^claude-(opus|sonnet)-5-5/;

async function viaClaude(p: PedidoIa, chave: string): Promise<RespostaIa> {
  const client = new Anthropic({
    apiKey: chave,
    // A dica ao vivo não pode esperar: sem novas tentativas e com prazo curto.
    maxRetries: p.rapido ? 0 : 2,
    timeout: p.rapido ? 20_000 : 600_000,
  });
  const corpo = {
    model: p.modelo,
    max_tokens: p.maxTokens ?? (p.rapido ? 2000 : 16000),
    // O system é o mesmo em várias chamadas seguidas (dicas da mesma reunião):
    // fica em cache e custa 10% nas próximas.
    system: [{ type: "text" as const, text: p.system + (p.json ? SO_JSON : ""), cache_control: { type: "ephemeral" as const } }],
    messages: p.mensagens,
    output_config: { effort: p.rapido ? "low" : "medium" },
  };
  // deno-lint-ignore no-explicit-any
  const r: any = COM_FALLBACK.test(p.modelo)
    // deno-lint-ignore no-explicit-any
    ? await client.beta.messages.create({ ...corpo, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" } as any)
    // deno-lint-ignore no-explicit-any
    : await client.messages.create(corpo as any);

  const u = r.usage ?? {};
  const entrada = (u.input_tokens ?? 0) + Math.round((u.cache_creation_input_tokens ?? 0) * 1.25) + Math.round((u.cache_read_input_tokens ?? 0) * 0.1);
  const base = { provedor: "anthropic" as const, modelo: String(r.model ?? p.modelo), entrada, saida: u.output_tokens ?? 0 };
  if (r.stop_reason === "refusal") {
    return { ...base, ok: false, status: 200, texto: "", erro: `recusa${r.stop_details?.category ? ` (${r.stop_details.category})` : ""}` };
  }
  // deno-lint-ignore no-explicit-any
  const texto = (r.content ?? []).filter((b: any) => b.type === "text").map((b: any) => b.text).join("");
  if (r.stop_reason === "max_tokens") console.warn("ia: resposta do Claude cortada em max_tokens", p.modelo);
  return { ...base, ok: true, status: 200, texto };
}

async function viaGateway(p: PedidoIa, modelo: string): Promise<RespostaIa> {
  const chave = Deno.env.get("LOVABLE_API_KEY") ?? "";
  const chama = (semRaciocinio: boolean) => fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${chave}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: modelo,
      messages: [{ role: "system", content: p.system }, ...p.mensagens],
      ...(p.json ? { response_format: { type: "json_object" } } : {}),
      ...(p.temperatura != null ? { temperature: p.temperatura } : {}),
      ...(p.maxTokens ? { max_tokens: p.maxTokens } : {}),
      ...(semRaciocinio ? { reasoning_effort: "none" } : {}),
    }),
  });
  let res = await chama(!!p.rapido);
  // Gateway sem o parâmetro: repete sem ele em vez de ficar sem resposta.
  if (p.rapido && res.status === 400) {
    console.warn("ia: gateway recusou reasoning_effort, repetindo sem:", (await res.clone().text()).slice(0, 300));
    res = await chama(false);
  }
  const base = { provedor: "lovable-gateway" as const, modelo };
  if (!res.ok) {
    const erro = (await res.text()).slice(0, 500);
    return { ...base, ok: false, status: res.status, texto: "", entrada: 0, saida: 0, erro };
  }
  const d = await res.json();
  return {
    ...base, ok: true, status: res.status,
    texto: d.choices?.[0]?.message?.content ?? "",
    entrada: d.usage?.prompt_tokens ?? 0, saida: d.usage?.completion_tokens ?? 0,
  };
}

/** Chama o modelo pedido; se for Claude e falhar, usa o de reserva pelo gateway. */
export async function chamarIa(p: PedidoIa): Promise<RespostaIa> {
  if (!ehClaude(p.modelo)) return viaGateway(p, p.modelo);
  const chave = Deno.env.get("ANTHROPIC_API_KEY");
  if (!chave) {
    console.warn("ia: ANTHROPIC_API_KEY ausente, usando", p.reserva);
    return viaGateway(p, p.reserva);
  }
  try {
    const r = await viaClaude(p, chave);
    if (r.ok) return r;
    console.warn("ia: Claude não respondeu", p.modelo, r.erro, "— usando", p.reserva);
  } catch (e) {
    const status = e instanceof Anthropic.APIError ? e.status : undefined;
    console.error("ia: erro no Claude", p.modelo, status ?? "", e instanceof Error ? e.message : e);
  }
  return viaGateway(p, p.reserva);
}
