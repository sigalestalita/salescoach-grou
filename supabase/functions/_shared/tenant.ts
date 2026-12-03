// Contexto de organização para as edge functions.
//
// Toda função que toca dados de cliente resolve aqui quem está chamando, a que
// organização pertence e se a operação cabe na cota do plano. As funções usam
// service role para escrever, então o escopo de organização é responsabilidade
// explícita deste módulo — a RLS não protege chamadas com service role.

import { createClient, SupabaseClient } from "npm:@supabase/supabase-js@2.49.1";

export const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
export const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
export const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ??
  Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!;

export type AppRole = "admin" | "gestor" | "vendedor";

export interface CallerContext {
  userId: string;
  email: string | null;
  orgId: string;
  role: AppRole | null;
  teamId: string | null;
  admin: SupabaseClient;
}

export class HttpError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message);
  }
}

export function adminClient(): SupabaseClient {
  return createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
}

function constantTimeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Chamada função→função autenticada pelo segredo compartilhado. */
export function hasInternalSecret(req: Request): boolean {
  const expected = Deno.env.get("INTERNAL_FUNCTION_SECRET");
  const received = req.headers.get("x-internal-secret");
  if (!expected || !received) return false;
  return constantTimeEquals(expected, received);
}

/**
 * Chamada feita com a service role key. Só acontece entre funções do próprio
 * projeto — a chave nunca sai do servidor. Serve de alternativa enquanto
 * INTERNAL_FUNCTION_SECRET não estiver configurado.
 */
export function isServiceRoleCall(req: Request): boolean {
  const header = req.headers.get("Authorization");
  if (!header?.startsWith("Bearer ")) return false;
  return constantTimeEquals(header.slice(7).trim(), SERVICE_ROLE_KEY);
}

/** Origem interna: segredo compartilhado ou service role. */
export function isInternalCall(req: Request): boolean {
  return hasInternalSecret(req) || isServiceRoleCall(req);
}

/**
 * Identifica o chamador e a organização dele. Lança HttpError quando o token é
 * inválido ou quando o usuário ainda não pertence a nenhuma organização.
 */
export async function getCaller(req: Request): Promise<CallerContext> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    throw new HttpError(401, "Não autorizado");
  }

  const userClient = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
  });

  const { data: { user }, error } = await userClient.auth.getUser();
  if (error || !user) throw new HttpError(401, "Sessão inválida");

  const admin = adminClient();
  const [{ data: profile }, { data: support }] = await Promise.all([
    admin.from("profiles").select("org_id, team_id").eq("user_id", user.id).maybeSingle(),
    admin.from("platform_admins").select("support_org_id, support_can_edit").eq("user_id", user.id)
      .not("support_org_id", "is", null).gt("support_until", new Date().toISOString()).maybeSingle(),
  ]);

  if (support) {
    // "Ver conta" é só leitura, e as funções gastam ou escrevem na conta. Sem
    // este bloqueio, rodariam com a organização do próprio operador.
    if (!support.support_can_edit) {
      throw new HttpError(403, "Indisponível no modo suporte (só leitura).", "SUPPORT_READ_ONLY");
    }
    // "Configurar conta": o operador age como admin da empresa visitada, mesmo
    // com a demonstração vencida (é justamente quando ele pode precisar entrar).
    return {
      userId: user.id,
      email: user.email ?? null,
      orgId: support.support_org_id,
      role: "admin",
      teamId: null,
      admin,
    };
  }

  // Empresa ativa = profiles.org_id; o vínculo de verdade é user_roles (uma
  // pessoa pode ser de mais de uma empresa). Se a ativa ficou vazia ou aponta
  // para uma empresa sem vínculo, mas a pessoa é de outra, ativa essa e segue:
  // gravação, robô e análise nunca se perdem por causa da empresa ativa.
  let orgId: string | null = profile?.org_id ?? null;
  let teamId: string | null = profile?.team_id ?? null;
  // Quem tem mais de um papel na mesma empresa (ex.: admin e gestor) fica com o
  // mais alto. maybeSingle() aqui dava erro com duas linhas e o papel sumia.
  const ORDEM: Record<string, number> = { admin: 0, gestor: 1, vendedor: 2 };
  const maisAlto = <T extends { role: string }>(rows: T[]): T | null =>
    [...rows].sort((a, b) => (ORDEM[a.role] ?? 9) - (ORDEM[b.role] ?? 9))[0] ?? null;
  const papelNa = async (id: string) =>
    maisAlto(((await admin.from("user_roles").select("role").eq("user_id", user.id).eq("org_id", id)).data ?? []) as { role: string }[]);
  const statusDa = async (id: string) =>
    (await admin.from("organizations").select("status, demo_ends_at").eq("id", id).maybeSingle()).data;

  // Cargo e status da organização não dependem um do outro: em série eram duas
  // idas ao banco na frente de toda chamada, e isso aparecia na fala do treino.
  let [roleRow, org] = orgId ? await Promise.all([papelNa(orgId), statusDa(orgId)]) : [null, null];

  if (!orgId || !roleRow) {
    const { data: vinculos } = await admin.from("user_roles")
      .select("org_id, role, team_id").eq("user_id", user.id);
    // Prefere uma empresa ativa; entre as ativas, a primeira por id (estável).
    // Uma linha por empresa, com o papel mais alto dela.
    const porEmpresa = new Map<string, { org_id: string; role: string; team_id: string | null }>();
    for (const v of (vinculos ?? []) as { org_id: string; role: string; team_id: string | null }[]) {
      if (!v.org_id || v.org_id === orgId) continue;
      const atual = porEmpresa.get(v.org_id);
      if (!atual || (ORDEM[v.role] ?? 9) < (ORDEM[atual.role] ?? 9)) porEmpresa.set(v.org_id, v);
    }
    const candidatas = [...porEmpresa.values()].sort((a, b) => a.org_id.localeCompare(b.org_id));
    let escolhida: { org_id: string; role: string; team_id: string | null } | null = null;
    let orgEscolhida: typeof org = null;
    for (const v of candidatas) {
      const o = await statusDa(v.org_id);
      if (o && ["trial", "active", "past_due"].includes(o.status)) { escolhida = v; orgEscolhida = o; break; }
      if (!escolhida) { escolhida = v; orgEscolhida = o; }
    }
    if (escolhida) {
      orgId = escolhida.org_id;
      teamId = escolhida.team_id ?? null;
      roleRow = { role: escolhida.role };
      org = orgEscolhida;
      // Grava como ativa, para o app e as próximas chamadas já virem certos.
      const { error: perfilErr } = await admin.from("profiles")
        .upsert({ user_id: user.id, org_id: orgId, team_id: teamId }, { onConflict: "user_id" });
      if (perfilErr) console.error("getCaller: não ativou a empresa do usuário", perfilErr.message);
    }
  }

  if (!orgId) {
    throw new HttpError(403, "Usuário sem organização. Solicite um convite ao administrador.");
  }

  if (!org || !["trial", "active", "past_due"].includes(org.status)) {
    throw new HttpError(402, "Conta suspensa. Fale com o administrador da plataforma.", "ORG_INACTIVE");
  }
  if (org.demo_ends_at && new Date(org.demo_ends_at) <= new Date()) {
    throw new HttpError(402, "A demonstração terminou. Fale com a equipe do Sales Coach para continuar.", "DEMO_ENDED");
  }

  return {
    userId: user.id,
    email: user.email ?? null,
    orgId,
    role: (roleRow?.role as AppRole) ?? null,
    teamId,
    admin,
  };
}

export function requireRole(ctx: CallerContext, ...roles: AppRole[]): void {
  if (!ctx.role || !roles.includes(ctx.role)) {
    throw new HttpError(403, "Permissão insuficiente para esta operação");
  }
}

/** A organização está ativa (não suspensa/cancelada)? */
export async function assertOrgActive(ctx: CallerContext): Promise<void> {
  const { data: org } = await ctx.admin
    .from("organizations")
    .select("status, demo_ends_at")
    .eq("id", ctx.orgId)
    .maybeSingle();

  if (!org || !["trial", "active", "past_due"].includes(org.status)) {
    throw new HttpError(402, "Assinatura inativa. Fale com o administrador da conta.");
  }
  if (org.demo_ends_at && new Date(org.demo_ends_at) <= new Date()) {
    throw new HttpError(402, "A demonstração terminou. Fale com a equipe do Sales Coach para continuar.", "DEMO_ENDED");
  }
}

/**
 * Bloqueia a operação quando ela estoura o limite do plano. Um plano sem o
 * limite declarado — ou uma organização sem assinatura — é ilimitado.
 */
export async function assertQuota(
  admin: SupabaseClient,
  orgId: string,
  metric: string,
  requested = 1,
): Promise<void> {
  const { data, error } = await admin.rpc("check_org_quota", {
    _org_id: orgId,
    _metric: metric,
    _requested: requested,
  });

  if (error) {
    console.error("check_org_quota falhou; liberando a operação:", error.message);
    return;
  }

  if (data === false) {
    throw new HttpError(
      402,
      `Limite do plano atingido para "${metric}" neste ciclo. Ajuste o plano para continuar.`,
      "QUOTA_EXCEEDED",
    );
  }
}

export interface UsageRecord {
  orgId: string;
  userId?: string | null;
  meetingId?: string | null;
  operation:
    | "transcricao"
    | "analise"
    | "embedding"
    | "rag"
    | "generate_arguments"
    | "live_transcricao"
    | "live_coach"
    | "extracao_documento"
    | "storage"
    | "roleplay"
    | "assistant_chat"
    | "sugestao_metodologia"
    | "sugestao_perfis"
    | "dica_do_dia";
  model?: string | null;
  provider?: string | null;
  inputTokens?: number;
  outputTokens?: number;
  quantity?: number;
  unit?: string;
  estimatedCost?: number;
}

/** Grava consumo. Nunca derruba a operação principal em caso de falha. */
export async function logUsage(admin: SupabaseClient, usage: UsageRecord): Promise<void> {
  const { error } = await admin.from("api_usage_logs").insert({
    org_id: usage.orgId,
    user_id: usage.userId ?? null,
    meeting_id: usage.meetingId ?? null,
    operation_type: usage.operation,
    model_used: usage.model ?? "desconhecido",
    provider: usage.provider ?? null,
    input_tokens: usage.inputTokens ?? 0,
    output_tokens: usage.outputTokens ?? 0,
    quantity: usage.quantity ?? 0,
    unit: usage.unit ?? null,
    estimated_cost: usage.estimatedCost ?? 0,
  });

  if (error) console.error("Falha ao registrar consumo:", error.message);
}

export async function writeAudit(
  admin: SupabaseClient,
  entry: {
    orgId: string;
    actorUserId?: string | null;
    action: string;
    entity?: string;
    entityId?: string;
    metadata?: Record<string, unknown>;
  },
): Promise<void> {
  const { error } = await admin.from("audit_log").insert({
    org_id: entry.orgId,
    actor_user_id: entry.actorUserId ?? null,
    action: entry.action,
    entity: entry.entity ?? null,
    entity_id: entry.entityId ?? null,
    metadata: entry.metadata ?? null,
  });
  if (error) console.error("Falha ao registrar auditoria:", error.message);
}

/** Domínios próprios cadastrados, para liberar CORS. */
export async function customDomains(admin: SupabaseClient): Promise<string[]> {
  const { data } = await admin
    .from("organizations")
    .select("custom_domain")
    .not("custom_domain", "is", null);
  return (data ?? []).map((r: { custom_domain: string }) => r.custom_domain.toLowerCase());
}
