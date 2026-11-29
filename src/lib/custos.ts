/**
 * Custos de sustentação das APIs (tela Plataforma → Custos de API).
 *
 * Entra o uso agregado do banco (platform_uso_apis): minutos da AssemblyAI,
 * tokens do Gemini e gravações do robô da Recall.ai, por empresa. Sai o custo
 * do período, o custo por usuário ativo por mês e uma projeção a partir de
 * premissas editáveis (usuários, reuniões, duração, uso do robô e do coach ao
 * vivo). Só regras aqui, sem banco nem tela, para testar.
 */

export interface Precos {
  /** R$ por US$. */
  cambio: number;
  /** AssemblyAI depois da reunião (Universal-2 + separação de vozes), US$ por hora. */
  assembly_gravacao_hora: number;
  /** AssemblyAI depois da reunião com o STT-3.7 (+ separação de vozes + vocabulário), US$ por hora. */
  assembly_stt37_hora: number;
  /** Soniox: depois da reunião (por trilha) e ao vivo, US$ por hora. */
  soniox_gravacao_hora: number;
  soniox_ao_vivo_hora: number;
  /** AssemblyAI ao vivo (u3-rt-pro), US$ por hora de cada trilha. */
  assembly_ao_vivo_hora: number;
  /** Robô da Recall.ai, US$ por hora gravada. */
  recall_hora: number;
  /** Gemini, US$ por milhão de tokens. */
  gemini_flash_entrada: number;
  gemini_flash_saida: number;
  gemini_lite_entrada: number;
  gemini_lite_saida: number;
  gemini_pro_entrada: number;
  gemini_pro_saida: number;
  /** Multiplicador do gateway da Lovable sobre o preço do Google (1 = mesmo preço). */
  gateway_fator: number;
  /** Claude, direto na Anthropic, US$ por milhão de tokens. */
  claude_haiku_entrada: number;
  claude_haiku_saida: number;
  claude_sonnet_entrada: number;
  claude_sonnet_saida: number;
  claude_opus_entrada: number;
  claude_opus_saida: number;
  /** Planos mensais, US$ por mês (só a parte que cabe ao Sales Coach). */
  lovable_mes: number;
  lovable_cloud_mes: number;
  resend_mes: number;
  elevenlabs_mes: number;
  /** Quanto o cliente paga, R$ por usuário por mês. */
  preco_usuario_brl: number;
  /** Impostos e taxas sobre a receita (nota, cartão), em %. */
  impostos_pct: number;
}

/** Preços de tabela em nov/2026 (Recall no plano Startup). Editáveis na tela; confira nas faturas. */
export const PRECOS_PADRAO: Precos = {
  cambio: 5.4,
  assembly_gravacao_hora: 0.17,
  assembly_stt37_hora: 0.28, // 0,21 + 0,02 (vozes) + 0,05 (vocabulário)
  soniox_gravacao_hora: 0.1,
  soniox_ao_vivo_hora: 0.12,
  assembly_ao_vivo_hora: 0.45,
  recall_hora: 0.25, // plano Startup da Recall.ai (tabela pública: 0,50)
  gemini_flash_entrada: 0.3,
  gemini_flash_saida: 2.5,
  gemini_lite_entrada: 0.1,
  gemini_lite_saida: 0.4,
  gemini_pro_entrada: 1.25,
  gemini_pro_saida: 10,
  gateway_fator: 1,
  claude_haiku_entrada: 0.1,
  claude_haiku_saida: 0.5,
  claude_sonnet_entrada: 2,
  claude_sonnet_saida: 10,
  claude_opus_entrada: 4,
  claude_opus_saida: 20,
  // Planos em nov/2026: Lovable Pro, Resend Pro (50 mil e-mails/mês) e
  // ElevenLabs Starter. O Lovable Cloud depende da fatura; ajuste na tela.
  lovable_mes: 25,
  lovable_cloud_mes: 0,
  resend_mes: 20,
  elevenlabs_mes: 5,
  preco_usuario_brl: 89.9,
  // Lucro presumido, software (CNAE 62.02): PIS 0,65 + COFINS 3 + IRPJ 4,8 +
  // CSLL 2,88 + ISS (2% em Curitiba) ≈ 13,3%, mais a taxa do meio de
  // pagamento. Em 2027 a CBS substitui PIS e COFINS: revise. Ajuste na tela.
  impostos_pct: 16,
};

export const CAMPOS_PRECO: { key: keyof Precos; label: string; unidade: string }[] = [
  { key: "cambio", label: "Câmbio", unidade: "R$ por US$" },
  { key: "recall_hora", label: "Recall.ai (robô)", unidade: "US$ / hora gravada" },
  { key: "assembly_gravacao_hora", label: "AssemblyAI depois da reunião (Universal-2)", unidade: "US$ / hora" },
  { key: "assembly_stt37_hora", label: "AssemblyAI depois da reunião (STT-3.7)", unidade: "US$ / hora, com vozes e vocabulário" },
  { key: "soniox_gravacao_hora", label: "Soniox depois da reunião", unidade: "US$ / hora por trilha" },
  { key: "soniox_ao_vivo_hora", label: "Soniox ao vivo", unidade: "US$ / hora por trilha" },
  { key: "assembly_ao_vivo_hora", label: "AssemblyAI ao vivo", unidade: "US$ / hora por trilha" },
  { key: "gemini_flash_entrada", label: "Gemini Flash, entrada", unidade: "US$ / milhão de tokens" },
  { key: "gemini_flash_saida", label: "Gemini Flash, saída", unidade: "US$ / milhão de tokens" },
  { key: "gemini_lite_entrada", label: "Gemini Flash-Lite, entrada", unidade: "US$ / milhão de tokens" },
  { key: "gemini_lite_saida", label: "Gemini Flash-Lite, saída", unidade: "US$ / milhão de tokens" },
  { key: "gemini_pro_entrada", label: "Gemini Pro, entrada", unidade: "US$ / milhão de tokens" },
  { key: "gemini_pro_saida", label: "Gemini Pro, saída", unidade: "US$ / milhão de tokens" },
  { key: "gateway_fator", label: "Fator do gateway Lovable", unidade: "× preço do Google" },
  { key: "claude_haiku_entrada", label: "Claude Haiku, entrada", unidade: "US$ / milhão de tokens" },
  { key: "claude_haiku_saida", label: "Claude Haiku, saída", unidade: "US$ / milhão de tokens" },
  { key: "claude_sonnet_entrada", label: "Claude Sonnet, entrada", unidade: "US$ / milhão de tokens" },
  { key: "claude_sonnet_saida", label: "Claude Sonnet, saída", unidade: "US$ / milhão de tokens" },
  { key: "claude_opus_entrada", label: "Claude Opus, entrada", unidade: "US$ / milhão de tokens" },
  { key: "claude_opus_saida", label: "Claude Opus, saída", unidade: "US$ / milhão de tokens" },
  { key: "lovable_mes", label: "Lovable (assinatura)", unidade: "US$ / mês, parte do Sales Coach" },
  { key: "lovable_cloud_mes", label: "Lovable Cloud (banco e funções)", unidade: "US$ / mês além do incluso, sem a IA" },
  { key: "resend_mes", label: "Resend (e-mails)", unidade: "US$ / mês, parte do Sales Coach" },
  { key: "elevenlabs_mes", label: "ElevenLabs (vozes)", unidade: "US$ / mês" },
  { key: "preco_usuario_brl", label: "Preço do Sales Coach", unidade: "R$ por usuário / mês" },
  { key: "impostos_pct", label: "Impostos e taxas", unidade: "% da receita" },
];

/** Serviços cobrados por plano mensal, não por uso. */
export type Plano = "lovable" | "lovable_cloud" | "resend" | "elevenlabs";
export const PLANOS: { key: Plano; nome: string; preco: keyof Precos }[] = [
  { key: "lovable", nome: "Lovable (sistema e publicação)", preco: "lovable_mes" },
  { key: "lovable_cloud", nome: "Lovable Cloud (banco, login, arquivos, funções)", preco: "lovable_cloud_mes" },
  { key: "resend", nome: "Resend (e-mails)", preco: "resend_mes" },
  { key: "elevenlabs", nome: "ElevenLabs (vozes dos treinos)", preco: "elevenlabs_mes" },
];

/** Soma dos planos mensais, US$. */
export const planosMes = (p: Precos) => PLANOS.reduce((s, x) => s + num(p[x.preco]), 0);

/** Junta os preços salvos aos padrões (campo ausente ou inválido fica no padrão). */
export function comPadroes(salvos: Partial<Record<keyof Precos, unknown>> | null | undefined): Precos {
  const p = { ...PRECOS_PADRAO };
  for (const k of Object.keys(p) as (keyof Precos)[]) {
    const v = Number(salvos?.[k]);
    if (salvos && salvos[k] != null && Number.isFinite(v) && v >= 0) p[k] = v;
  }
  return p;
}

export interface EmpresaUso {
  org_id: string;
  nome: string;
  status?: string | null;
  usuarios: number;
  usuarios_ativos: number;
  reunioes: number;
  minutos: number;
  reunioes_robo: number;
  minutos_robo: number;
  reunioes_ao_vivo: number;
  minutos_ao_vivo: number;
  /** Robôs da Recall que entraram numa chamada e o tempo deles (migração 20261128150000). */
  robos?: number;
  minutos_robos?: number;
}

/** Coach ao vivo por reunião no período (platform-orgs, ação custos). Minutos já somam as trilhas. */
export interface AoVivoDiag {
  reunioes: number;
  sessoes: number;
  minutos_transmitidos: number;
  com_duracao: { reunioes: number; minutos_transmitidos: number; minutos_reuniao: number };
  sem_duracao: { reunioes: number; minutos_transmitidos: number };
  acima: { reunioes: number; minutos_excedentes: number };
  varias_sessoes: number;
}

export interface LinhaUso {
  org_id: string | null;
  provedor: string | null;
  operacao: string;
  modelo: string | null;
  chamadas: number;
  tokens_entrada: number;
  tokens_saida: number;
  quantidade: number;
  unidade: string | null;
}

export interface Uso {
  desde: string;
  empresas: EmpresaUso[];
  uso: LinhaUso[];
  /** Pessoas distintas (quem está em mais de uma empresa conta uma vez). */
  usuarios_total?: number;
  usuarios_ativos_total?: number;
  emails_enviados?: number;
}

export type Api = "recall" | "assembly_gravacao" | "assembly_ao_vivo" | "gemini";
export const APIS: { key: Api; nome: string }[] = [
  { key: "recall", nome: "Recall.ai (robô nas reuniões)" },
  { key: "assembly_gravacao", nome: "Transcrição depois da reunião (AssemblyAI e Soniox)" },
  { key: "assembly_ao_vivo", nome: "Transcrição do coach ao vivo (AssemblyAI e Soniox)" },
  { key: "gemini", nome: "IA de texto: Gemini e Claude (análise, coach, assistente)" },
];

/** Operações de IA que acontecem por reunião (crescem com os minutos de reunião). */
const IA_DA_REUNIAO = new Set(["analise", "live_coach"]);

const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);

export function precoGemini(modelo: string | null, p: Precos): { entrada: number; saida: number } {
  const m = (modelo ?? "").toLowerCase();
  if (m.includes("lite")) return { entrada: p.gemini_lite_entrada, saida: p.gemini_lite_saida };
  if (m.includes("pro")) return { entrada: p.gemini_pro_entrada, saida: p.gemini_pro_saida };
  return { entrada: p.gemini_flash_entrada, saida: p.gemini_flash_saida };
}

/** Claude pela API da Anthropic (sem gateway); os tokens de entrada já vêm com o cache descontado. */
export function precoClaude(modelo: string | null, p: Precos): { entrada: number; saida: number } {
  const m = (modelo ?? "").toLowerCase();
  if (m.includes("haiku")) return { entrada: p.claude_haiku_entrada, saida: p.claude_haiku_saida };
  if (m.includes("opus")) return { entrada: p.claude_opus_entrada, saida: p.claude_opus_saida };
  return { entrada: p.claude_sonnet_entrada, saida: p.claude_sonnet_saida };
}

// Texto com Gemini (direto ou pelo gateway da Lovable) ou Claude (Anthropic).
// Voz (TTS) e outros modelos do gateway ficam em "outros".
const ehGemini = (l: LinhaUso) => /gemini/i.test(l.modelo ?? "") && !/tts/i.test(l.modelo ?? "");
const ehClaude = (l: LinhaUso) => /^claude-/i.test(l.modelo ?? "");

/** Custo em US$ de uma linha de uso; api null = fora das três APIs (CRM, armazenamento, voz…). */
export function custoDaLinha(l: LinhaUso, p: Precos): { api: Api | null; usd: number } {
  if (l.provedor === "soniox") {
    const ao = l.operacao === "live_transcricao";
    const hora = ao ? p.soniox_ao_vivo_hora : p.soniox_gravacao_hora;
    return { api: ao ? "assembly_ao_vivo" : "assembly_gravacao", usd: (num(l.quantidade) / 60) * hora };
  }
  if (l.provedor === "assemblyai") {
    const ao = l.operacao === "live_transcricao";
    const hora = ao ? p.assembly_ao_vivo_hora : /^assemblyai-stt/i.test(l.modelo ?? "") ? p.assembly_stt37_hora : p.assembly_gravacao_hora;
    return { api: ao ? "assembly_ao_vivo" : "assembly_gravacao", usd: (num(l.quantidade) / 60) * hora };
  }
  if (ehGemini(l)) {
    const g = precoGemini(l.modelo, p);
    const usd = ((num(l.tokens_entrada) * g.entrada + num(l.tokens_saida) * g.saida) / 1e6) * p.gateway_fator;
    return { api: "gemini", usd };
  }
  if (ehClaude(l)) {
    const c = precoClaude(l.modelo, p);
    return { api: "gemini", usd: (num(l.tokens_entrada) * c.entrada + num(l.tokens_saida) * c.saida) / 1e6 };
  }
  return { api: null, usd: 0 };
}

const zeros = (): Record<Api, number> => ({ recall: 0, assembly_gravacao: 0, assembly_ao_vivo: 0, gemini: 0 });

/** Medidas do período, já levadas para 30 dias, que alimentam a projeção. */
export interface Base {
  dias: number;
  usuarios: number;
  usuariosAtivos: number;
  reunioes: number;
  minutos: number;
  reunioesPorUsuarioMes: number;
  minutosPorReuniao: number;
  pctRobo: number;
  pctAoVivo: number;
  /** Minutos cobrados ao vivo por minuto de reunião com coach (≈ 2 trilhas). */
  trilhasAoVivo: number;
  /** Minutos transcritos depois por minuto de reunião sem coach ao vivo. */
  gravacaoPorMinuto: number;
  /** US$ de IA por minuto de reunião (análise e coach). */
  iaPorMinuto: number;
  /** US$ por usuário ativo por mês fora das reuniões (assistente, treinos, dica do dia…). */
  porUsuarioMes: Record<Api, number>;
  /** O período não tinha dados suficientes e a base usa estimativas. */
  estimada: boolean;
}

export interface Resumo {
  dias: number;
  porApi: Record<Api, number>;
  usoPorApi: Record<Api, number>;
  totalUsd: number;
  outrosChamadas: number;
  porEmpresa: (EmpresaUso & { usd: number; porApi: Record<Api, number> })[];
  base: Base;
  /** De onde vem o custo da Recall: a conta na Recall ou o tempo registrado dos robôs. */
  recallFonte: "conta" | "registro";
  /** Caracteres de voz (TTS) no período: ElevenLabs e as vozes de reserva. */
  voz: { elevenlabs: number; outras: number };
  /** E-mails enviados registrados (null sem a migração). */
  emails: number | null;
  /** Planos mensais levados ao período (US$). */
  planosUsd: number;
  /** APIs + planos no período (US$). */
  totalComPlanosUsd: number;
}

const ESTIMATIVAS = {
  reunioesPorUsuarioMes: 20,
  minutosPorReuniao: 40,
  pctRobo: 0.5,
  pctAoVivo: 0.5,
  trilhasAoVivo: 2,
  gravacaoPorMinuto: 1,
  iaPorMinuto: 0.004,
};

/**
 * recallSegundos: horas de robô da própria conta na Recall no período (o que
 * ela cobra); sem elas, a soma do tempo dos robôs registrada no Sales Coach.
 */
export function resumir(uso: Uso, p: Precos, dias: number, recallSegundos: number | null = null): Resumo {
  const porApi = zeros();
  const usoPorApi = zeros();
  const porOrg = new Map<string, Record<Api, number>>();
  let outrosChamadas = 0;
  let iaReuniao = 0;
  let gravacaoReuniao = 0;
  const foraReuniao = zeros();

  const voz = { elevenlabs: 0, outras: 0 };
  for (const l of uso.uso ?? []) {
    if (l.operacao === "tts") voz[l.provedor === "elevenlabs" ? "elevenlabs" : "outras"] += num(l.quantidade);
    const { api, usd } = custoDaLinha(l, p);
    if (!api) { outrosChamadas += num(l.chamadas); continue; }
    porApi[api] += usd;
    usoPorApi[api] += api === "gemini" ? num(l.tokens_entrada) + num(l.tokens_saida) : num(l.quantidade);
    if (l.org_id) {
      const o = porOrg.get(l.org_id) ?? zeros();
      o[api] += usd;
      porOrg.set(l.org_id, o);
    }
    if (api === "gemini" && IA_DA_REUNIAO.has(l.operacao)) iaReuniao += usd;
    else if (api === "assembly_gravacao" && l.operacao === "transcricao" && /^(universal-2|assemblyai-stt|stt-async)/.test(l.modelo ?? "")) gravacaoReuniao += num(l.quantidade);
    else if (api !== "assembly_ao_vivo") foraReuniao[api] += usd;
  }

  const empresas = uso.empresas ?? [];
  const soma = (k: keyof EmpresaUso) => empresas.reduce((s, e) => s + num(e[k]), 0);
  const minutos = soma("minutos");
  const minutosAoVivo = soma("minutos_ao_vivo");
  const reunioes = soma("reunioes");
  const usuariosAtivos = uso.usuarios_ativos_total != null ? num(uso.usuarios_ativos_total) : soma("usuarios_ativos");

  // Recall: cobra a hora de robô (de quando entra na chamada até sair, com a
  // sala de espera). O total vem da conta na Recall quando a tela consegue;
  // a divisão por empresa segue o tempo (ou o número) de robôs de cada uma.
  const minRobosOrg = (e: EmpresaUso) => num(e.minutos_robos ?? e.minutos_robo);
  const minRobos = empresas.reduce((s, e) => s + minRobosOrg(e), 0);
  const nRobos = empresas.reduce((s, e) => s + num(e.robos ?? e.reunioes_robo), 0);
  const recallFonte: "conta" | "registro" = recallSegundos != null ? "conta" : "registro";
  const recallMin = recallSegundos != null ? Math.max(0, recallSegundos) / 60 : minRobos;
  porApi.recall = (recallMin / 60) * p.recall_hora;
  usoPorApi.recall = recallMin;
  for (const e of empresas) {
    const parte = minRobos > 0 ? minRobosOrg(e) / minRobos : nRobos > 0 ? num(e.robos ?? e.reunioes_robo) / nRobos : 0;
    if (!parte) continue;
    const o = porOrg.get(e.org_id) ?? zeros();
    o.recall = porApi.recall * parte;
    porOrg.set(e.org_id, o);
  }

  const mes = 30 / Math.max(dias, 1);
  const temDados = reunioes > 0 && minutos > 0 && usuariosAtivos > 0;
  const liveMin = usoPorApi.assembly_ao_vivo;
  const base: Base = {
    dias,
    usuarios: uso.usuarios_total != null ? num(uso.usuarios_total) : soma("usuarios"),
    usuariosAtivos,
    reunioes,
    minutos,
    reunioesPorUsuarioMes: temDados ? (reunioes / usuariosAtivos) * mes : ESTIMATIVAS.reunioesPorUsuarioMes,
    minutosPorReuniao: temDados ? minutos / reunioes : ESTIMATIVAS.minutosPorReuniao,
    pctRobo: temDados ? soma("reunioes_robo") / reunioes : ESTIMATIVAS.pctRobo,
    pctAoVivo: temDados ? soma("reunioes_ao_vivo") / reunioes : ESTIMATIVAS.pctAoVivo,
    trilhasAoVivo: minutosAoVivo > 0 && liveMin > 0 ? liveMin / minutosAoVivo : ESTIMATIVAS.trilhasAoVivo,
    gravacaoPorMinuto: minutos - minutosAoVivo > 0 && gravacaoReuniao > 0
      ? gravacaoReuniao / (minutos - minutosAoVivo) : ESTIMATIVAS.gravacaoPorMinuto,
    iaPorMinuto: temDados && iaReuniao > 0 ? iaReuniao / minutos : ESTIMATIVAS.iaPorMinuto,
    porUsuarioMes: (Object.keys(foraReuniao) as Api[]).reduce((acc, k) => {
      acc[k] = usuariosAtivos > 0 ? (foraReuniao[k] / usuariosAtivos) * mes : 0;
      return acc;
    }, zeros()),
    estimada: !temDados,
  };

  const totalUsd = Object.values(porApi).reduce((s, v) => s + v, 0);
  const porEmpresa = empresas
    .map((e) => {
      const o = porOrg.get(e.org_id) ?? zeros();
      return { ...e, porApi: o, usd: Object.values(o).reduce((s, v) => s + v, 0) };
    })
    .sort((a, b) => b.usd - a.usd);

  const planosUsd = planosMes(p) * (dias / 30);
  return {
    dias, porApi, usoPorApi, totalUsd, outrosChamadas, porEmpresa, base, recallFonte,
    voz, emails: uso.emails_enviados != null ? num(uso.emails_enviados) : null,
    planosUsd, totalComPlanosUsd: totalUsd + planosUsd,
  };
}

export interface Premissas {
  usuarios: number;
  reunioesPorUsuarioMes: number;
  minutosPorReuniao: number;
  /** 0 a 1 */
  pctRobo: number;
  /** 0 a 1 */
  pctAoVivo: number;
}

export function premissasAtuais(b: Base): Premissas {
  return {
    usuarios: Math.max(b.usuariosAtivos, 1),
    reunioesPorUsuarioMes: Math.round(b.reunioesPorUsuarioMes * 10) / 10,
    minutosPorReuniao: Math.round(b.minutosPorReuniao),
    pctRobo: Math.round(b.pctRobo * 100) / 100,
    pctAoVivo: Math.round(b.pctAoVivo * 100) / 100,
  };
}

export interface Projecao {
  porApi: Record<Api, number>;
  /** Só as APIs cobradas por uso. */
  totalUsd: number;
  porUsuarioUsd: number;
  minutosMes: number;
  /** Planos mensais (não crescem com o uso até trocar de plano). */
  planosUsd: number;
  totalComPlanosUsd: number;
  porUsuarioComPlanosUsd: number;
  /** Custo de cada minuto de reunião (robô, transcrição, coach, IA), US$. */
  porMinutoUsd: number;
  /** Custo por usuário que não depende das reuniões (assistente, treinos, dica do dia), US$ por mês. */
  fixoPorUsuarioUsd: number;
}

/** Custo mensal (US$) com as premissas. */
export function projetar(pr: Premissas, b: Base, p: Precos): Projecao {
  const u = Math.max(0, num(pr.usuarios));
  const robo = Math.min(Math.max(num(pr.pctRobo), 0), 1);
  const aoVivo = Math.min(Math.max(num(pr.pctAoVivo), 0), 1);
  const minutosMes = u * Math.max(0, num(pr.reunioesPorUsuarioMes)) * Math.max(0, num(pr.minutosPorReuniao));
  // Cada API: parte por minuto de reunião + parte fixa por usuário.
  const porMinuto: Record<Api, number> = {
    recall: robo * (p.recall_hora / 60),
    assembly_gravacao: (1 - aoVivo) * b.gravacaoPorMinuto * (p.assembly_gravacao_hora / 60),
    assembly_ao_vivo: aoVivo * b.trilhasAoVivo * (p.assembly_ao_vivo_hora / 60),
    gemini: b.iaPorMinuto,
  };
  const porApi = Object.fromEntries(
    (Object.keys(porMinuto) as Api[]).map((k) => [k, minutosMes * porMinuto[k] + u * num(b.porUsuarioMes[k])]),
  ) as Record<Api, number>;
  const totalUsd = Object.values(porApi).reduce((s, v) => s + v, 0);
  const planosUsd = planosMes(p);
  const totalComPlanosUsd = totalUsd + planosUsd;
  return {
    porApi, totalUsd, porUsuarioUsd: u > 0 ? totalUsd / u : 0, minutosMes,
    planosUsd, totalComPlanosUsd, porUsuarioComPlanosUsd: u > 0 ? totalComPlanosUsd / u : 0,
    porMinutoUsd: Object.values(porMinuto).reduce((s, v) => s + v, 0),
    fixoPorUsuarioUsd: Object.values(b.porUsuarioMes).reduce((s, v) => s + num(v), 0),
  };
}

export interface Margem {
  /** Tudo em R$ por mês. */
  receita: number;
  impostos: number;
  custo: number;
  lucro: number;
  /** Lucro sobre a receita (0 a 1); null sem receita. */
  margem: number | null;
  /** Preço por usuário que só paga o custo e os impostos. */
  precoEmpate: number;
  /** Horas de reunião por usuário por mês em que o lucro chega a zero; null se nem sem reunião fecha a conta. */
  horasEmpate: number | null;
  /** Horas de reunião por usuário por mês nas premissas. */
  horasPorUsuario: number;
}

/** Receita, lucro e ponto de equilíbrio da projeção, com o preço e os impostos de p. */
export function margem(proj: Projecao, pr: Premissas, p: Precos): Margem {
  const u = Math.max(0, num(pr.usuarios));
  const c = num(p.cambio);
  const preco = num(p.preco_usuario_brl);
  const imp = Math.min(Math.max(num(p.impostos_pct), 0), 100) / 100;
  const receita = u * preco;
  const impostos = receita * imp;
  const custo = proj.totalComPlanosUsd * c;
  const lucro = receita - impostos - custo;
  // Por usuário: o que sobra do preço depois dos impostos, dos planos e da parte
  // fixa paga as horas de reunião.
  const sobra = preco * (1 - imp) - (u > 0 ? (proj.planosUsd * c) / u : 0) - proj.fixoPorUsuarioUsd * c;
  const porHora = proj.porMinutoUsd * 60 * c;
  return {
    receita, impostos, custo, lucro,
    margem: receita > 0 ? lucro / receita : null,
    precoEmpate: u > 0 && imp < 1 ? custo / u / (1 - imp) : 0,
    horasEmpate: sobra <= 0 ? null : porHora > 0 ? sobra / porHora : Infinity,
    horasPorUsuario: u > 0 ? proj.minutosMes / u / 60 : 0,
  };
}

// ── Período da tela ─────────────────────────────────────────────────────────
export type PeriodoChave = "7" | "30" | "60" | "90" | "mes" | "mes_passado" | "personalizado";

export const PERIODOS: { key: PeriodoChave; label: string }[] = [
  { key: "7", label: "Últimos 7 dias" },
  { key: "30", label: "Últimos 30 dias" },
  { key: "60", label: "Últimos 60 dias" },
  { key: "90", label: "Últimos 90 dias" },
  { key: "mes", label: "Este mês" },
  { key: "mes_passado", label: "Mês passado" },
  { key: "personalizado", label: "Personalizado" },
];

export const MAX_DIAS_PERIODO = 366;

/** "2026-11-28" no fuso local, para os campos de data. */
export const dataLocal = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/**
 * Início e fim (exclusivo) do período escolhido. No personalizado, "de" e
 * "até" são dias inteiros no fuso local: até 15/11 inclui o dia 15 todo.
 * Devolve null quando as datas não formam um período válido.
 */
export function intervaloDoPeriodo(
  chave: PeriodoChave, de: string, ate: string, agora = new Date(),
): { desde: Date; ate: Date; dias: number } | null {
  let ini: Date;
  let fim: Date;
  if (chave === "mes") {
    ini = new Date(agora.getFullYear(), agora.getMonth(), 1);
    fim = agora;
  } else if (chave === "mes_passado") {
    ini = new Date(agora.getFullYear(), agora.getMonth() - 1, 1);
    fim = new Date(agora.getFullYear(), agora.getMonth(), 1);
  } else if (chave === "personalizado") {
    const [a, b] = [de, ate].map((s) => /^\d{4}-\d{2}-\d{2}$/.test(s) ? s.split("-").map(Number) : null);
    if (!a || !b) return null;
    ini = new Date(a[0], a[1] - 1, a[2]);
    fim = new Date(b[0], b[1] - 1, b[2] + 1);
    if (fim > agora) fim = agora;
  } else {
    fim = agora;
    ini = new Date(agora.getTime() - Number(chave) * 864e5);
  }
  if (isNaN(ini.getTime()) || isNaN(fim.getTime()) || ini >= fim) return null;
  const dias = (fim.getTime() - ini.getTime()) / 864e5;
  if (dias > MAX_DIAS_PERIODO) return null;
  return { desde: ini, ate: fim, dias };
}

// ── AssemblyAI × Soniox ─────────────────────────────────────────────────────
//
// Em 29/11/2026 a transcrição (depois da reunião e coach ao vivo) passou da
// AssemblyAI para a Soniox. O comparativo mostra o que foi gasto, quanto teria
// sido com a Soniox e a projeção de cada um daqui pra frente.

export const DATA_SONIOX = "2026-11-29";

/** Preços de transcrição de cada serviço, na forma que projetar() usa. */
export function precosTranscricao(p: Precos, servico: "assemblyai" | "soniox"): Precos {
  return servico === "soniox"
    // Extensão 1.15+: duas trilhas por gravação (vendedor e cliente), cada uma cobrada.
    ? { ...p, assembly_gravacao_hora: p.soniox_gravacao_hora * 2, assembly_ao_vivo_hora: p.soniox_ao_vivo_hora }
    // AssemblyAI como ficou por último: STT-3.7 com vozes e vocabulário.
    : { ...p, assembly_gravacao_hora: p.assembly_stt37_hora };
}

type Partes = { gravacao: number; aoVivo: number };
export interface ComparativoTranscricao {
  minutos: Partes;
  real: Partes & { total: number };
  soniox: Partes & { total: number };
  economiaUsd: number;
  /** Parte dos minutos do período que já foi transcrita pela Soniox (0 a 1). */
  pctSoniox: number;
}

/** Transcrição que a Soniox substituiu: a da análise e a do coach ao vivo (os treinos seguem na AssemblyAI). */
const substituida = (l: LinhaUso): keyof Partes | null => {
  if (l.provedor !== "assemblyai" && l.provedor !== "soniox") return null;
  if (l.operacao === "live_transcricao") return "aoVivo";
  if (l.operacao === "transcricao" && /^(universal-2|assemblyai-stt|stt-async)/.test(l.modelo ?? "")) return "gravacao";
  return null;
};

export function comparativoSoniox(uso: Uso, p: Precos): ComparativoTranscricao {
  const minutos: Partes = { gravacao: 0, aoVivo: 0 };
  const real: Partes = { gravacao: 0, aoVivo: 0 };
  const soniox: Partes = { gravacao: 0, aoVivo: 0 };
  let minSoniox = 0;
  for (const l of uso.uso ?? []) {
    const k = substituida(l);
    if (!k) continue;
    const min = num(l.quantidade);
    const { usd } = custoDaLinha(l, p);
    minutos[k] += min;
    real[k] += usd;
    if (l.provedor === "soniox") {
      soniox[k] += usd;
      minSoniox += min;
    } else {
      // Os mesmos minutos, a preço da Soniox (uma trilha, como foram gravados).
      soniox[k] += (min / 60) * (k === "aoVivo" ? p.soniox_ao_vivo_hora : p.soniox_gravacao_hora);
    }
  }
  const total = (x: Partes) => ({ ...x, total: x.gravacao + x.aoVivo });
  const r = total(real), s = total(soniox);
  const minTotal = minutos.gravacao + minutos.aoVivo;
  return { minutos, real: r, soniox: s, economiaUsd: r.total - s.total, pctSoniox: minTotal ? minSoniox / minTotal : 0 };
}
