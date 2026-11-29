import { assertEquals } from "jsr:@std/assert@1";
import { MAX_TERMOS, termosDaReuniao } from "./vocabulario.ts";

Deno.test("vocabulário: limpa, separa listas, tira repetidos e frases longas", () => {
  assertEquals(
    termosDaReuniao([
      "Acme", "acme", null, "", "Produto Um (versão 2)", "Módulo A, Módulo B; Módulo C",
      "Uma descrição longa demais com muitas palavras seguidas aqui", "Ana Souza", "X",
    ]),
    ["Acme", "Produto Um", "Módulo A", "Módulo B", "Módulo C", "Ana Souza"],
  );
});

Deno.test("vocabulário: respeita o limite de termos", () => {
  const muitos = Array.from({ length: 300 }, (_, i) => `Termo ${i}`);
  assertEquals(termosDaReuniao(muitos).length, MAX_TERMOS);
});
