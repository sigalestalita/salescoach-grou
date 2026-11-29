import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useBranding } from "@/contexts/BrandingContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { Activity, Building2, Copy, DollarSign, Megaphone, Plus, RefreshCw, LogOut, Check, Plug, Eye, Pencil, MoreHorizontal, Clock, KeyRound, Mail } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSearchParams } from "react-router-dom";
import { enterSupport } from "@/lib/support";
import { Novidades } from "@/components/plataforma/Novidades";
import { Atividade } from "@/components/plataforma/Atividade";
import { Custos } from "@/components/plataforma/Custos";
import { CRM_NAME, type CrmProvider } from "@/lib/crm";

/**
 * Painel do provedor: criar, listar, suspender e reativar empresas clientes e
 * acompanhar o consumo de cada uma.
 *
 * A lista mostra metadados e consumo. Para ver o conteúdo de uma empresa
 * (reuniões, análises, equipe), "Ver" abre o app no modo suporte: como
 * admin dela, só leitura, por até 8 horas e com registro no audit_log.
 * "Configurar" abre do mesmo jeito, com escrita liberada, para preparar a
 * conta antes de entregar (base de conhecimento, metodologia, tipos).
 *
 * Demonstração: a empresa pode ter um prazo (demo_ends_at). Depois dele a
 * conta fica bloqueada para ela. O acesso do primeiro admin sai com senha
 * gerada aqui, trocada pela pessoa no primeiro login.
 * Do CRM, vê a conexão e a contagem de envios de cada empresa.
 */

interface Plan {
  id: string;
  key: string;
  name: string;
  description: string | null;
  limits: Record<string, number>;
  is_active: boolean;
  is_public: boolean;
}

interface Org {
  id: string;
  name: string;
  slug: string;
  custom_domain: string | null;
  status: string;
  created_at: string;
  demo_ends_at: string | null;
  users: number | null;
  /** Pessoas com login na empresa (null sem a migração de acessos). */
  people?: OrgPerson[] | null;
  invites?: OrgInvite[];
  meetings: number | null;
  subscription: {
    status: string;
    current_period_end: string;
    plans: { key: string; name: string } | null;
  } | null;
  usage: Record<string, { used: number; limit: number | null }> | null;
}

/** Integração com CRM de uma empresa (ver _shared/crm/overview.ts). */
interface CrmOverview {
  org_id: string;
  provider: CrmProvider;
  status: string;
  account_label: string | null;
  connected_at: string;
  connection_error: string | null;
  mapped_fields: number;
  jobs: { enviado: number; erro: number; aguardando_vinculo: number; pendente: number };
  last_sent_at: string | null;
  last_job_error: string | null;
}

interface OrgPerson {
  user_id: string;
  email: string;
  full_name: string | null;
  role: string | null;
  created_at: string;
  last_sign_in_at: string | null;
  must_change_password: boolean;
}

interface OrgInvite {
  email: string;
  role: string;
  created_at: string;
  expires_at: string;
  accepted_at: string | null;
  revoked_at: string | null;
}

const ROLE_NAME: Record<string, string> = { admin: "Admin", gestor: "Gestor", vendedor: "Vendedor" };

/** "há 5 min", "há 3 h", "há 2 dias" ou a data. */
function quando(iso: string | null): string {
  if (!iso) return "nunca";
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  if (min < 24 * 60) return `há ${Math.round(min / 60)} h`;
  if (min < 7 * 24 * 60) { const d = Math.round(min / 1440); return d === 1 ? "ontem" : `há ${d} dias`; }
  return new Date(iso).toLocaleDateString("pt-BR");
}

const inviteState = (i: OrgInvite): "aceito" | "revogado" | "expirado" | "pendente" =>
  i.accepted_at ? "aceito" : i.revoked_at ? "revogado" : new Date(i.expires_at).getTime() < Date.now() ? "expirado" : "pendente";

/**
 * Situação de acesso da empresa, para a dona do produto saber se o cliente
 * entrou de fato: alguém já fez login? trocou a senha provisória? o convite
 * foi aceito ou expirou?
 */
function acessoResumo(org: Org): { txt: string; tone: "ok" | "warn" | "bad" | "muted" } | null {
  if (org.people == null) return null;
  const logados = org.people.filter((p) => p.last_sign_in_at);
  const pend = (org.invites ?? []).filter((i) => inviteState(i) === "pendente");
  const exp = (org.invites ?? []).filter((i) => inviteState(i) === "expirado");
  if (logados.length) {
    const ultimo = logados.map((p) => p.last_sign_in_at!).sort().at(-1)!;
    const provisoria = logados.some((p) => p.must_change_password);
    return { txt: `Entrou ${quando(ultimo)}${provisoria ? " · senha provisória" : ""}`, tone: provisoria ? "warn" : "ok" };
  }
  if (org.people.length) return { txt: "Acesso criado, nunca entrou", tone: "warn" };
  if (pend.length) return { txt: "Convite enviado, não aceito", tone: "warn" };
  if (exp.length) return { txt: "Convite expirou", tone: "bad" };
  return { txt: "Sem acesso criado", tone: "muted" };
}

const TONE_CLASS = { ok: "text-emerald-700", warn: "text-orange-600", bad: "text-destructive", muted: "text-muted-foreground" } as const;

/** Acesso gerado para o admin de uma empresa. A senha só aparece aqui. */
interface CreatedAccess {
  orgName: string;
  email: string;
  password: string;
  created: boolean;
}

const DAY = 864e5;

function demoLabel(endsAt: string | null): { text: string; tone: "muted" | "warn" | "over" } | null {
  if (!endsAt) return null;
  const left = Math.ceil((new Date(endsAt).getTime() - Date.now()) / DAY);
  const date = new Date(endsAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
  if (left <= 0) return { text: `Encerrada em ${date}`, tone: "over" };
  return { text: `Até ${date} · ${left === 1 ? "1 dia" : `${left} dias`}`, tone: left <= 3 ? "warn" : "muted" };
}

interface CreatedInvite {
  orgId: string;
  orgName: string;
  email: string;
  token: string;
  expiresAt: string;
  /** E-mail de boas-vindas: para quem foi, ou o erro. */
  welcomeTo?: string | null;
  welcomeError?: string | null;
}

const STATUS_LABELS: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  trial:     { label: "Piloto",    variant: "secondary" },
  active:    { label: "Ativa",     variant: "default" },
  past_due:  { label: "Em atraso", variant: "outline" },
  suspended: { label: "Suspensa",  variant: "destructive" },
  canceled:  { label: "Cancelada", variant: "destructive" },
};

const USAGE_LABELS: Record<string, string> = {
  transcricao: "min transcritos",
  live_transcricao: "min ao vivo",
  analise: "análises",
  live_coach: "dicas",
  generate_arguments: "argumentos",
  cost_usd: "US$",
};

const slugify = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

const ABAS = ["empresas", "atividade", "custos", "crm", "novidades"] as const;
type Aba = (typeof ABAS)[number];

const Plataforma = () => {
  const { signOut } = useAuth();
  // A aba fica no endereço (?aba=custos): dá para mandar o link direto e voltar nela.
  const [params, setParams] = useSearchParams();
  const aba: Aba = (ABAS as readonly string[]).includes(params.get("aba") ?? "") ? (params.get("aba") as Aba) : "empresas";
  const trocarAba = (v: string) => {
    const p = new URLSearchParams(params);
    if (v === "empresas") p.delete("aba"); else p.set("aba", v);
    setParams(p, { replace: true });
  };
  const { branding } = useBranding();
  const { toast } = useToast();

  const [orgs, setOrgs] = useState<Org[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [crm, setCrm] = useState<Record<string, CrmOverview>>({});

  // Formulário de criação.
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [productName, setProductName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminName, setAdminName] = useState("");
  // Convite por padrão: o e-mail de boas-vindas leva o link (senha provisória não vai por e-mail).
  const [accessMode, setAccessMode] = useState<"senha" | "convite">("convite");
  const [sendWelcome, setSendWelcome] = useState(true);
  const [demoDays, setDemoDays] = useState("14");
  const [planKey, setPlanKey] = useState<string>("");
  const [creating, setCreating] = useState(false);

  // Convite ou acesso recém-gerado.
  const [invite, setInvite] = useState<CreatedInvite | null>(null);
  const [access, setAccess] = useState<CreatedAccess | null>(null);
  const [copied, setCopied] = useState(false);

  // Diálogos por empresa.
  const [demoOrg, setDemoOrg] = useState<Org | null>(null);
  const [demoInput, setDemoInput] = useState("14");
  const [accessOrg, setAccessOrg] = useState<Org | null>(null);
  const [accessEmail, setAccessEmail] = useState("");
  const [accessName, setAccessName] = useState("");
  const [suspendOrg, setSuspendOrg] = useState<Org | null>(null);
  const [peopleOrg, setPeopleOrg] = useState<Org | null>(null);
  const [welcomeOrg, setWelcomeOrg] = useState<Org | null>(null);
  const [welcomeEmail, setWelcomeEmail] = useState("");
  const [welcomeName, setWelcomeName] = useState("");

  const call = useCallback(async (body: Record<string, unknown>) => {
    const { data, error } = await supabase.functions.invoke("platform-orgs", { body });
    if (error) {
      // Sessão encerrada no servidor (ex.: login em outro domínio): volta ao login.
      const status = (error as { context?: Response }).context?.status;
      if (status === 401) {
        await supabase.auth.signOut({ scope: "local" });
        throw new Error("Sua sessão expirou. Entre novamente.");
      }
      // O motivo vem no corpo da resposta; error.message é só "non-2xx status code".
      const detail = await (error as { context?: Response }).context?.json?.().catch(() => null);
      throw new Error(detail?.error ?? error.message);
    }
    if (data?.error) throw new Error(data.error);
    return data;
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [orgsRes, plansRes, crmRes] = await Promise.all([
        call({ action: "list_orgs" }),
        call({ action: "list_plans" }),
        // Sem a migração do CRM aplicada, o resto do painel continua funcionando.
        call({ action: "crm_overview" }).catch(() => ({ crm: [] })),
      ]);
      setOrgs(orgsRes.organizations ?? []);
      setCrm(Object.fromEntries((crmRes.crm ?? []).map((c: CrmOverview) => [c.org_id, c])));
      setPlans((plansRes.plans ?? []).filter((p: Plan) => p.is_active));
    } catch (err: any) {
      toast({ title: "Erro ao carregar", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [call, toast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!slugTouched) setSlug(slugify(name));
  }, [name, slugTouched]);

  const inviteUrl = useMemo(
    () => (invite ? `${window.location.origin}/convite/${invite.token}` : ""),
    [invite],
  );

  const handleCreate = async () => {
    if (!name.trim() || !slug.trim()) {
      toast({ title: "Nome e subdomínio são obrigatórios", variant: "destructive" });
      return;
    }
    setCreating(true);
    try {
      const data = await call({
        action: "create_org",
        name: name.trim(),
        slug: slug.trim(),
        product_name: productName.trim() || null,
        plan_key: planKey || null,
        admin_email: adminEmail.trim() || null,
        admin_name: adminName.trim() || null,
        access_mode: accessMode,
        demo_days: Number(demoDays) > 0 ? Number(demoDays) : null,
        send_welcome: accessMode === "convite" && sendWelcome,
      });

      setCreateOpen(false);

      if (data.access) {
        setInvite(null);
        setAccess({ orgName: name.trim(), ...data.access });
        setCopied(false);
      } else if (data.access_error) {
        toast({
          title: "Empresa criada, mas o acesso do admin não foi gerado",
          description: `${data.access_error} Gere de novo em "Acesso do admin".`,
          variant: "destructive",
        });
      } else if (data.invite?.token && adminEmail.trim()) {
        setInvite({
          orgId: data.org_id,
          orgName: name.trim(),
          email: adminEmail.trim(),
          token: data.invite.token,
          expiresAt: data.invite.expires_at,
          welcomeTo: data.welcome?.to ?? null,
          welcomeError: data.welcome_error ?? null,
        });
        setCopied(false);
      } else {
        toast({ title: "Empresa criada", description: "Sem convite: informe um email para gerar o link de acesso." });
      }

      setName(""); setSlug(""); setSlugTouched(false);
      setProductName(""); setAdminEmail(""); setAdminName(""); setPlanKey(""); setDemoDays("14"); setAccessMode("convite"); setSendWelcome(true);
      await load();
    } catch (err: any) {
      toast({ title: "Erro ao criar empresa", description: err.message, variant: "destructive" });
    } finally {
      setCreating(false);
    }
  };

  /** E-mail de boas-vindas de uma empresa já criada (ou nova tentativa depois de criar). */
  const sendWelcomeTo = async (orgId: string, email: string, adminName: string | null, fromCard = false) => {
    setBusy(orgId);
    try {
      const data = await call({ action: "send_welcome", org_id: orgId, email, admin_name: adminName });
      toast({ title: "E-mail de boas-vindas enviado", description: `Para ${data.welcome?.to ?? email}, com cópia para o comercial.` });
      if (fromCard) setInvite((i) => (i ? { ...i, welcomeTo: data.welcome?.to ?? email, welcomeError: null } : i));
      setWelcomeOrg(null);
      await load();
    } catch (err) {
      toast({ title: "O e-mail não saiu", description: (err as Error).message, variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  const setStatus = async (org: Org, status: string) => {
    setBusy(org.id);
    try {
      await call({ action: "set_status", org_id: org.id, status });
      toast({ title: status === "suspended" ? `${org.name} suspensa` : `${org.name} reativada` });
      await load();
    } catch (err: any) {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  const setPlan = async (org: Org, key: string) => {
    setBusy(org.id);
    try {
      await call({ action: "set_plan", org_id: org.id, plan_key: key });
      toast({ title: `Plano de ${org.name} atualizado` });
      await load();
    } catch (err: any) {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  const viewOrg = async (org: Org, edit = false) => {
    setBusy(org.id);
    try {
      await enterSupport(org.id, edit);
      // Recarrega o app inteiro: sessão, marca e consultas passam a ser da empresa.
      window.location.assign("/agendas");
    } catch (err) {
      toast({ title: "Não foi possível abrir a conta", description: (err as Error).message, variant: "destructive" });
      setBusy(null);
    }
  };

  const saveDemo = async (org: Org, opts: { days?: number | null; end_now?: boolean }) => {
    setBusy(org.id);
    try {
      const { demo_ends_at } = await call({ action: "set_demo", org_id: org.id, ...opts });
      toast({
        title: opts.end_now
          ? `Demonstração de ${org.name} encerrada`
          : demo_ends_at
            ? `Demonstração de ${org.name} até ${new Date(demo_ends_at).toLocaleDateString("pt-BR")}`
            : `${org.name} sem prazo de demonstração`,
      });
      setDemoOrg(null);
      await load();
    } catch (err) {
      toast({ title: "Não foi possível alterar a demonstração", description: (err as Error).message, variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  const generateAccess = async () => {
    if (!accessOrg || !accessEmail.trim()) return;
    setBusy(accessOrg.id);
    try {
      const data = await call({
        action: "admin_access", org_id: accessOrg.id, email: accessEmail.trim(), full_name: accessName.trim() || null,
      });
      setInvite(null);
      setAccess({ orgName: accessOrg.name, ...data.access });
      setCopied(false);
      setAccessOrg(null);
      await load();
    } catch (err) {
      toast({ title: "Não foi possível gerar o acesso", description: (err as Error).message, variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  const loginUrl = `${window.location.origin}/auth`;
  const accessText = access
    ? `Acesso ao Sales Coach (${access.orgName})\nEndereço: ${loginUrl}\nE-mail: ${access.email}\nSenha provisória: ${access.password}\nNo primeiro acesso você cria a sua própria senha.`
    : "";

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast({ title: "Não foi possível copiar", description: "Selecione o texto manualmente.", variant: "destructive" });
    }
  };

  const retryCrm = async (org: Org) => {
    setBusy(`crm:${org.id}`);
    try {
      const { requeued } = await call({ action: "crm_retry_errors", org_id: org.id });
      toast({ title: `${requeued} envio(s) de ${org.name} de volta na fila`, description: "Saem em até 10 minutos." });
      await load();
    } catch (err) {
      toast({ title: "Não foi possível tentar de novo", description: (err as Error).message, variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  const crmBadge = (org: Org) => {
    const c = crm[org.id];
    if (!c) return <span className="text-xs text-muted-foreground">—</span>;
    const ok = c.status === "ativo";
    return (
      <Badge variant={ok ? (c.jobs.erro ? "outline" : "secondary") : "destructive"} className="whitespace-nowrap">
        {CRM_NAME[c.provider] ?? c.provider}{ok ? (c.jobs.erro ? ` · ${c.jobs.erro} erro(s)` : "") : " · reconectar"}
      </Badge>
    );
  };

  const crmOrgs = orgs.filter((o) => crm[o.id]);

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast({ title: "Não foi possível copiar", description: "Selecione o link manualmente.", variant: "destructive" });
    }
  };

  const usageSummary = (org: Org) => {
    const entries = Object.entries(org.usage ?? {})
      .filter(([metric]) => metric !== "tokens")
      .filter(([, v]) => Number(v?.used ?? 0) > 0 || v?.limit !== null && v?.limit !== undefined)
      .slice(0, 4);
    if (entries.length === 0) return <span className="text-muted-foreground">sem consumo</span>;
    return (
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs tabular-nums">
        {entries.map(([metric, v]) => {
          const used = metric === "cost_usd" ? Number(v.used).toFixed(2) : Math.round(Number(v.used));
          const over = v.limit !== null && v.limit !== undefined && Number(v.used) >= Number(v.limit);
          return (
            <span key={metric} className={over ? "text-destructive font-medium" : ""}>
              {used}{v.limit !== null && v.limit !== undefined ? `/${v.limit}` : ""} {USAGE_LABELS[metric] ?? metric}
            </span>
          );
        })}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <Building2 className="h-5 w-5 text-primary" />
            <div>
              <h1 className="text-lg font-bold leading-tight">Painel da plataforma</h1>
              <p className="text-xs text-muted-foreground">{branding.product_name} · empresas clientes, planos e consumo</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={load} disabled={loading}>
              <RefreshCw className={`mr-1 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              Atualizar
            </Button>
            <Button variant="ghost" size="sm" onClick={signOut}>
              <LogOut className="mr-1 h-4 w-4" />
              Sair
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1400px] space-y-6 px-6 py-8">
        <Tabs value={aba} onValueChange={trocarAba} className="space-y-6">
          <div className="-mx-6 overflow-x-auto px-6">
            <TabsList className="h-auto w-max">
              <TabsTrigger value="empresas" className="gap-1.5"><Building2 className="h-4 w-4" /> Empresas{orgs.length ? <span className="text-xs text-muted-foreground">({orgs.length})</span> : null}</TabsTrigger>
              <TabsTrigger value="atividade" className="gap-1.5"><Activity className="h-4 w-4" /> Atividade</TabsTrigger>
              <TabsTrigger value="custos" className="gap-1.5"><DollarSign className="h-4 w-4" /> Custos de API</TabsTrigger>
              <TabsTrigger value="crm" className="gap-1.5"><Plug className="h-4 w-4" /> Integrações com CRM</TabsTrigger>
              <TabsTrigger value="novidades" className="gap-1.5"><Megaphone className="h-4 w-4" /> Novidades e e-mail</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="empresas" className="mt-0 space-y-6">
            {access && (
              <Card className="border-primary/40">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <KeyRound className="h-5 w-5" />
                    {access.created ? "Acesso criado" : "Senha nova gerada"} para {access.orgName}
                  </CardTitle>
                  <CardDescription>
                    Envie estes dados para <strong>{access.email}</strong>. A senha é provisória: no primeiro acesso a pessoa
                    cria a própria. Ela só aparece agora; se perder, gere outra em "Acesso do admin".
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <dl className="grid gap-x-4 gap-y-1 rounded-md border border-border bg-muted/40 p-3 text-sm sm:grid-cols-[auto_1fr]">
                    <dt className="text-muted-foreground">Endereço</dt><dd className="break-all font-mono text-xs leading-5">{loginUrl}</dd>
                    <dt className="text-muted-foreground">E-mail</dt><dd className="break-all font-mono text-xs leading-5">{access.email}</dd>
                    <dt className="text-muted-foreground">Senha provisória</dt><dd className="font-mono text-sm font-semibold">{access.password}</dd>
                  </dl>
                  <div className="flex gap-2">
                    <Button onClick={() => copyText(accessText)} size="sm">
                      {copied ? <Check className="mr-1 h-4 w-4" /> : <Copy className="mr-1 h-4 w-4" />}
                      {copied ? "Copiado" : "Copiar mensagem"}
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setAccess(null)}>Fechar</Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {invite && (
              <Card className="border-primary/40">
                <CardHeader>
                  <CardTitle className="text-lg">Convite gerado para {invite.orgName}</CardTitle>
                  <CardDescription>
                    Envie este link para <strong>{invite.email}</strong>. Ao aceitar, a pessoa entra como administradora da empresa
                    e configura marca e metodologia em Configurações. Válido até {new Date(invite.expiresAt).toLocaleDateString("pt-BR")}.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="rounded-md border border-border bg-muted/40 p-3">
                    <p className="break-all font-mono text-xs">{inviteUrl}</p>
                  </div>
                  {invite.welcomeTo ? (
                    <p className="flex items-center gap-2 text-sm text-success"><Mail className="h-4 w-4" /> E-mail de boas-vindas enviado para {invite.welcomeTo}, com cópia para o comercial.</p>
                  ) : invite.welcomeError ? (
                    <div className="flex flex-wrap items-center gap-2 text-sm text-destructive">
                      <span>O e-mail de boas-vindas não saiu: {invite.welcomeError}</span>
                      <Button size="sm" variant="outline" disabled={busy === invite.orgId} onClick={() => sendWelcomeTo(invite.orgId, invite.email, null, true)}>
                        Tentar de novo
                      </Button>
                    </div>
                  ) : null}
                  <div className="flex gap-2">
                    <Button onClick={copyInvite} size="sm">
                      {copied ? <Check className="mr-1 h-4 w-4" /> : <Copy className="mr-1 h-4 w-4" />}
                      {copied ? "Copiado" : "Copiar link"}
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setInvite(null)}>Fechar</Button>
                  </div>
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader className="flex flex-row items-start justify-between gap-4">
                <div>
                  <CardTitle className="text-lg">Empresas</CardTitle>
                  <CardDescription>
                    Cada empresa nasce com metodologia BANT, cor padrão e tipos de reunião genéricos. Nada de outro cliente é herdado.
                  </CardDescription>
                </div>
                <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                  <DialogTrigger asChild>
                    <Button size="sm">
                      <Plus className="mr-1 h-4 w-4" />
                      Nova empresa
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Nova empresa cliente</DialogTitle>
                      <DialogDescription>Cria a organização e, se informar um e-mail, o acesso do primeiro administrador.</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-2">
                      <div className="space-y-2">
                        <Label htmlFor="org-name">Nome da empresa</Label>
                        <Input id="org-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Empresa Exemplo" />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="org-slug">Subdomínio</Label>
                        <Input
                          id="org-slug"
                          value={slug}
                          onChange={(e) => { setSlugTouched(true); setSlug(slugify(e.target.value)); }}
                          placeholder="empresa-exemplo"
                          className="font-mono"
                        />
                        <p className="text-xs text-muted-foreground">Identifica a marca antes do login em <code>{slug || "subdominio"}.seudominio.com</code>.</p>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="org-product">Nome do produto para essa empresa</Label>
                        <Input id="org-product" value={productName} onChange={(e) => setProductName(e.target.value)} placeholder={branding.product_name} />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="org-plan">Plano</Label>
                        <Select value={planKey} onValueChange={setPlanKey}>
                          <SelectTrigger id="org-plan"><SelectValue placeholder="Sem plano (sem limites)" /></SelectTrigger>
                          <SelectContent>
                            {plans.map((p) => (
                              <SelectItem key={p.key} value={p.key}>
                                {p.name}{Object.keys(p.limits ?? {}).length === 0 ? " · sem limites" : ""}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="org-demo">Demonstração (dias)</Label>
                        <Input id="org-demo" type="number" min={0} max={365} value={demoDays} onChange={(e) => setDemoDays(e.target.value)} className="w-28" />
                        <p className="text-xs text-muted-foreground">
                          {Number(demoDays) > 0
                            ? `A conta funciona até ${new Date(Date.now() + Number(demoDays) * DAY).toLocaleDateString("pt-BR")} e mostra quantos dias faltam. Depois, fica bloqueada até você liberar.`
                            : "Deixe 0 para uma empresa cliente, sem prazo."}
                        </p>
                      </div>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                          <Label htmlFor="org-admin-name">Nome do administrador</Label>
                          <Input id="org-admin-name" value={adminName} onChange={(e) => setAdminName(e.target.value)} placeholder="Maria Souza" />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="org-admin">E-mail do administrador</Label>
                          <Input id="org-admin" type="email" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} placeholder="admin@empresa.com" />
                        </div>
                      </div>
                      {adminEmail.trim() && (
                        <RadioGroup value={accessMode} onValueChange={(v) => setAccessMode(v as "senha" | "convite")} className="gap-2">
                          <label className="flex items-start gap-2 text-sm">
                            <RadioGroupItem value="senha" id="acc-senha" className="mt-0.5" />
                            <span><strong>Gerar senha agora.</strong> Você recebe e-mail e senha provisória para enviar. A pessoa troca a senha no primeiro acesso.</span>
                          </label>
                          <label className="flex items-start gap-2 text-sm">
                            <RadioGroupItem value="convite" id="acc-convite" className="mt-0.5" />
                            <span><strong>Enviar link de convite.</strong> A pessoa cria a conta e a senha pelo link.</span>
                          </label>
                        </RadioGroup>
                      )}
                      {adminEmail.trim() && accessMode === "convite" && (
                        <label className="flex items-start gap-2 rounded-md bg-muted/50 p-3 text-sm">
                          <Checkbox checked={sendWelcome} onCheckedChange={(c) => setSendWelcome(c === true)} className="mt-0.5" />
                          <span>
                            <strong>Enviar e-mail de boas-vindas</strong> para {adminEmail.trim()}, com o convite, o prazo da demonstração e os
                            primeiros passos. O comercial recebe cópia.
                          </span>
                        </label>
                      )}
                    </div>
                    <DialogFooter>
                      <Button onClick={handleCreate} disabled={creating}>
                        {creating ? "Criando..." : "Criar empresa"}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </CardHeader>
              <CardContent>
                {loading && orgs.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">Carregando...</p>
                ) : orgs.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">Nenhuma empresa ainda.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Empresa</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Demonstração</TableHead>
                          <TableHead>Plano</TableHead>
                          <TableHead>CRM</TableHead>
                          <TableHead>Acesso</TableHead>
                          <TableHead className="text-right">Reuniões</TableHead>
                          <TableHead>Consumo no ciclo</TableHead>
                          <TableHead className="text-right">Ações</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {orgs.map((org) => {
                          const st = STATUS_LABELS[org.status] ?? { label: org.status, variant: "outline" as const };
                          const isBusy = busy === org.id;
                          const suspended = org.status === "suspended" || org.status === "canceled";
                          const demo = demoLabel(org.demo_ends_at);
                          return (
                            <TableRow key={org.id}>
                              <TableCell>
                                <div className="whitespace-nowrap font-medium">{org.name}</div>
                                <div className="font-mono text-xs text-muted-foreground">{org.custom_domain ?? org.slug}</div>
                              </TableCell>
                              <TableCell><Badge variant={st.variant}>{st.label}</Badge></TableCell>
                              <TableCell>
                                {demo ? (
                                  <button type="button" onClick={() => { setDemoOrg(org); setDemoInput("7"); }}
                                    className={`whitespace-nowrap text-xs underline-offset-2 hover:underline ${
                                      demo.tone === "over" ? "font-medium text-destructive" : demo.tone === "warn" ? "font-medium text-orange-600" : "text-muted-foreground"
                                    }`}>
                                    {demo.text}
                                  </button>
                                ) : (
                                  <span className="text-xs text-muted-foreground">—</span>
                                )}
                              </TableCell>
                              <TableCell>
                                <Select
                                  value={org.subscription?.plans?.key ?? ""}
                                  onValueChange={(key) => setPlan(org, key)}
                                  disabled={isBusy}
                                >
                                  <SelectTrigger className="h-8 w-[130px] text-xs">
                                    <SelectValue placeholder="Sem plano" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {plans.map((p) => (
                                      <SelectItem key={p.key} value={p.key}>{p.name}</SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </TableCell>
                              <TableCell>{crmBadge(org)}</TableCell>
                              <TableCell>
                                {(() => {
                                  const a = acessoResumo(org);
                                  return (
                                    <button type="button" onClick={() => setPeopleOrg(org)} className="max-w-[170px] text-left text-xs underline-offset-2 hover:underline" title="Ver quem entrou">
                                      <span className="block tabular-nums">{org.users ?? 0} usuário{org.users === 1 ? "" : "s"}</span>
                                      {a && <span className={`block font-medium ${TONE_CLASS[a.tone]}`}>{a.txt}</span>}
                                    </button>
                                  );
                                })()}
                              </TableCell>
                              <TableCell className="text-right tabular-nums">{org.meetings ?? 0}</TableCell>
                              <TableCell>{usageSummary(org)}</TableCell>
                              <TableCell className="space-x-1 whitespace-nowrap text-right">
                                <Button variant="outline" size="sm" disabled={isBusy} onClick={() => viewOrg(org)} title="Ver a conta como ela está, sem editar">
                                  <Eye className="mr-1 h-3.5 w-3.5" />
                                  Ver
                                </Button>
                                <Button variant="outline" size="sm" disabled={isBusy} onClick={() => viewOrg(org, true)}
                                  title="Entrar na conta com edição liberada, para configurar">
                                  <Pencil className="mr-1 h-3.5 w-3.5" />
                                  Configurar
                                </Button>
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="icon" className="h-8 w-8" disabled={isBusy} aria-label={`Mais ações de ${org.name}`}>
                                      <MoreHorizontal className="h-4 w-4" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end">
                                    <DropdownMenuItem onClick={() => { setDemoOrg(org); setDemoInput(org.demo_ends_at ? "7" : "14"); }}>
                                      <Clock className="mr-2 h-4 w-4" /> Prazo da demonstração
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onClick={() => { setAccessOrg(org); setAccessEmail(""); setAccessName(""); }}>
                                      <KeyRound className="mr-2 h-4 w-4" /> Acesso do admin
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onClick={() => {
                                      const pendente = (org.invites ?? []).find((i) => i.role === "admin" && inviteState(i) !== "aceito" && inviteState(i) !== "revogado");
                                      setWelcomeOrg(org); setWelcomeEmail(pendente?.email ?? ""); setWelcomeName("");
                                    }}>
                                      <Mail className="mr-2 h-4 w-4" /> Enviar boas-vindas
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    {suspended ? (
                                      <DropdownMenuItem onClick={() => setStatus(org, "active")}>Reativar</DropdownMenuItem>
                                    ) : (
                                      <DropdownMenuItem className="text-destructive" onClick={() => setSuspendOrg(org)}>Suspender</DropdownMenuItem>
                                    )}
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="atividade" className="mt-0">
            <Atividade orgs={orgs} />
          </TabsContent>

          <TabsContent value="custos" className="mt-0">
            <Custos />
          </TabsContent>

          <TabsContent value="crm" className="mt-0">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Plug className="h-5 w-5" />
                  Integrações com CRM
                </CardTitle>
                <CardDescription>
                  Quem conectou qual CRM e como estão os envios dos últimos 30 dias. Cada empresa conecta e mapeia o próprio CRM
                  em Configurações; daqui dá para acompanhar e mandar de novo o que falhou.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {crmOrgs.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">Nenhuma empresa conectou um CRM ainda.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Empresa</TableHead>
                          <TableHead>CRM</TableHead>
                          <TableHead className="text-right">Campos</TableHead>
                          <TableHead>Envios (30 dias)</TableHead>
                          <TableHead>Último envio</TableHead>
                          <TableHead>Último erro</TableHead>
                          <TableHead className="text-right">Ações</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {crmOrgs.map((org) => {
                          const c = crm[org.id];
                          const erro = c.connection_error ?? c.last_job_error;
                          return (
                            <TableRow key={org.id}>
                              <TableCell className="font-medium">{org.name}</TableCell>
                              <TableCell>
                                <div className="flex flex-col gap-1">
                                  {crmBadge(org)}
                                  <span className="text-xs text-muted-foreground">
                                    {c.account_label ?? CRM_NAME[c.provider]} · desde {new Date(c.connected_at).toLocaleDateString("pt-BR")}
                                  </span>
                                </div>
                              </TableCell>
                              <TableCell className="text-right tabular-nums">
                                {c.mapped_fields || <span className="text-destructive">0</span>}
                              </TableCell>
                              <TableCell>
                                <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs tabular-nums">
                                  <span>{c.jobs.enviado} enviados</span>
                                  {c.jobs.erro > 0 && <span className="font-medium text-destructive">{c.jobs.erro} com erro</span>}
                                  {c.jobs.aguardando_vinculo > 0 && <span>{c.jobs.aguardando_vinculo} esperando negócio</span>}
                                  {c.jobs.pendente > 0 && <span className="text-muted-foreground">{c.jobs.pendente} na fila</span>}
                                </div>
                              </TableCell>
                              <TableCell className="text-xs tabular-nums">
                                {c.last_sent_at ? new Date(c.last_sent_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—"}
                              </TableCell>
                              <TableCell className="max-w-[280px] text-xs text-muted-foreground">
                                <span className="line-clamp-2" title={erro ?? undefined}>{erro ?? "—"}</span>
                              </TableCell>
                              <TableCell className="text-right">
                                {c.jobs.erro > 0 && c.status === "ativo" && (
                                  <Button variant="outline" size="sm" disabled={busy === `crm:${org.id}`} onClick={() => retryCrm(org)}>
                                    Tentar de novo
                                  </Button>
                                )}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="novidades" className="mt-0">
            <Novidades />
          </TabsContent>
        </Tabs>

        <Dialog open={!!demoOrg} onOpenChange={(o) => !o && setDemoOrg(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Demonstração de {demoOrg?.name}</DialogTitle>
              <DialogDescription>
                {demoOrg?.demo_ends_at
                  ? `Hoje o prazo vai até ${new Date(demoOrg.demo_ends_at).toLocaleDateString("pt-BR")}.`
                  : "Hoje esta empresa não tem prazo."}{" "}
                Durante a demonstração, a conta mostra quantos dias faltam. Depois do prazo, fica bloqueada para a empresa,
                com os dados guardados.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              <Label htmlFor="demo-days">Liberar por mais quantos dias, a partir de hoje?</Label>
              <div className="flex items-center gap-2">
                <Input id="demo-days" type="number" min={1} max={365} value={demoInput} onChange={(e) => setDemoInput(e.target.value)} className="w-28" />
                <Button disabled={!demoOrg || !(Number(demoInput) > 0) || busy === demoOrg?.id}
                  onClick={() => demoOrg && saveDemo(demoOrg, { days: Number(demoInput) })}>
                  Definir prazo
                </Button>
              </div>
              {Number(demoInput) > 0 && (
                <p className="text-xs text-muted-foreground">
                  Termina em {new Date(Date.now() + Number(demoInput) * DAY).toLocaleDateString("pt-BR")}.
                </p>
              )}
            </div>
            <DialogFooter className="gap-2 sm:justify-between">
              <Button variant="ghost" className="text-destructive" disabled={!demoOrg?.demo_ends_at || busy === demoOrg?.id}
                onClick={() => demoOrg && saveDemo(demoOrg, { end_now: true })}>
                Encerrar agora
              </Button>
              <Button variant="outline" disabled={!demoOrg?.demo_ends_at || busy === demoOrg?.id}
                onClick={() => demoOrg && saveDemo(demoOrg, { days: null })}>
                Tirar prazo (virou cliente)
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={!!accessOrg} onOpenChange={(o) => !o && setAccessOrg(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Acesso do admin de {accessOrg?.name}</DialogTitle>
              <DialogDescription>
                Cria a conta de administrador com uma senha provisória. Se o e-mail já for admin desta empresa, gera uma
                senha nova. A pessoa troca a senha no primeiro acesso.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="acc-name">Nome</Label>
                <Input id="acc-name" value={accessName} onChange={(e) => setAccessName(e.target.value)} placeholder="Maria Souza" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="acc-email">E-mail</Label>
                <Input id="acc-email" type="email" value={accessEmail} onChange={(e) => setAccessEmail(e.target.value)} placeholder="admin@empresa.com" />
              </div>
            </div>
            <DialogFooter>
              <Button disabled={!accessEmail.trim() || busy === accessOrg?.id} onClick={generateAccess}>
                {busy === accessOrg?.id ? "Gerando..." : "Gerar acesso"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={!!welcomeOrg} onOpenChange={(o) => !o && setWelcomeOrg(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Boas-vindas para {welcomeOrg?.name}</DialogTitle>
              <DialogDescription>
                Manda o e-mail de boas-vindas com o link de convite (a pessoa cria a própria senha), o prazo da demonstração e os
                primeiros passos. Usa o convite pendente desse e-mail ou gera um novo. O comercial recebe cópia.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="wel-name">Nome (opcional)</Label>
                <Input id="wel-name" value={welcomeName} onChange={(e) => setWelcomeName(e.target.value)} placeholder="Maria Souza" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="wel-email">E-mail do administrador</Label>
                <Input id="wel-email" type="email" value={welcomeEmail} onChange={(e) => setWelcomeEmail(e.target.value)} placeholder="admin@empresa.com" />
              </div>
            </div>
            <DialogFooter>
              <Button
                disabled={!welcomeEmail.trim() || busy === welcomeOrg?.id}
                onClick={() => welcomeOrg && sendWelcomeTo(welcomeOrg.id, welcomeEmail.trim(), welcomeName.trim() || null)}
              >
                {busy === welcomeOrg?.id ? "Enviando..." : "Enviar e-mail"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={!!peopleOrg} onOpenChange={(o) => !o && setPeopleOrg(null)}>
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
            <DialogHeader>
              <DialogTitle>Acessos de {peopleOrg?.name}</DialogTitle>
              <DialogDescription>
                Quem tem login na empresa, quando entrou pela última vez e como estão os convites. O operador da plataforma,
                no modo suporte, não aparece aqui.
              </DialogDescription>
            </DialogHeader>
            {peopleOrg?.people == null ? (
              <p className="text-sm text-muted-foreground">Os acessos aparecem depois da próxima atualização do sistema.</p>
            ) : (
              <div className="space-y-5">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Pessoa</TableHead>
                        <TableHead>Papel</TableHead>
                        <TableHead>Conta criada</TableHead>
                        <TableHead>Último acesso</TableHead>
                        <TableHead>Senha</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {peopleOrg.people.length === 0 && (
                        <TableRow><TableCell colSpan={5} className="text-sm text-muted-foreground">Ninguém com login ainda.</TableCell></TableRow>
                      )}
                      {[...peopleOrg.people].sort((a, b) => (b.last_sign_in_at ?? "").localeCompare(a.last_sign_in_at ?? "")).map((p) => (
                        <TableRow key={p.user_id}>
                          <TableCell>
                            <div className="font-medium">{p.full_name || p.email}</div>
                            <div className="text-xs text-muted-foreground">{p.email}</div>
                          </TableCell>
                          <TableCell className="text-sm">{ROLE_NAME[p.role ?? ""] ?? p.role ?? "—"}</TableCell>
                          <TableCell className="text-xs tabular-nums">{new Date(p.created_at).toLocaleDateString("pt-BR")}</TableCell>
                          <TableCell className={`text-xs ${p.last_sign_in_at ? "" : "font-medium text-orange-600"}`} title={p.last_sign_in_at ? new Date(p.last_sign_in_at).toLocaleString("pt-BR") : undefined}>
                            {p.last_sign_in_at ? quando(p.last_sign_in_at) : "Nunca entrou"}
                          </TableCell>
                          <TableCell className="text-xs">
                            {p.must_change_password ? <span className="text-orange-600">Provisória, ainda não trocou</span> : "Própria"}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                {(peopleOrg.invites ?? []).length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold">Convites</h3>
                    <ul className="space-y-1.5 text-sm">
                      {(peopleOrg.invites ?? []).map((i) => {
                        const st = inviteState(i);
                        return (
                          <li key={`${i.email}-${i.created_at}`} className="flex flex-wrap items-baseline justify-between gap-2 rounded-md border border-border px-3 py-2">
                            <span>{i.email} <span className="text-xs text-muted-foreground">· {ROLE_NAME[i.role] ?? i.role}</span></span>
                            <span className={`text-xs ${st === "aceito" ? "text-emerald-700" : st === "pendente" ? "text-orange-600" : "text-muted-foreground"}`}>
                              {st === "aceito" ? `Aceito ${quando(i.accepted_at)}`
                                : st === "pendente" ? `Enviado ${quando(i.created_at)}, não aceito (vale até ${new Date(i.expires_at).toLocaleDateString("pt-BR")})`
                                : st === "expirado" ? `Expirou em ${new Date(i.expires_at).toLocaleDateString("pt-BR")}` : "Revogado"}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </div>
            )}
            {peopleOrg && (
              <DialogFooter>
                <Button variant="outline" onClick={() => { const o = peopleOrg; setPeopleOrg(null); setAccessOrg(o); setAccessEmail(""); setAccessName(""); }}>
                  Gerar acesso do admin
                </Button>
              </DialogFooter>
            )}
          </DialogContent>
        </Dialog>

        <Dialog open={!!suspendOrg} onOpenChange={(o) => !o && setSuspendOrg(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Suspender {suspendOrg?.name}?</DialogTitle>
              <DialogDescription>Os usuários dela perdem a escrita, mas continuam lendo os próprios dados.</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setSuspendOrg(null)}>Cancelar</Button>
              <Button variant="destructive" onClick={() => { if (suspendOrg) setStatus(suspendOrg, "suspended"); setSuspendOrg(null); }}>
                Suspender
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <p className="text-xs text-muted-foreground">
          Este painel mostra metadados e consumo. Conteúdo de reunião, transcrição e base de conhecimento só é visível
          para membros de cada empresa.
        </p>
      </main>
    </div>
  );
};

export default Plataforma;
