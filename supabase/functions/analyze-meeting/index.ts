import { createClient } from "npm:@supabase/supabase-js@2.49.1";
import { json, preflight } from "../_shared/cors.ts";
import { classifyLink, LinkError, linkKindError, MSG as MSG_LINK, probeDirect } from "../_shared/media-link.ts";
import {
  adminClient,
  assertQuota,
  getCaller,
  isInternalCall,
  HttpError,
  logUsage,
} from "../_shared/tenant.ts";
import {
  buildAnalysisPrompt,
  fetchKnowledgeContext,
  knowledgeAreaFor,
  loadMeetingTypeContext,
  analysisSystemMessage,
  loadTemplate,
  methodologySnapshot,
} from "../_shared/analysis-template.ts";
import { avisarFalhaDeConta, falhaDeConta, MSG_SEM_CREDITO } from "../_shared/assembly.ts";
import { chamarIa, custoEstimado } from "../_shared/ia.ts";
import { termosDaReuniao } from "../_shared/vocabulario.ts";
import { falasDosTokens, juntarTrilhas, MODELO_SONIOX, rotulador, textoRotulado, transcreverSoniox } from "../_shared/soniox.ts";

// Modelo da análise: "claude-sonnet-5-5" usa a API da Anthropic; um modelo
// do gateway ("google/gemini-2.5-flash") segue pela Lovable. O de reserva
// entra quando o Claude não responde (_shared/ia.ts).
const ANALYSIS_MODEL = Deno.env.get("ANALYSIS_MODEL") ?? "google/gemini-2.5-flash";
const ANALYSIS_FALLBACK_MODEL = "google/gemini-2.5-flash";

// ── Google Drive helpers ──

function getGoogleDriveDirectUrl(fileId: string): string {
  return `https://drive.usercontent.google.com/download?id=${fileId}&export=download&confirm=t`;
}

/**
 * Validates whether a Google Drive file is publicly accessible without downloading it.
 * Uses a Range request (first 1KB) to inspect Content-Type and detect HTML confirmation pages.
 * Returns the URL to use, or throws with a clear user-facing message.
 */
async function validateGoogleDriveUrl(fileId: string): Promise<string> {
  const url = getGoogleDriveDirectUrl(fileId);
  console.log("Validating Google Drive URL:", url);

  const headers = {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    Range: "bytes=0-1023",
  };

  const res = await fetch(url, { headers, redirect: "follow" });
  const contentType = res.headers.get("content-type") || "";
  const contentLength = res.headers.get("content-length") || "?";
  console.log(`Drive validation: status=${res.status} type=${contentType} length=${contentLength}`);

  if (res.status >= 400) {
    // drain body
    try { await res.arrayBuffer(); } catch { /* ignore */ }
    throw new Error(
      `Arquivo do Google Drive não está acessível (HTTP ${res.status}). Verifique se o link está compartilhado como "Qualquer pessoa com o link".`,
    );
  }

  if (contentType.includes("text/html")) {
    // It's the confirmation page — file is private or blocked.
    try { await res.arrayBuffer(); } catch { /* ignore */ }
    throw new Error(
      'Arquivo do Google Drive não está acessível publicamente. Abra o link, clique em "Compartilhar" e mude o acesso para "Qualquer pessoa com o link".',
    );
  }

  // Drain the small probe body so the connection is released.
  try { await res.arrayBuffer(); } catch { /* ignore */ }

  // Accept video/*, audio/*, application/octet-stream, or anything non-HTML with a body.
  const acceptable =
    contentType.startsWith("video/") ||
    contentType.startsWith("audio/") ||
    contentType.includes("octet-stream") ||
    contentType.includes("mp4") ||
    contentType.includes("mpeg");

  if (!acceptable) {
    console.warn(`Drive content-type unusual but proceeding: ${contentType}`);
  }

  return url;
}

async function downloadFromGoogleDrive(fileId: string): Promise<Blob> {
  const url = getGoogleDriveDirectUrl(fileId);
  console.log("Downloading from Google Drive:", url);

  const headers = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  };

  let res = await fetch(url, { headers, redirect: "follow" });
  let blob = await res.blob();

  // If we got HTML back, it's the confirmation page — extract the real download link
  if (blob.type?.includes("text/html") || blob.size < 100000) {
    const text = await blob.text();
    if (text.includes("virus scan") || text.includes("confirm=") || text.includes("download_warning")) {
      console.log("Got Google Drive confirmation page, extracting real link...");
      // Try to find the confirmation form action or direct link
      const formMatch = text.match(/action="([^"]+)"/);
      const idMatch = text.match(/confirm=([^&"]+)/);
      
      let retryUrl: string;
      if (formMatch) {
        retryUrl = formMatch[1].replace(/&amp;/g, "&");
        if (!retryUrl.startsWith("http")) {
          retryUrl = `https://drive.usercontent.google.com${retryUrl}`;
        }
      } else if (idMatch) {
        retryUrl = `https://drive.usercontent.google.com/download?id=${fileId}&export=download&confirm=${idMatch[1]}`;
      } else {
        // Last resort: try with uuid cookie approach
        retryUrl = `https://drive.google.com/uc?export=download&id=${fileId}&confirm=t`;
      }

      console.log("Retrying download with:", retryUrl);
      res = await fetch(retryUrl, { headers, redirect: "follow" });
      blob = await res.blob();

      if (blob.type?.includes("text/html")) {
        // Final fallback: try the /uc endpoint
        const ucUrl = `https://drive.google.com/uc?export=download&id=${fileId}&confirm=t`;
        console.log("Still HTML, trying /uc endpoint:", ucUrl);
        res = await fetch(ucUrl, { headers, redirect: "follow" });
        blob = await res.blob();

        if (blob.type?.includes("text/html")) {
          throw new Error(`Google Drive retornou HTML mesmo após tentativas de confirmação. O arquivo pode não estar compartilhado publicamente. File ID: ${fileId}`);
        }
      }
    }
  }

  console.log(`Google Drive download complete: ${blob.size} bytes, type: ${blob.type}`);
  return blob;
}

// ── Transcription providers ──

// Modelo da transcrição depois da reunião: o STT-3.7 (o mais preciso da
// AssemblyAI, com português) e o Universal-2 de reserva para o que ele não
// cobre. O que rodou de fato vem em speech_model_used.
const MODELOS_TRANSCRICAO = ["assemblyai-stt-3-7", "universal-2"];

// Transcrição depois da reunião: Soniox quando há SONIOX_API_KEY (TRANSCRICAO=
// "assemblyai" força a AssemblyAI), com a AssemblyAI de reserva.
const SONIOX_KEY = Deno.env.get("SONIOX_API_KEY") ?? "";
const TRANSCRICAO = (Deno.env.get("TRANSCRICAO") ?? "").toLowerCase();

interface Transcrito {
  text: string;
  speakers: any[] | null;
  segundos: number | null;
  modelo: string;
  provedor: string;
  minutos: number | null;
}

async function transcribeWithAssemblyAI(audioUrl: string, termos: string[] = []): Promise<{ text: string; speakers: any[] | null; segundos: number | null; modelo: string }> {
  const apiKey = Deno.env.get("ASSEMBLYAI_API_KEY")!;
  const headers = { Authorization: apiKey, "Content-Type": "application/json" };

  console.log("AssemblyAI: submitting URL for transcription:", audioUrl);

  const startRes = await fetch("https://api.assemblyai.com/v2/transcript", {
    method: "POST",
    headers,
    body: JSON.stringify({
      audio_url: audioUrl,
      speech_models: MODELOS_TRANSCRICAO,
      speaker_labels: true,
      language_detection: true,
      // Nomes da empresa, do portfólio e das pessoas (_shared/vocabulario.ts).
      ...(termos.length ? { keyterms_prompt: termos } : {}),
    }),
  });

  if (!startRes.ok) {
    const err = await startRes.text();
    await semCredito(startRes.status, err);
    throw new Error(`AssemblyAI start failed: ${err}`);
  }

  const { id: transcriptId } = await startRes.json();
  console.log("AssemblyAI: transcript ID", transcriptId, "— polling...");

  // Poll every 5s, max 30 min
  const maxAttempts = 360;
  for (let i = 0; i < maxAttempts; i++) {
    await new Promise((r) => setTimeout(r, 5000));

    const pollRes = await fetch(`https://api.assemblyai.com/v2/transcript/${transcriptId}`, { headers });
    const data = await pollRes.json();

    if (data.status === "completed") {
      console.log("AssemblyAI: transcription complete");
      const speakers = data.utterances?.map((u: any) => ({
        speaker: u.speaker,
        text: u.text,
        start: u.start,
        end: u.end,
      })) || null;
      return { text: data.text, speakers, segundos: Number(data.audio_duration) || null, modelo: data.speech_model_used || MODELOS_TRANSCRICAO[0] };
    }

    if (data.status === "error") {
      throw new Error(`AssemblyAI error: ${data.error}`);
    }
  }

  throw new Error("AssemblyAI: transcription timed out after 30 minutes");
}

// ── Gravações .webm da extensão ─────────────────────────────────────────────
// Um .webm válido começa com o cabeçalho EBML (1A 45 DF A3). Versões antigas da
// extensão (até 1.6.0) podiam salvar pedaços de uma gravação anterior antes do
// cabeçalho, ou perder o cabeçalho: a AssemblyAI recusa o arquivo ("Transcoding
// failed ... application/octet-stream"). Se o cabeçalho estiver mais à frente,
// cortamos o lixo do início; se não existir, a gravação não tem conserto.
const EBML = [0x1a, 0x45, 0xdf, 0xa3];
const GRAVACAO_CORROMPIDA =
  "A gravação chegou corrompida e não pode ser transcrita. Isso acontecia na extensão até a versão 1.6.0: " +
  "baixe a versão mais recente na página Extensão, reinstale no Chrome e grave a próxima reunião novamente.";

// Acima disto, o arquivo não é baixado na função (ver arquivoGrande).
const LIMITE_DOWNLOAD = 40 * 1024 * 1024;

/** Arquivo do Storage grande demais para baixar na função, com a AssemblyAI disponível. */
async function arquivoGrande(supabase: any, path: string): Promise<boolean> {
  if (!Deno.env.get("ASSEMBLYAI_API_KEY")) return false;
  const i = path.lastIndexOf("/");
  const { data } = await supabase.storage.from("meeting-files")
    .list(path.slice(0, i), { search: path.slice(i + 1), limit: 5 });
  const obj = (data ?? []).find((o: { name: string }) => o.name === path.slice(i + 1));
  return Number(obj?.metadata?.size ?? 0) > LIMITE_DOWNLOAD;
}

/** Lê só os 4 primeiros bytes: o .webm da extensão tem de começar pelo cabeçalho EBML. */
async function comecaComEbml(url: string): Promise<boolean> {
  if (!/\.webm(\?|$)/i.test(url)) return true;
  const r = await fetch(url, { headers: { Range: "bytes=0-3" } });
  const b = new Uint8Array(await r.arrayBuffer()).slice(0, 4);
  return EBML.every((v, i) => b[i] === v);
}

async function repararWebm(blob: Blob): Promise<Blob | null> {
  const inicio = new Uint8Array(await blob.slice(0, 8 * 1024 * 1024).arrayBuffer());
  for (let i = 0; i + 3 < inicio.length; i++) {
    if (inicio[i] === EBML[0] && inicio[i + 1] === EBML[1] && inicio[i + 2] === EBML[2] && inicio[i + 3] === EBML[3]) {
      if (i > 0) console.log(`webm: cabeçalho EBML no byte ${i}, descartando o início`);
      return i === 0 ? blob : blob.slice(i, blob.size, "video/webm");
    }
  }
  return null;
}

// Conta da AssemblyAI sem crédito (ou chave inválida): avisa os operadores e
// troca o erro técnico por um que diz o que fazer.
class SemCredito extends Error {
  constructor() { super(MSG_SEM_CREDITO); }
}
async function semCredito(status: number, corpo: string): Promise<void> {
  if (!falhaDeConta(status, corpo)) return;
  await avisarFalhaDeConta(adminClient(), "análise de reunião (analyze-meeting)", `HTTP ${status} ${corpo}`);
  throw new SemCredito();
}

function mensagemAmigavel(msg: string): string {
  // Link que a AssemblyAI não consegue baixar (página, vídeo do YouTube...).
  if (/disallowed address|audio_url is invalid|direct download link/i.test(msg)) return MSG_LINK.pagina;
  if (/Transcoding failed|may be unsupported|octet-stream/i.test(msg)) return GRAVACAO_CORROMPIDA;
  if (/does not appear to contain audio|no spoken audio|audio duration/i.test(msg)) {
    return "Não encontramos áudio na gravação. Confira se o microfone e o áudio da aba estavam liberados para a extensão e grave novamente.";
  }
  return msg;
}

async function uploadToAssemblyAI(fileData: Blob): Promise<string> {
  const apiKey = Deno.env.get("ASSEMBLYAI_API_KEY")!;
  console.log("Uploading file to AssemblyAI...");
  const res = await fetch("https://api.assemblyai.com/v2/upload", {
    method: "POST",
    headers: {
      Authorization: apiKey,
      "Content-Type": "application/octet-stream",
      "Transfer-Encoding": "chunked",
    },
    body: fileData,
  });
  if (!res.ok) {
    const err = await res.text();
    await semCredito(res.status, err);
    throw new Error(`AssemblyAI upload failed: ${err}`);
  }
  const { upload_url } = await res.json();
  console.log("AssemblyAI upload complete:", upload_url);
  return upload_url;
}

async function transcribeWithGroq(fileData: Blob, fileName: string): Promise<string> {
  const groqKey = Deno.env.get("GROQ_API_KEY");
  const openaiKey = Deno.env.get("OPENAI_API_KEY");

  const useGroq = !!groqKey;
  const apiUrl = useGroq
    ? "https://api.groq.com/openai/v1/audio/transcriptions"
    : "https://api.openai.com/v1/audio/transcriptions";
  const apiKey = useGroq ? groqKey : openaiKey;
  const model = useGroq ? "whisper-large-v3-turbo" : "whisper-1";

  if (!apiKey) {
    throw new Error("No transcription API key configured (GROQ_API_KEY or OPENAI_API_KEY)");
  }

  console.log(`Transcribing with ${useGroq ? "Groq" : "OpenAI"} (${model})`);

  const formData = new FormData();
  formData.append("file", new File([fileData], fileName));
  formData.append("model", model);
  formData.append("language", "pt");
  formData.append("response_format", "verbose_json");

  const res = await fetch(apiUrl, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}` },
    body: formData,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Transcription failed (${useGroq ? "Groq" : "OpenAI"}): ${errText}`);
  }

  const result = await res.json();
  return result.text;
}

// ── Processamento ───────────────────────────────────────────────────────────

/** O robô desta reunião ainda vai entregar a gravação (está na chamada ou processando). */
const ROBO_ATIVO = ["agendado", "entrando", "sala_de_espera", "na_chamada", "gravando", "processando"];

/**
 * Transcrição do coach ao vivo (a extensão grava cada fala em
 * transcription_segments, com quem falou). Serve quando não há gravação: o
 * robô não gravou e a extensão estava só com as dicas.
 */
// deno-lint-ignore no-explicit-any
/** Segundos até o fim da última fala (start/end em milissegundos). */
// deno-lint-ignore no-explicit-any
function duracaoDasFalas(speakers: any[] | null): number | null {
  let ms = 0;
  for (const f of speakers ?? []) ms = Math.max(ms, Number(f?.end) || 0, Number(f?.start) || 0);
  return ms > 0 ? ms / 1000 : null;
}

async function transcricaoAoVivo(supabase: any, meetingId: string) {
  const { data } = await supabase.from("transcription_segments")
    .select("speaker, text, created_at").eq("meeting_id", meetingId).eq("is_final", true)
    .order("created_at").limit(5000);
  const falas = ((data ?? []) as { speaker: string | null; text: string; created_at: string }[])
    .filter((f) => f.text?.trim());
  if (!falas.length) return null;
  const quem = (s: string | null) => s === "vendedor" ? "Vendedor" : s === "cliente" ? "Cliente" : "Participante";
  const inicio = new Date(falas[0].created_at).getTime();
  const fim = new Date(falas[falas.length - 1].created_at).getTime();
  return {
    segundos: (fim - inicio) / 1000 || null,
    text: falas.map((f) => `${quem(f.speaker)}: ${f.text.trim()}`).join("\n"),
    speakers: falas.map((f) => ({
      speaker: quem(f.speaker), text: f.text.trim(),
      start: new Date(f.created_at).getTime() - inicio, end: null,
    })),
  };
}

// reusarTranscricao: refaz só a análise com a transcrição já salva da reunião (ex.: o
// tipo de agenda mudou depois). Não baixa nem transcreve a gravação de novo.
async function processMeeting(meetingId: string, manualTranscript: string | null, reusarTranscricao = false) {
  const supabase = adminClient();

  const { data: meeting, error: meetingError } = await supabase
    .from("meetings").select("*").eq("id", meetingId).single();

  if (meetingError || !meeting) {
    console.error("Meeting not found:", meetingId);
    return;
  }

  const orgId: string = meeting.org_id;
  let transcript = "";
  let speakers: any[] | null = null;
  // Duração do áudio em segundos (AssemblyAI ou falas), para meetings.duration_seconds.
  let segundos: number | null = null;
  let modeloTranscricao: string | null = null;
  let trilhas: Transcrito | null = null;
  let usouAoVivo = false;

  // Vocabulário para a transcrição: empresa, portfólio, tipos de oferta e as
  // pessoas da reunião. Falha aqui não impede a transcrição.
  const vocabulario = async (): Promise<string[]> => {
    try {
      const [{ data: org }, { data: itens }, { data: ofertas }, { data: vendedor }] = await Promise.all([
        supabase.from("organizations").select("name").eq("id", orgId).maybeSingle(),
        supabase.from("knowledge_items").select("name").eq("org_id", orgId).limit(80),
        supabase.from("offer_types").select("label").eq("org_id", orgId).eq("is_active", true),
        supabase.from("profiles").select("full_name").eq("user_id", meeting.seller_id).maybeSingle(),
      ]);
      return termosDaReuniao([
        org?.name, vendedor?.full_name, meeting.lead_name, meeting.lead_company,
        ...((itens ?? []) as { name: string | null }[]).map((i) => i.name),
        ...((ofertas ?? []) as { label: string | null }[]).map((o) => o.label),
      ]);
    } catch (e) {
      console.warn("analyze-meeting: vocabulário indisponível", e);
      return [];
    }
  };

  // Quem transcreveu e quantos minutos cobrou (as duas trilhas contam as duas).
  let provedorTranscricao: string | null = null;
  let minutosCobrados: number | null = null;

  const assumir = (r: Transcrito) => {
    transcript = r.text;
    speakers = r.speakers;
    segundos = r.segundos;
    modeloTranscricao = r.modelo;
    provedorTranscricao = r.provedor;
    minutosCobrados = r.minutos;
  };

  // Uma gravação: Soniox (com a separação de vozes dela) e, se ela falhar, a
  // AssemblyAI. Sem Soniox configurada, direto na AssemblyAI.
  const transcrever = async (fonte: { url: string } | { blob: Blob; nome: string }): Promise<Transcrito> => {
    const termos = await vocabulario();
    if (SONIOX_KEY && TRANSCRICAO !== "assemblyai") {
      try {
        const { tokens, duracaoMs } = await transcreverSoniox(SONIOX_KEY, fonte, { diarizacao: true, termos });
        const falas = falasDosTokens(tokens, rotulador(tokens, "Falante"));
        if (falas.length) {
          return {
            text: textoRotulado(falas), speakers: falas, segundos: duracaoMs / 1000 || null,
            modelo: MODELO_SONIOX, provedor: "soniox", minutos: Math.ceil(duracaoMs / 60000),
          };
        }
        console.warn("analyze-meeting: Soniox sem falas; tentando a AssemblyAI");
      } catch (e) {
        console.error("analyze-meeting: Soniox falhou; tentando a AssemblyAI", e instanceof Error ? e.message : e);
      }
    }
    if (!Deno.env.get("ASSEMBLYAI_API_KEY")) {
      if ("blob" in fonte) {
        return { text: await transcribeWithGroq(fonte.blob, fonte.nome), speakers: null, segundos: null, modelo: "whisper", provedor: "groq/openai", minutos: null };
      }
      throw new Error("Nenhum serviço de transcrição configurado (SONIOX_API_KEY ou ASSEMBLYAI_API_KEY).");
    }
    const url = "url" in fonte ? fonte.url : await uploadToAssemblyAI(fonte.blob);
    const r = await transcribeWithAssemblyAI(url, termos);
    return { ...r, provedor: "assemblyai", minutos: r.segundos ? Math.ceil(r.segundos / 60) : null };
  };

  // Gravação da extensão 1.15+: a trilha do vendedor (microfone) e a da
  // chamada (cliente) vêm separadas. Cada uma é transcrita sozinha e as falas
  // se juntam pelo horário, já com quem disse. Só com a Soniox; sem ela, ou
  // se der errado, vale a gravação misturada.
  const transcreverTrilhas = async (): Promise<Transcrito | null> => {
    if (!SONIOX_KEY || TRANSCRICAO === "assemblyai" || !meeting.faixa_vendedor_url || !meeting.faixa_cliente_url) return null;
    try {
      const assinar = async (caminho: string) => {
        const { data, error } = await supabase.storage.from("meeting-files").createSignedUrl(caminho, 6 * 3600);
        if (error || !data?.signedUrl) throw new Error(`link da trilha: ${error?.message ?? "sem URL"}`);
        return data.signedUrl;
      };
      const termos = await vocabulario();
      const [urlV, urlC] = await Promise.all([assinar(meeting.faixa_vendedor_url), assinar(meeting.faixa_cliente_url)]);
      const [v, c] = await Promise.all([
        transcreverSoniox(SONIOX_KEY, { url: urlV }, { diarizacao: false, termos }),
        transcreverSoniox(SONIOX_KEY, { url: urlC }, { diarizacao: true, termos }),
      ]);
      const falas = juntarTrilhas(
        falasDosTokens(v.tokens, () => "Vendedor"),
        falasDosTokens(c.tokens, rotulador(c.tokens, "Cliente")),
      );
      if (!falas.length) return null;
      const ms = Math.max(v.duracaoMs, c.duracaoMs);
      return {
        text: textoRotulado(falas), speakers: falas, segundos: ms / 1000 || null, modelo: MODELO_SONIOX, provedor: "soniox",
        minutos: Math.ceil(v.duracaoMs / 60000) + Math.ceil(c.duracaoMs / 60000),
      };
    } catch (e) {
      console.error("analyze-meeting: trilhas separadas falharam; usando a gravação", e instanceof Error ? e.message : e);
      return null;
    }
  };

  let reaproveitada = false;
  try {
    if (reusarTranscricao) {
      const { data: salva } = await supabase.from("transcriptions")
        .select("full_text, speakers").eq("meeting_id", meetingId)
        .order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (!salva?.full_text?.trim()) throw new Error("Esta reunião não tem transcrição salva. Use Refazer análise.");
      transcript = salva.full_text;
      speakers = salva.speakers ?? null;
      reaproveitada = true;
    }
    if (reaproveitada) {
      // Transcrição já salva: segue direto para a análise.
    } else if (manualTranscript && manualTranscript.trim().length > 0) {
      transcript = manualTranscript.trim();
    } else if (meeting.youtube_url) {
      await supabase.from("meetings").update({ status: "baixando" }).eq("id", meetingId);

      if (!SONIOX_KEY && !Deno.env.get("ASSEMBLYAI_API_KEY")) {
        throw new Error("Nenhum serviço de transcrição configurado (SONIOX_API_KEY ou ASSEMBLYAI_API_KEY).");
      }

      // Reconhece o link (Drive em qualquer formato, Dropbox, OneDrive...) e
      // testa antes: a AssemblyAI só aceita o endereço direto do arquivo.
      const link = classifyLink(meeting.youtube_url);
      // Valida o acesso e entrega a URL direto para a AssemblyAI, que baixa o
      // arquivo nos servidores dela — evita carregar centenas de MB na função.
      let assemblyAudioUrl: string;
      if (link.kind === "drive") assemblyAudioUrl = await validateGoogleDriveUrl(link.id);
      else if (link.kind === "direct") assemblyAudioUrl = await probeDirect(link.url, link.host);
      else throw new LinkError(linkKindError(link) ?? MSG_LINK.pagina);
      await supabase.from("meetings").update({ status: "transcrevendo" }).eq("id", meetingId);

      assumir(await transcrever({ url: assemblyAudioUrl }));
    } else if (meeting.file_url && (trilhas ??= await transcreverTrilhas())) {
      // As duas trilhas da extensão já deram a transcrição com quem falou.
      await supabase.from("meetings").update({ status: "transcrevendo" }).eq("id", meetingId);
      assumir(trilhas);
    } else if (meeting.file_url && await arquivoGrande(supabase, meeting.file_url)) {
      // Vídeo longo: baixar aqui estoura a memória da função. A AssemblyAI
      // baixa direto do Storage por um link assinado (como no Google Drive).
      await supabase.from("meetings").update({ status: "transcrevendo" }).eq("id", meetingId);
      const { data: assinado, error: assinErr } = await supabase.storage
        .from("meeting-files").createSignedUrl(meeting.file_url, 6 * 3600);
      if (assinErr || !assinado?.signedUrl) throw new Error(`Link do arquivo não gerado: ${assinErr?.message ?? "sem URL"}`);
      if (!await comecaComEbml(assinado.signedUrl)) {
        await supabase.from("meetings").update({ status: "erro", error_message: GRAVACAO_CORROMPIDA }).eq("id", meetingId);
        return;
      }
      assumir(await transcrever({ url: assinado.signedUrl }));
    } else if (meeting.file_url) {
      await supabase.from("meetings").update({ status: "baixando" }).eq("id", meetingId);

      const { data: fileData, error: fileError } = await supabase.storage
        .from("meeting-files").download(meeting.file_url);

      if (fileError || !fileData) {
        console.error("Failed to download file:", fileError);
        await supabase.from("meetings").update({
          status: "erro",
          error_message: `Falha ao baixar o arquivo do storage: ${fileError?.message || "arquivo não encontrado"}`,
        }).eq("id", meetingId);
        return;
      }

      let audio: Blob = fileData;
      if (/\.webm$/i.test(meeting.file_url) || meeting.file_type === "webm") {
        const reparado = await repararWebm(fileData);
        if (!reparado) {
          await supabase.from("meetings").update({ status: "erro", error_message: GRAVACAO_CORROMPIDA }).eq("id", meetingId);
          return;
        }
        audio = reparado;
      }

      await supabase.from("meetings").update({ status: "transcrevendo" }).eq("id", meetingId);

      assumir(await transcrever({ blob: audio, nome: meeting.file_url.split("/").pop() || "audio.webm" }));

      await logUsage(supabase, {
        orgId,
        userId: meeting.seller_id,
        meetingId,
        operation: "storage",
        provider: "supabase",
        quantity: fileData.size ?? 0,
        unit: "bytes",
      });
    } else {
      const aoVivo = await transcricaoAoVivo(supabase, meetingId);
      if (!aoVivo) {
        await supabase.from("meetings").update({
          status: "erro",
          error_message: "Nenhum arquivo nem link foi fornecido para esta reunião.",
        }).eq("id", meetingId);
        return;
      }
      transcript = aoVivo.text;
      speakers = aoVivo.speakers;
      segundos = aoVivo.segundos;
      usouAoVivo = true;
    }

    // Duração da reunião (custos da plataforma e minutos por reunião): a do
    // áudio, ou a última fala quando o provedor não informa.
    segundos ??= duracaoDasFalas(speakers);
    const duracao = meeting.duration_seconds || (segundos ? Math.round(segundos) : null);
    if (!meeting.duration_seconds && duracao) {
      await supabase.from("meetings").update({ duration_seconds: duracao }).eq("id", meetingId);
    }

    // Consumo de transcrição, em minutos (a do coach ao vivo já foi contada).
    if (!manualTranscript && !usouAoVivo && !reaproveitada) {
      await logUsage(supabase, {
        orgId,
        userId: meeting.seller_id,
        meetingId,
        operation: "transcricao",
        provider: provedorTranscricao ?? (Deno.env.get("ASSEMBLYAI_API_KEY") ? "assemblyai" : "groq/openai"),
        model: modeloTranscricao ?? (Deno.env.get("ASSEMBLYAI_API_KEY") ? MODELOS_TRANSCRICAO[0] : "whisper"),
        quantity: minutosCobrados ?? (duracao ? Math.ceil(duracao / 60) : 0),
        unit: "minutos",
      });
    }

    // Reanálise: a transcrição nova substitui a anterior (uma por reunião;
    // a tela, o compartilhamento e os painéis leem só uma).
    await supabase.from("transcriptions").delete().eq("meeting_id", meetingId);
    await supabase.from("transcriptions").insert({
      meeting_id: meetingId,
      org_id: orgId,
      full_text: transcript,
      language: "pt-BR",
      speakers: speakers,
    });

    await supabase.from("meetings").update({ status: "analisando" }).eq("id", meetingId);

    // Template, tipo de reunião e base de conhecimento — tudo da organização
    // dona da reunião.
    const [template, meetingTypeContext] = await Promise.all([
      loadTemplate(supabase, orgId, meeting.meeting_type),
      loadMeetingTypeContext(supabase, orgId, meeting.meeting_type),
    ]);
    // Só os documentos da área da reunião (vendas ou atendimento) e os de "ambos".
    const knowledgeContext = await fetchKnowledgeContext(supabase, orgId, knowledgeAreaFor(template));

    const { data: meetingTypeRow } = await supabase
      .from("meeting_types")
      .select("label")
      .eq("org_id", orgId)
      .eq("key", meeting.meeting_type ?? "")
      .maybeSingle();

    // Gravação de um clique (extensão) chega sem os dados do lead: a análise
    // os identifica pela conversa.
    const missingLead = !meeting.lead_name?.trim() || !meeting.lead_company?.trim();
    const leadInstruction = missingLead
      ? `\n\nInclua também no JSON o campo "lead_identificado": {"lead_nome": string | null, "lead_empresa": string | null}, ` +
        `com o nome da pessoa do lado do cliente e a empresa dela, como aparecem na conversa. ` +
        `Use null para o que não for dito com clareza; não invente.`
      : "";

    // Participantes da agenda, quando a reunião veio com eles: ajudam a saber
    // quem é quem na transcrição e de que empresa é o lead (pelo domínio).
    const attendeeList = Array.isArray(meeting.attendees) ? meeting.attendees as { name?: string | null; email?: string; externo?: boolean }[] : [];
    const attendeesContext = attendeeList.length
      ? `\n\nParticipantes do convite da agenda:\n` + attendeeList.slice(0, 30).map((a) =>
          `- ${a.name ? `${a.name} ` : ""}<${a.email}> (${a.externo ? "cliente / de fora" : "equipe da empresa"})`).join("\n")
      : "";

    const analysisPrompt = buildAnalysisPrompt({
      template,
      transcript,
      meetingTitle: meeting.title,
      meetingTypeLabel: meetingTypeRow?.label ?? meeting.meeting_type ?? null,
      meetingTypeContext,
      leadName: meeting.lead_name,
      leadCompany: meeting.lead_company,
      knowledgeContext,
      meetingDate: (meeting.meeting_date ?? meeting.created_at ?? "").slice(0, 10) || null,
    });

    const ia = await chamarIa({
      modelo: ANALYSIS_MODEL,
      reserva: ANALYSIS_FALLBACK_MODEL,
      system: analysisSystemMessage(template),
      mensagens: [{ role: "user", content: analysisPrompt + attendeesContext + leadInstruction }],
      json: true,
    });

    if (!ia.ok) {
      console.error("AI error:", ia.provedor, ia.status, ia.erro);
      await supabase.from("meetings").update({
        status: "erro",
        error_message: `Falha na análise por IA (HTTP ${ia.status}). Tente novamente em alguns minutos.`,
      }).eq("id", meetingId);
      return;
    }

    const rawContent = ia.texto;

    await logUsage(supabase, {
      orgId,
      userId: meeting.seller_id,
      meetingId,
      operation: "analise",
      provider: ia.provedor,
      model: ia.modelo,
      inputTokens: ia.entrada,
      outputTokens: ia.saida,
      quantity: 1,
      unit: "analise",
      estimatedCost: custoEstimado(ia),
    });

    let analysisData;
    try {
      const jsonStr = rawContent.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
      analysisData = JSON.parse(jsonStr);
    } catch {
      console.error("Failed to parse AI response:", rawContent);
      await supabase.from("meetings").update({
        status: "erro",
        error_message: "A IA retornou uma resposta inválida. Tente reprocessar.",
      }).eq("id", meetingId);
      return;
    }

    // A análise e os destaques novos substituem os anteriores: duas análises
    // da mesma reunião contariam em dobro nas médias.
    await Promise.all([
      supabase.from("analysis_results").delete().eq("meeting_id", meetingId),
      supabase.from("highlights").delete().eq("meeting_id", meetingId),
    ]);
    const { error: insertError } = await supabase.from("analysis_results").insert({
      meeting_id: meetingId,
      org_id: orgId,
      overall_score: analysisData.overall_score,
      temperature: analysisData.temperature,
      bant_score: analysisData.bant_score,
      // Playbook de atendimento não tem MEDDIC nem SPIN.
      meddic_score: template.mode === "playbook" ? null : analysisData.meddic_score,
      spin_score: template.mode === "playbook" ? null : analysisData.spin_score,
      playbook_result: template.mode === "playbook" ? analysisData.playbook ?? null : null,
      talk_ratio: analysisData.talk_ratio,
      conversation_metrics: analysisData.conversation_metrics,
      insights: analysisData.insights,
      sales_coach: analysisData.sales_coach,
      rag_results: analysisData.rag_results || null,
      raw_analysis: analysisData,
      methodology: methodologySnapshot(template),
      model_used: ia.modelo,
    });

    if (insertError) {
      console.error("Failed to insert analysis_results:", JSON.stringify(insertError));
      await supabase.from("meetings").update({
        status: "erro",
        error_message: `Falha ao salvar a análise no banco: ${insertError.message || "erro desconhecido"}`,
      }).eq("id", meetingId);
      return;
    }

    if (analysisData.highlights && Array.isArray(analysisData.highlights)) {
      const rows = analysisData.highlights.map((h: any) => ({
        meeting_id: meetingId,
        org_id: orgId,
        highlight_type: h.type,
        text: h.text,
        speaker: h.speaker || null,
      }));
      if (rows.length > 0) await supabase.from("highlights").insert(rows);
    }

    // Preenche só o que o vendedor deixou em branco.
    const leadFound = missingLead ? analysisData.lead_identificado : null;
    const cleanLead = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 120) : null);
    const leadPatch: Record<string, string> = {};
    if (leadFound && !meeting.lead_name?.trim() && cleanLead(leadFound.lead_nome)) leadPatch.lead_name = cleanLead(leadFound.lead_nome)!;
    if (leadFound && !meeting.lead_company?.trim() && cleanLead(leadFound.lead_empresa)) leadPatch.lead_company = cleanLead(leadFound.lead_empresa)!;

    const { error: updateError } = await supabase.from("meetings").update({
      status: "completo",
      overall_score: analysisData.overall_score,
      temperature: analysisData.temperature,
      error_message: null,
      ...leadPatch,
    }).eq("id", meetingId);

    if (updateError) {
      console.error("Failed to update meeting status:", JSON.stringify(updateError));
    }

    // Envio ao CRM do cliente, quando houver um conectado. Falha aqui não
    // afeta a análise: o envio fica na fila da crm-sync.
    try {
      const crmRes = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/crm-sync`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
          "x-internal-secret": Deno.env.get("INTERNAL_FUNCTION_SECRET") ?? "",
        },
        body: JSON.stringify({ meetingId }),
      });
      if (!crmRes.ok) console.error("crm-sync:", crmRes.status, await crmRes.text());
    } catch (err) {
      console.error("crm-sync indisponível:", err);
    }

    console.log("Meeting processing complete:", meetingId);
  } catch (error) {
    console.error("Processing error:", error);
    const errorMessage = error instanceof Error ? error.message : "Erro desconhecido durante o processamento.";
    await supabase
      .from("meetings")
      .update({ status: "erro", error_message: mensagemAmigavel(errorMessage) })
      .eq("id", meetingId);
  }
}

// ── Handler ─────────────────────────────────────────────────────────────────

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;

  try {
    // Chamada interna (upload-recording, import-bulk-meetings) traz o segredo
    // compartilhado; chamada do app traz o token do usuário.
    const internal = isInternalCall(req);
    const ctx = internal ? null : await getCaller(req);
    const admin = ctx?.admin ?? adminClient();

    const { meetingId, manualTranscript, reusarTranscricao } = await req.json();

    if (!meetingId) {
      return json(req, { error: "meetingId is required" }, 400);
    }

    const meetingQuery = admin
      .from("meetings")
      .select("id, status, seller_id, org_id, file_url, youtube_url, meeting_bot_id")
      .eq("id", meetingId);

    // Do app, a reunião precisa ser da organização de quem chamou.
    const { data: meeting } = ctx
      ? await meetingQuery.eq("org_id", ctx.orgId).maybeSingle()
      : await meetingQuery.maybeSingle();

    if (!meeting) {
      return json(req, { error: "Reunião não encontrada" }, 404);
    }

    if (ctx && meeting.seller_id !== ctx.userId && ctx.role !== "admin") {
      return json(req, { error: "Sem permissão para processar esta reunião" }, 403);
    }

    // Sem gravação: se o robô ainda vai entregá-la (chega alguns minutos depois
    // que a chamada acaba, e a análise começa sozinha), não mexe na reunião. Se
    // não vem gravação, a análise usa a transcrição do coach ao vivo, quando há.
    // Refazer só a análise: precisa da transcrição salva; a gravação não importa.
    if (reusarTranscricao) {
      const { data: salva } = await admin.from("transcriptions")
        .select("id").eq("meeting_id", meetingId).limit(1).maybeSingle();
      if (!salva) {
        return json(req, { error: "Esta reunião não tem transcrição salva. Use Refazer análise.", code: "sem_transcricao" }, 409);
      }
    } else if (!manualTranscript?.trim() && !meeting.file_url && !meeting.youtube_url) {
      const { data: robo } = meeting.meeting_bot_id
        ? await admin.from("meeting_bots").select("status").eq("id", meeting.meeting_bot_id).maybeSingle()
        : { data: null };
      if (robo && ROBO_ATIVO.includes(robo.status)) {
        return json(req, {
          error: "A gravação do robô ainda não chegou. A análise começa sozinha alguns minutos depois que a reunião acaba.",
          code: "sem_gravacao",
        }, 409);
      }
      if (meeting.status === "ao_vivo" && !robo) {
        return json(req, { error: "A reunião ainda está sendo gravada.", code: "sem_gravacao" }, 409);
      }
      const { count } = await admin.from("transcription_segments")
        .select("id", { count: "exact", head: true }).eq("meeting_id", meetingId).eq("is_final", true);
      if (!count) {
        return json(req, { error: "Nenhum arquivo nem link foi fornecido para esta reunião.", code: "sem_gravacao" }, 409);
      }
    }

    await assertQuota(admin, meeting.org_id, "analise", 1);

    await admin.from("meetings").update({
      status: reusarTranscricao ? "analisando" : "transcrevendo",
      error_message: null,
    }).eq("id", meetingId);

    EdgeRuntime.waitUntil(
      processMeeting(meetingId, manualTranscript || null, !!reusarTranscricao).catch((err) => {
        console.error("Background processing failed:", err);
        const msg = err instanceof Error ? err.message : "Erro inesperado no processamento.";
        adminClient().from("meetings").update({
          status: "erro",
          error_message: msg,
        }).eq("id", meetingId);
      })
    );

    return json(req, { success: true, message: "Processing started" });
  } catch (error) {
    if (error instanceof HttpError) {
      return json(req, { error: error.message, code: error.code }, error.status);
    }
    console.error("analyze-meeting error:", error);
    return json(req, { error: error instanceof Error ? error.message : "Unknown error" }, 500);
  }
});
