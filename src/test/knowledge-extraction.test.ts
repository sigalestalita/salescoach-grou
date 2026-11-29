import { beforeEach, describe, expect, it, vi } from "vitest";
import { DocumentSizeError, validateDocumentSize } from "../../supabase/functions/_shared/documentLimits";

const mocks = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: mocks.invoke } } }));
import { extractKnowledgeDocument } from "@/lib/knowledgeExtraction";

describe("limites da extração", () => {
  it("recusa PDF de 95 MB como 413, não erro interno", () => {
    let caught: unknown;
    try { validateDocumentSize("catalogo.PDF", 95 * 1024 * 1024); }
    catch (error) { caught = error; }
    expect(caught).toBeInstanceOf(DocumentSizeError);
    expect(caught).toMatchObject({ status: 413, code: "DOCUMENT_TOO_LARGE" });
  });
  it("preserva o limite de PDF de 50 MB inclusive", () => {
    expect(() => validateDocumentSize("catalogo.pdf", 50 * 1024 * 1024)).not.toThrow();
    expect(() => validateDocumentSize("catalogo.pdf", 50 * 1024 * 1024 + 1)).toThrow(DocumentSizeError);
  });
  it("preserva o limite binário de 10 MB inclusive", () => {
    expect(() => validateDocumentSize("catalogo.docx", 10 * 1024 * 1024)).not.toThrow();
    expect(() => validateDocumentSize("catalogo.xlsx", 10 * 1024 * 1024 + 1)).toThrow(DocumentSizeError);
  });
  it.each(["dados.csv", "manual.txt"])("não aplica limite binário a %s", (name) => {
    expect(() => validateDocumentSize(name, 95 * 1024 * 1024)).not.toThrow();
  });
});

describe("extração automática e em lote", () => {
  beforeEach(() => vi.resetAllMocks());
  it("preserva a causa devolvida pela função", async () => {
    const reason = "size rejection";
    mocks.invoke.mockResolvedValue({ error: { context: { clone: () => ({ json: async () => ({ error: reason }) }) } } });
    await expect(extractKnowledgeDocument("doc-95mb")).rejects.toThrow(reason);
  });
  it("trata respostas sem JSON sem rejeição não capturada", async () => {
    mocks.invoke.mockResolvedValue({ error: { context: { clone: () => ({ json: async () => { throw new Error("bad json"); } }) } } });
    await expect(extractKnowledgeDocument("doc")).rejects.toThrow();
  });
  it("mantém o fluxo de sucesso", async () => {
    mocks.invoke.mockResolvedValue({ data: { success: true }, error: null });
    await expect(extractKnowledgeDocument("doc")).resolves.toBeUndefined();
    expect(mocks.invoke).toHaveBeenCalledWith("extract-document", { body: { documentId: "doc" } });
  });
});