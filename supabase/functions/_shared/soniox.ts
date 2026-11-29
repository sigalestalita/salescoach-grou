// Transcrição pela Soniox (API assíncrona), para a análise depois da reunião.
//
// A extensão grava duas trilhas: o microfone do vendedor e o áudio da chamada
// (quem está do outro lado). A Soniox não separa canais, então cada trilha é
// transcrita sozinha e as falas são juntadas pelo horário: quem falou o quê
// sai da própria gravação, sem depender de adivinhar a voz. Gravação de uma
// trilha só (robô, versões antigas da extensão, link) usa a separação de vozes
// da Soniox. Só regras e chamadas HTTP aqui; a decisão fica em analyze-meeting.

const BASE = "https://api.soniox.com/v1";
export const MODELO_SONIOX = "stt-async-v6";

export interface TokenSoniox {
  text: string;
  start_ms: number;
  end_ms: number;
  speaker?: string | null;
}

export interface Fala {
  speaker: string;
  text: string;
  /** Milissegundos desde o início da gravação. */
  start: number;
  end: number;
}

/** Junta os pedaços de palavra da Soniox em falas: mesmo falante e pausa curta. */
export function falasDosTokens(tokens: TokenSoniox[], rotulo: (speaker: string | null) => string, pausaMs = 1500): Fala[] {
  const falas: Fala[] = [];
  let atual: Fala | null = null;
  for (const t of tokens) {
    if (!t.text) continue;
    const quem = rotulo(t.speaker ?? null);
    const novaFrase = /^\s/.test(t.text) || !atual;
    if (atual && (atual.speaker !== quem || (novaFrase && t.start_ms - atual.end > pausaMs))) {
      falas.push(atual);
      atual = null;
    }
    if (!atual) atual = { speaker: quem, text: "", start: t.start_ms, end: t.end_ms };
    atual.text += t.text;
    atual.end = Math.max(atual.end, t.end_ms);
  }
  if (atual) falas.push(atual);
  return falas.map((f) => ({ ...f, text: f.text.replace(/\s+/g, " ").trim() })).filter((f) => f.text);
}

const palavras = (s: string) =>
  s.toLocaleLowerCase("pt-BR").normalize("NFD").replace(/[̀-ͯ]/g, "").match(/[a-z0-9]{3,}/g) ?? [];

/**
 * Junta as falas do vendedor e do cliente pela ordem no tempo. Sem fone, o
 * microfone do vendedor pega um eco da voz do cliente: a fala do vendedor que
 * repete, no mesmo instante, as palavras de uma fala do cliente é descartada.
 */
export function juntarTrilhas(vendedor: Fala[], cliente: Fala[]): Fala[] {
  const semEco = vendedor.filter((v) => {
    const pv = palavras(v.text);
    if (pv.length < 3) return true;
    const perto = cliente.filter((c) => c.start <= v.end + 1000 && c.end >= v.start - 1000);
    if (!perto.length) return true;
    const doCliente = new Set(perto.flatMap((c) => palavras(c.text)));
    const repetidas = pv.filter((p) => doCliente.has(p)).length;
    return repetidas / pv.length < 0.6;
  });
  return [...semEco, ...cliente].sort((a, b) => a.start - b.start || a.end - b.end);
}

/** Texto para a análise: cada fala com quem disse. */
export const textoRotulado = (falas: Fala[]) => falas.map((f) => `${f.speaker}: ${f.text}`).join("\n");

/** Rótulos dos falantes de uma trilha: um só vira `nome`; vários, `nome 1`, `nome 2`... */
export function rotulador(tokens: TokenSoniox[], nome: string): (s: string | null) => string {
  const ids = [...new Set(tokens.map((t) => t.speaker ?? "").filter(Boolean))];
  if (ids.length <= 1) return () => nome;
  return (s) => `${nome} ${ids.indexOf(s ?? "") + 1 || 1}`;
}

export class ErroSoniox extends Error {
  constructor(message: string, public semCredito = false) { super(message); }
}

async function chamar(chave: string, caminho: string, init: RequestInit = {}) {
  const res = await fetch(`${BASE}${caminho}`, {
    ...init,
    headers: { Authorization: `Bearer ${chave}`, ...(init.headers ?? {}) },
  });
  const texto = await res.text();
  if (!res.ok) throw new ErroSoniox(`Soniox ${caminho} ${res.status}: ${texto.slice(0, 300)}`, res.status === 402);
  return texto ? JSON.parse(texto) : null;
}

export interface OpcoesSoniox {
  diarizacao: boolean;
  termos?: string[];
  /** Até 30 minutos esperando a transcrição. */
  prazoMs?: number;
}

/**
 * Transcreve um áudio (link direto ou arquivo) e devolve os tokens e a
 * duração. Apaga a transcrição e o arquivo na Soniox ao terminar.
 */
export async function transcreverSoniox(
  chave: string,
  fonte: { url: string } | { blob: Blob; nome: string },
  opcoes: OpcoesSoniox,
): Promise<{ tokens: TokenSoniox[]; duracaoMs: number }> {
  let fileId: string | null = null;
  if ("blob" in fonte) {
    const form = new FormData();
    form.append("file", fonte.blob, fonte.nome);
    fileId = (await chamar(chave, "/files", { method: "POST", body: form })).id;
  }
  const termos = (opcoes.termos ?? []).slice(0, 100);
  const corpo = {
    model: MODELO_SONIOX,
    ...("url" in fonte ? { audio_url: fonte.url } : { file_id: fileId }),
    language_hints: ["pt"],
    enable_speaker_diarization: opcoes.diarizacao,
    ...(termos.length ? { context: { general: [{ key: "domínio", value: "reunião de vendas" }], terms: termos } } : {}),
  };
  let id: string | null = null;
  try {
    id = (await chamar(chave, "/transcriptions", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo),
    })).id;
    const limite = Date.now() + (opcoes.prazoMs ?? 30 * 60_000);
    let estado: { status: string; error_message?: string; audio_duration_ms?: number };
    for (;;) {
      estado = await chamar(chave, `/transcriptions/${id}`);
      if (estado.status === "completed") break;
      if (estado.status === "error") {
        throw new ErroSoniox(`Soniox: ${estado.error_message ?? "erro na transcrição"}`, /balance|funds/i.test(estado.error_message ?? ""));
      }
      if (Date.now() > limite) throw new ErroSoniox("Soniox: a transcrição passou do prazo");
      await new Promise((r) => setTimeout(r, 3000));
    }
    const t = await chamar(chave, `/transcriptions/${id}/transcript`);
    return { tokens: (t.tokens ?? []) as TokenSoniox[], duracaoMs: Number(estado.audio_duration_ms) || 0 };
  } finally {
    // A gravação não fica guardada na Soniox.
    if (id) await chamar(chave, `/transcriptions/${id}`, { method: "DELETE" }).catch(() => {});
    if (fileId) await chamar(chave, `/files/${fileId}`, { method: "DELETE" }).catch(() => {});
  }
}
