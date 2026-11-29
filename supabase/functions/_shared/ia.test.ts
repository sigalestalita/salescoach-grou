import { assertEquals } from "jsr:@std/assert@1";
import { chamarIa, custoEstimado, ehClaude, precoDoModelo } from "./ia.ts";

type Chamada = { url: string; corpo: Record<string, unknown>; headers: Headers };

/** Troca o fetch global: responde a Anthropic e o gateway com o que o teste mandar. */
function simular(anthropic: () => Response, gateway: () => Response) {
  const chamadas: Chamada[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (entrada: string | URL | Request, init?: RequestInit) => {
    const req = new Request(entrada, init);
    const corpo = JSON.parse(await req.text() || "{}");
    chamadas.push({ url: req.url, corpo, headers: req.headers });
    return req.url.includes("anthropic.com") ? anthropic() : gateway();
  }) as typeof fetch;
  return { chamadas, restaurar: () => { globalThis.fetch = original; } };
}

const jsonResp = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json", "request-id": "req_teste" } });
const gatewayOk = () => jsonResp({ choices: [{ message: { content: '{"de":"gemini"}' } }], usage: { prompt_tokens: 100, completion_tokens: 20 } });
const mensagem = (texto: string, extra: Record<string, unknown> = {}) => ({
  id: "msg_1", type: "message", role: "assistant", model: "claude-sonnet-5-5", stop_reason: "end_turn",
  content: [{ type: "text", text: texto }],
  usage: { input_tokens: 1000, output_tokens: 200, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
  ...extra,
});
const pedido = { modelo: "claude-sonnet-5-5", reserva: "google/gemini-2.5-flash", system: "Analise.", mensagens: [{ role: "user" as const, content: "oi" }], json: true };

Deno.test("preço por modelo e provedor", () => {
  assertEquals(ehClaude("claude-haiku-5-5"), true);
  assertEquals(ehClaude("google/gemini-2.5-flash"), false);
  assertEquals(precoDoModelo("claude-sonnet-5-5"), { entrada: 2, saida: 10 });
  assertEquals(precoDoModelo("google/gemini-2.5-flash-lite"), { entrada: 0.1, saida: 0.4 });
  assertEquals(custoEstimado({ modelo: "claude-haiku-5-5", entrada: 1e6, saida: 1e6 }), 0.6);
});

Deno.test("modelo do gateway não passa pela Anthropic", async () => {
  const s = simular(() => jsonResp({}, 500), gatewayOk);
  try {
    const r = await chamarIa({ ...pedido, modelo: "google/gemini-2.5-flash" });
    assertEquals(r.provedor, "lovable-gateway");
    assertEquals(s.chamadas.length, 1);
    assertEquals(s.chamadas[0].corpo.response_format, { type: "json_object" });
  } finally { s.restaurar(); }
});

Deno.test("Claude: pedido no formato atual e resposta lida", async () => {
  Deno.env.set("ANTHROPIC_API_KEY", "sk-teste");
  const s = simular(() => jsonResp(mensagem('{"ok":true}', { usage: { input_tokens: 100, output_tokens: 50, cache_creation_input_tokens: 800, cache_read_input_tokens: 1000 } })), gatewayOk);
  try {
    const r = await chamarIa({ ...pedido, temperatura: 0.4 });
    assertEquals(r.ok, true);
    assertEquals(r.provedor, "anthropic");
    assertEquals(r.texto, '{"ok":true}');
    assertEquals(r.entrada, 100 + 1000 + 100); // 800 gravados ×1,25 e 1000 lidos ×0,1
    assertEquals(s.chamadas.length, 1);
    const c = s.chamadas[0];
    assertEquals(c.corpo.model, "claude-sonnet-5-5");
    assertEquals(c.corpo.temperature, undefined); // os modelos 5.5 recusam temperatura
    assertEquals(c.corpo.output_config, { effort: "medium" });
    assertEquals(c.corpo.fallbacks, "default");
    assertEquals(c.headers.get("anthropic-beta"), "server-side-fallback-2026-07-01");
  } finally { s.restaurar(); Deno.env.delete("ANTHROPIC_API_KEY"); }
});

Deno.test("Haiku rápido: esforço baixo, sem troca no servidor", async () => {
  Deno.env.set("ANTHROPIC_API_KEY", "sk-teste");
  const s = simular(() => jsonResp(mensagem("{}", { model: "claude-haiku-5-5" })), gatewayOk);
  try {
    await chamarIa({ ...pedido, modelo: "claude-haiku-5-5", rapido: true });
    assertEquals(s.chamadas[0].corpo.output_config, { effort: "low" });
    assertEquals(s.chamadas[0].corpo.fallbacks, undefined);
  } finally { s.restaurar(); Deno.env.delete("ANTHROPIC_API_KEY"); }
});

Deno.test("Claude fora do ar, recusado ou sem chave: cai no Gemini", async () => {
  // Sem chave
  let s = simular(() => jsonResp(mensagem("x")), gatewayOk);
  try {
    const r = await chamarIa(pedido);
    assertEquals([r.provedor, r.modelo], ["lovable-gateway", "google/gemini-2.5-flash"]);
    assertEquals(s.chamadas.length, 1);
  } finally { s.restaurar(); }

  Deno.env.set("ANTHROPIC_API_KEY", "sk-teste");
  try {
    // Erro da API (rápido: sem novas tentativas)
    s = simular(() => jsonResp({ type: "error", error: { type: "overloaded_error", message: "x" } }, 529), gatewayOk);
    let r = await chamarIa({ ...pedido, rapido: true });
    s.restaurar();
    assertEquals(r.provedor, "lovable-gateway");
    assertEquals(r.texto, '{"de":"gemini"}');

    // Recusa
    s = simular(() => jsonResp(mensagem("", { stop_reason: "refusal", stop_details: { category: "cyber" } })), gatewayOk);
    r = await chamarIa(pedido);
    s.restaurar();
    assertEquals(r.provedor, "lovable-gateway");
  } finally { s.restaurar(); Deno.env.delete("ANTHROPIC_API_KEY"); }
});
