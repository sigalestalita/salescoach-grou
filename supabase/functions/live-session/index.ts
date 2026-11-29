// Sessão de transcrição ao vivo (extensão).
//
// Antes, o áudio passava por um WebSocket aberto na função live-transcribe,
// que repassava à AssemblyAI. Edge function tem tempo máximo de vida (150 s
// no plano gratuito, 400 s nos pagos) e pode ser encerrada antes disso com o
// socket aberto: o live parava sozinho no meio da reunião.
//
// Agora a extensão conecta direto na AssemblyAI com um token temporário que
// esta função emite (a chave da AssemblyAI nunca sai do servidor), uma
// conexão por trilha: "vendedor" (microfone) e "cliente" (áudio da aba).
//
// Extensão 1.16+: com SONIOX_API_KEY, a sessão é na Soniox (chave temporária
// por trilha, mesmo esquema). A extensão diz o que sabe usar em "provedores";
// as versões antigas não mandam nada e continuam recebendo tokens da
// AssemblyAI. AO_VIVO=assemblyai força a AssemblyAI.
//
// POST com o token do usuário:
//   { action: "start", meetingId, channels?: ["vendedor","cliente"], provedores?: ["soniox","assemblyai"] }
//       → { provedor: "assemblyai", tokens: { vendedor: "...", cliente: "..." } }
//       → { provedor: "soniox", url, config, tokens }  (config é a primeira mensagem do WebSocket)
//   { action: "finish", meetingId, seconds, channels, provedor? }
//       → registra o consumo em api_usage_logs

import { json, preflight } from "../_shared/cors.ts";
import { getCaller, HttpError } from "../_shared/tenant.ts";
import { avisarFalhaDeConta, falhaDeConta, MSG_SEM_CREDITO_AO_VIVO } from "../_shared/assembly.ts";
import { termosDaReuniao } from "../_shared/vocabulario.ts";

const ASSEMBLY_KEY = Deno.env.get("ASSEMBLYAI_API_KEY") ?? "";
const SONIOX_KEY = Deno.env.get("SONIOX_API_KEY") ?? "";
const AO_VIVO = (Deno.env.get("AO_VIVO") ?? "").toLowerCase();
const SONIOX_WS = "wss://stt-rt.soniox.com/transcribe-websocket";
const MODELO_SONIOX_AO_VIVO = "stt-rt-v6";
const CHANNELS = ["vendedor", "cliente"] as const;
type Channel = (typeof CHANNELS)[number];
// Uma reunião longa cabe com folga; a AssemblyAI aceita até 3 horas.
const MAX_SESSION_SECONDS = 3 * 60 * 60;

// deno-lint-ignore no-explicit-any
async function assemblyToken(admin: any): Promise<string> {
  const q = new URLSearchParams({
    // Prazo para abrir a conexão; a sessão em si dura até MAX_SESSION_SECONDS.
    expires_in_seconds: "600",
    max_session_duration_seconds: String(MAX_SESSION_SECONDS),
  });
  const r = await fetch(`https://streaming.assemblyai.com/v3/token?${q}`, { headers: { Authorization: ASSEMBLY_KEY } });
  const body = await r.json().catch(() => ({}));
  if (!r.ok || !body?.token) {
    const corpo = JSON.stringify(body);
    console.error("AssemblyAI token:", r.status, corpo);
    if (falhaDeConta(r.status, corpo)) {
      await avisarFalhaDeConta(admin, "dicas ao vivo (live-session)", `HTTP ${r.status} ${corpo}`);
      throw new HttpError(402, MSG_SEM_CREDITO_AO_VIVO, "sem_credito");
    }
    throw new HttpError(502, "Transcrição ao vivo indisponível agora.");
  }
  return body.token;
}

/** Chave temporária da Soniox para uma trilha (só abre conexão de transcrição). */
async function sonioxChave(referencia: string): Promise<string> {
  const r = await fetch("https://api.soniox.com/v1/auth/temporary-api-key", {
    method: "POST",
    headers: { Authorization: `Bearer ${SONIOX_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      usage_type: "transcribe_websocket",
      expires_in_seconds: 600,
      max_session_duration_seconds: MAX_SESSION_SECONDS,
      client_reference_id: referencia.slice(0, 256),
    }),
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok || !body?.api_key) throw new Error(`Soniox chave temporária ${r.status}: ${JSON.stringify(body).slice(0, 200)}`);
  return body.api_key;
}

/**
 * Primeira mensagem do WebSocket da Soniox. Ao vivo vão só os nomes (empresa,
 * vendedor, lead): a lista de produtos fazia o modelo "ouvir" produto onde
 * ninguém falou, e a dica sairia em cima disso.
 */
// deno-lint-ignore no-explicit-any
async function sonioxConfig(admin: any, meetingId: string) {
  const { data: m } = await admin.from("meetings").select("org_id, seller_id, lead_name, lead_company").eq("id", meetingId).maybeSingle();
  const [{ data: org }, { data: vendedor }] = await Promise.all([
    admin.from("organizations").select("name").eq("id", m?.org_id).maybeSingle(),
    admin.from("profiles").select("full_name").eq("user_id", m?.seller_id).maybeSingle(),
  ]);
  const termos = termosDaReuniao([org?.name, vendedor?.full_name, m?.lead_name, m?.lead_company]);
  return {
    model: MODELO_SONIOX_AO_VIVO,
    audio_format: "pcm_s16le",
    sample_rate: 16000,
    num_channels: 1,
    language_hints: ["pt"],
    enable_endpoint_detection: true,
    ...(termos.length ? { context: { terms: termos } } : {}),
  };
}

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;

  try {
    const ctx = await getCaller(req);
    const body = await req.json().catch(() => ({}));
    const meetingId = String(body.meetingId ?? "");
    if (!meetingId) throw new HttpError(400, "meetingId é obrigatório");

    const { data: meeting } = await ctx.admin.from("meetings")
      .select("id, org_id, seller_id").eq("id", meetingId).maybeSingle();
    if (!meeting || meeting.org_id !== ctx.orgId || meeting.seller_id !== ctx.userId) {
      throw new HttpError(403, "Reunião não encontrada");
    }

    const channels = (Array.isArray(body.channels) ? body.channels : CHANNELS)
      .filter((c: string): c is Channel => (CHANNELS as readonly string[]).includes(c));
    if (!channels.length) throw new HttpError(400, "Nenhuma trilha válida");

    if (body.action === "start") {
      const aceitaSoniox = Array.isArray(body.provedores) && body.provedores.includes("soniox");
      if (aceitaSoniox && SONIOX_KEY && AO_VIVO !== "assemblyai") {
        try {
          const tokens: Partial<Record<Channel, string>> = {};
          await Promise.all(channels.map(async (c: Channel) => { tokens[c] = await sonioxChave(`${meetingId}:${c}`); }));
          return json(req, { provedor: "soniox", url: SONIOX_WS, config: await sonioxConfig(ctx.admin, meetingId), tokens });
        } catch (e) {
          // A Soniox não respondeu: a reunião segue com a AssemblyAI.
          console.error("live-session: Soniox indisponível, usando a AssemblyAI:", e instanceof Error ? e.message : e);
        }
      }
      if (!ASSEMBLY_KEY) throw new HttpError(503, "Transcrição ao vivo não configurada.");
      const tokens: Partial<Record<Channel, string>> = {};
      await Promise.all(channels.map(async (c: Channel) => { tokens[c] = await assemblyToken(ctx.admin); }));
      return json(req, { provedor: "assemblyai", tokens });
    }

    if (body.action === "finish") {
      const seconds = Math.min(Math.max(Number(body.seconds) || 0, 0), MAX_SESSION_SECONDS);
      const minutes = Math.ceil(seconds / 60) * channels.length;
      if (minutes > 0) {
        const { error } = await ctx.admin.from("api_usage_logs").insert({
          org_id: ctx.orgId,
          user_id: ctx.userId,
          meeting_id: meetingId,
          operation_type: "live_transcricao",
          model_used: body.provedor === "soniox" ? MODELO_SONIOX_AO_VIVO : "u3-rt-pro",
          provider: body.provedor === "soniox" ? "soniox" : "assemblyai",
          quantity: minutes,
          unit: "minutos",
        });
        if (error) console.error("live-session: consumo não registrado:", error.message);
      }
      return json(req, { ok: true });
    }

    throw new HttpError(400, "Ação desconhecida");
  } catch (e) {
    if (e instanceof HttpError) return json(req, { error: e.message, code: e.code }, e.status);
    console.error("live-session:", e);
    return json(req, { error: "Erro inesperado" }, 500);
  }
});
