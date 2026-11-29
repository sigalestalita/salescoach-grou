import { assertEquals } from "jsr:@std/assert@1";
import { falasDosTokens, juntarTrilhas, rotulador, textoRotulado, type TokenSoniox } from "./soniox.ts";

const tk = (text: string, start: number, end: number, speaker?: string): TokenSoniox => ({ text, start_ms: start, end_ms: end, speaker });

Deno.test("Soniox: pedaços de palavra viram falas por falante e pausa", () => {
  const tokens = [tk("Oi", 0, 200, "1"), tk(",", 200, 210, "1"), tk(" tu", 300, 400, "1"), tk("do", 400, 500, "1"), tk(" bem?", 500, 800, "1"),
    tk(" Tudo", 1000, 1200, "2"), tk(" ótimo.", 1200, 1500, "2"), tk(" E", 5000, 5100, "2"), tk(" aí?", 5100, 5300, "2")];
  const r = rotulador(tokens, "Cliente");
  assertEquals(falasDosTokens(tokens, r), [
    { speaker: "Cliente 1", text: "Oi, tudo bem?", start: 0, end: 800 },
    { speaker: "Cliente 2", text: "Tudo ótimo.", start: 1000, end: 1500 },
    { speaker: "Cliente 2", text: "E aí?", start: 5000, end: 5300 },
  ]);
  // Um falante só: sem número.
  assertEquals(rotulador([tk("a", 0, 1, "1")], "Cliente")("1"), "Cliente");
});

Deno.test("Soniox: junta as trilhas pelo tempo e tira o eco do cliente no microfone", () => {
  const vendedor = [
    { speaker: "Vendedor", text: "Prazer, sou a Estefany.", start: 1000, end: 2500 },
    // Eco: o microfone pegou a cliente pelo alto-falante.
    { speaker: "Vendedor", text: "o nosso problema aqui é comunicação", start: 3050, end: 5050 },
    { speaker: "Vendedor", text: "Perfeito, então a gente marca na quinta.", start: 6000, end: 8000 },
  ];
  const cliente = [{ speaker: "Cliente", text: "O nosso problema aqui é a comunicação.", start: 3000, end: 5000 }];
  const juntas = juntarTrilhas(vendedor, cliente);
  assertEquals(juntas.map((f) => f.speaker), ["Vendedor", "Cliente", "Vendedor"]);
  assertEquals(textoRotulado(juntas).split("\n")[1], "Cliente: O nosso problema aqui é a comunicação.");
});
