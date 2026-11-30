import { describe, expect, it } from "vitest";
import { tomDoNivel } from "@/lib/methodology";

const vendas = [
  { key: "congelado" }, { key: "frio" }, { key: "morno" }, { key: "quente" }, { key: "muito_quente" },
];
const saude = [{ key: "em_risco" }, { key: "atencao" }, { key: "saudavel" }];

describe("cor do cartão de temperatura / saúde do cliente", () => {
  it("mantém as cores de vendas", () => {
    expect(tomDoNivel("frio", vendas, "vendas")).toBe("tone-sky");
    expect(tomDoNivel("muito_quente", vendas, "vendas")).toBe("tone-coral");
  });

  it("dá cor pela posição na escala do playbook", () => {
    expect(tomDoNivel("em_risco", saude, "playbook")).toBe("tone-coral");
    expect(tomDoNivel("atencao", saude, "playbook")).toBe("tone-amber");
    expect(tomDoNivel("saudavel", saude, "playbook")).toBe("tone-teal");
  });

  it("escala própria de vendas também ganha cor", () => {
    const propria = [{ key: "a" }, { key: "b" }, { key: "c" }, { key: "d" }];
    expect(tomDoNivel("a", propria, "vendas")).toBe("tone-slate");
    expect(tomDoNivel("d", propria, "vendas")).toBe("tone-coral");
  });

  it("nunca deixa o cartão sem fundo", () => {
    expect(tomDoNivel("inexistente", saude, "playbook")).toBe("tone-slate");
    expect(tomDoNivel(null, saude, "playbook")).toBe("tone-slate");
  });
});
