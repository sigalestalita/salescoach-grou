// Vocabulário da reunião para a transcrição (keyterms_prompt da AssemblyAI):
// nomes que o modelo erra sem ajuda, como o da empresa ("Grub" no lugar do
// nome real), produtos do portfólio e as pessoas da reunião. Vem dos dados da
// própria empresa, nunca fixo no código.

/** A AssemblyAI aceita até 6 palavras por termo. */
const MAX_PALAVRAS = 6;
/** Bem abaixo do limite (1.000 no STT-3.7, 200 no Universal-2): termos demais diluem o efeito. */
export const MAX_TERMOS = 100;

export function termosDaReuniao(fontes: (string | null | undefined)[]): string[] {
  const vistos = new Set<string>();
  const termos: string[] = [];
  for (const bruto of fontes) {
    // Tira o que vem entre parênteses e separa listas ("A, B e C").
    const limpo = String(bruto ?? "").replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
    if (!limpo) continue;
    for (const parte of limpo.split(/\s*[,;/|]\s*/)) {
      const t = parte.trim().replace(/^[-–•\s]+|[.:\s]+$/g, "");
      if (t.length < 2 || t.length > 60) continue;
      if (t.split(" ").length > MAX_PALAVRAS) continue;
      const chave = t.toLocaleLowerCase("pt-BR");
      if (vistos.has(chave)) continue;
      vistos.add(chave);
      termos.push(t);
      if (termos.length >= MAX_TERMOS) return termos;
    }
  }
  return termos;
}
