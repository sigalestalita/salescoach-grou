import { supabase } from "@/integrations/supabase/client";
export { validateDocumentSize } from "../../supabase/functions/_shared/documentLimits";

/** Both automatic extraction and batch training preserve the server's reason. */
export async function extractKnowledgeDocument(documentId: string): Promise<void> {
  const { data, error } = await supabase.functions.invoke("extract-document", {
    body: { documentId },
  });
  if (error) {
    const response = error.context;
    if (response && typeof response.clone === "function") {
      const body = await response.clone().json().catch(() => null);
      if (typeof body?.error === "string") throw new Error(body.error);
    }
    throw new Error("Não foi possível extrair o conteúdo. Tente novamente ou cole o conteúdo na aba Texto.");
  }
  if (typeof data?.error === "string") throw new Error(data.error);
}