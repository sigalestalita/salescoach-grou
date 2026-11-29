import { useCallback, useEffect, useMemo, useState } from "react";
import { Calculator, ChevronDown, DollarSign, RefreshCw, RotateCcw, Save } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useToast } from "@/hooks/use-toast";
import {
  APIS, CAMPOS_PRECO, comparativoSoniox, DATA_SONIOX, margem, PLANOS, precosTranscricao, comPadroes, dataLocal, intervaloDoPeriodo, MAX_DIAS_PERIODO, PERIODOS, premissasAtuais, projetar, resumir,
  type AoVivoDiag, type Api, type PeriodoChave, type Precos, type Premissas, type Uso,
} from "@/lib/custos";

/**
 * Custos de sustentação das APIs (AssemblyAI, Gemini e Recall.ai): quanto o
 * uso atual custa, quanto isso dá por usuário ativo e uma projeção mensal com
 * premissas editáveis. Dados da função platform-orgs (ações custos e
 * salvar_precos); cálculo em src/lib/custos.ts.
 */

async function call<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("platform-orgs", { body });
  if (error) {
    const detail = await (error as { context?: Response }).context?.json?.().catch(() => null);
    throw new Error(detail?.error ?? error.message);
  }
  if (data?.error) throw new Error(data.error);
  return data as T;
}

type RecallConta = { segundos: number; desde: string; ate: string } | { erro: string } | null;

const diaMes = (d: Date) => d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });

const reais = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 });
const dolares = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "USD", minimumFractionDigits: 2 });
const inteiro = (n: number) => Math.round(n).toLocaleString("pt-BR");
const horas = (min: number) => `${(min / 60).toLocaleString("pt-BR", { maximumFractionDigits: min < 600 ? 1 : 0 })} h`;

function usoDaApi(api: Api, v: number) {
  if (api === "gemini") return `${(v / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi tokens`;
  return horas(v);
}

function Tile({ label, valor, detalhe, negativo }: { label: string; valor: string; detalhe?: string; negativo?: boolean }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={`mt-1 text-2xl font-semibold tracking-tight${negativo ? " text-destructive" : ""}`}>{valor}</div>
      {detalhe && <div className="mt-0.5 text-xs text-muted-foreground">{detalhe}</div>}
    </div>
  );
}

export function Custos() {
  const { toast } = useToast();
  const [periodo, setPeriodo] = useState<PeriodoChave>("30");
  const [de, setDe] = useState(() => dataLocal(new Date(Date.now() - 30 * 864e5)));
  const [ate, setAte] = useState(() => dataLocal(new Date()));
  // Período do último carregamento (o que os números mostram).
  const [carregado, setCarregado] = useState<{ desde: Date; ate: Date; dias: number } | null>(null);
  const [uso, setUso] = useState<Uso | null>(null);
  const [recall, setRecall] = useState<RecallConta>(null);
  const [aoVivo, setAoVivo] = useState<AoVivoDiag | null>(null);
  // Preço e impostos da simulação (começam nos salvos em "Preços usados no cálculo").
  const [venda, setVenda] = useState<{ preco: string; impostos: string } | null>(null);
  const [precos, setPrecos] = useState<Precos>(comPadroes(null));
  const [precosAtualizados, setPrecosAtualizados] = useState<string | null>(null);
  const [rascunho, setRascunho] = useState<Record<string, string>>({});
  const [premissas, setPremissas] = useState<Premissas | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    const intervalo = intervaloDoPeriodo(periodo, de, ate);
    if (!intervalo) {
      setErro(`Escolha um período válido: a data inicial antes da final, sem datas futuras e com até ${MAX_DIAS_PERIODO} dias.`);
      return;
    }
    setCarregando(true);
    setErro(null);
    try {
      const r = await call<{ uso: Uso; recall?: RecallConta; ao_vivo?: AoVivoDiag | null; precos: Record<string, unknown> | null; precos_atualizados_em: string | null }>({
        action: "custos", desde: intervalo.desde.toISOString(), ate: intervalo.ate.toISOString(),
      });
      setUso(r.uso);
      setRecall(r.recall ?? null);
      setAoVivo(r.ao_vivo ?? null);
      setCarregado(intervalo);
      const p = comPadroes(r.precos);
      setPrecos(p);
      setRascunho(Object.fromEntries(Object.entries(p).map(([k, v]) => [k, String(v)])));
      setPrecosAtualizados(r.precos_atualizados_em);
      setPremissas(null);
      setVenda(null);
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setCarregando(false);
    }
  }, [periodo, de, ate]);

  useEffect(() => { carregar(); }, [carregar]);

  const dias = carregado?.dias ?? 30;
  const resumo = useMemo(() => (uso ? resumir(uso, precos, dias, recall && "segundos" in recall ? recall.segundos : null) : null), [uso, precos, dias, recall]);
  const atuais = useMemo(() => (resumo ? premissasAtuais(resumo.base) : null), [resumo]);
  const pr = premissas ?? atuais;
  // Daqui pra frente a transcrição é da Soniox: a projeção usa os preços dela.
  const projecao = useMemo(() => (resumo && pr ? projetar(pr, resumo.base, precosTranscricao(precos, "soniox")) : null), [resumo, pr, precos]);
  const projAssembly = useMemo(() => (resumo && pr ? projetar(pr, resumo.base, precosTranscricao(precos, "assemblyai")) : null), [resumo, pr, precos]);
  const comparativo = useMemo(() => (uso ? comparativoSoniox(uso, precos) : null), [uso, precos]);
  const lerNumero = (v: string | undefined, padrao: number) => {
    const n = Number(String(v ?? "").replace(",", "."));
    return v != null && v.trim() !== "" && Number.isFinite(n) && n >= 0 ? n : padrao;
  };
  const precosVenda = useMemo(() => ({
    ...precos,
    preco_usuario_brl: lerNumero(venda?.preco, precos.preco_usuario_brl),
    impostos_pct: lerNumero(venda?.impostos, precos.impostos_pct),
  }), [precos, venda]);
  const resultado = useMemo(() => (projecao && pr ? margem(projecao, pr, precosVenda) : null), [projecao, pr, precosVenda]);

  const mes = 30 / Math.max(dias, 1);
  const rotuloPeriodo = carregado
    ? `${diaMes(carregado.desde)} a ${diaMes(new Date(carregado.ate.getTime() - 1))}`
    : "";
  const brl = (usd: number) => reais(usd * precos.cambio);
  const ativos = resumo?.base.usuariosAtivos ?? 0;

  const salvarPrecos = async () => {
    const novos: Record<string, number> = {};
    for (const c of CAMPOS_PRECO) {
      const n = Number(String(rascunho[c.key] ?? "").replace(",", "."));
      if (!Number.isFinite(n) || n < 0) {
        toast({ title: "Preço inválido", description: c.label, variant: "destructive" });
        return;
      }
      novos[c.key] = n;
    }
    setSalvando(true);
    try {
      await call({ action: "salvar_precos", precos: novos });
      setPrecos(comPadroes(novos));
      setPrecosAtualizados(new Date().toISOString());
      toast({ title: "Preços salvos" });
    } catch (e) {
      toast({ title: "Não foi possível salvar", description: (e as Error).message, variant: "destructive" });
    } finally {
      setSalvando(false);
    }
  };

  const mudaPremissa = (k: keyof Premissas, v: string, pct = false) => {
    if (!pr) return;
    const n = Number(v.replace(",", "."));
    setPremissas({ ...pr, [k]: Number.isFinite(n) ? (pct ? n / 100 : n) : 0 });
  };

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0">
        <div>
          <CardTitle className="flex items-center gap-2 text-lg">
            <DollarSign className="h-5 w-5" /> Custos de API
          </CardTitle>
          <CardDescription>
            Sustentação do Sales Coach: as APIs cobradas por uso (AssemblyAI, Gemini, Recall.ai) e os planos mensais (Lovable, Resend, ElevenLabs), com o gasto atual e a projeção pelo número de usuários e pela utilização.
          </CardDescription>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {periodo === "personalizado" && (
            <div className="flex items-center gap-1.5">
              <Input type="date" aria-label="De" className="w-[150px]" value={de} max={ate || undefined} onChange={(e) => setDe(e.target.value)} />
              <span className="text-sm text-muted-foreground">até</span>
              <Input type="date" aria-label="Até" className="w-[150px]" value={ate} min={de || undefined} max={dataLocal(new Date())} onChange={(e) => setAte(e.target.value)} />
            </div>
          )}
          <Select value={periodo} onValueChange={(v) => setPeriodo(v as PeriodoChave)}>
            <SelectTrigger className="w-[170px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              {PERIODOS.map((p) => <SelectItem key={p.key} value={p.key}>{p.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="outline" size="icon" onClick={carregar} disabled={carregando} title="Atualizar">
            <RefreshCw className={`h-4 w-4 ${carregando ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {erro && <p className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">{erro}</p>}
        {!resumo && carregando && <p className="text-sm text-muted-foreground">Carregando…</p>}

        {resumo && (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Tile
                label={`Gasto no período (${rotuloPeriodo})`}
                valor={brl(resumo.totalComPlanosUsd)}
                detalhe={`APIs ${brl(resumo.totalUsd)} + planos ${brl(resumo.planosUsd)}`}
              />
              <Tile
                label="Por usuário ativo / mês"
                valor={ativos ? brl((resumo.totalComPlanosUsd / ativos) * mes) : "—"}
                detalhe={ativos ? `só APIs: ${brl((resumo.totalUsd / ativos) * mes)}` : "sem usuários ativos no período"}
              />
              <Tile label="Usuários ativos" valor={inteiro(ativos)} detalhe={`de ${inteiro(resumo.base.usuarios)} com acesso hoje`} />
              <Tile label="Reuniões" valor={inteiro(resumo.base.reunioes)} detalhe={horas(resumo.base.minutos)} />
            </div>

            <div>
              <h3 className="mb-2 text-sm font-semibold">Por API</h3>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>API</TableHead>
                    <TableHead className="text-right">Uso no período</TableHead>
                    <TableHead className="text-right">Custo no período</TableHead>
                    <TableHead className="text-right">Por usuário ativo / mês</TableHead>
                    <TableHead className="text-right">Projeção / mês</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {APIS.map((a) => (
                    <TableRow key={a.key}>
                      <TableCell className="font-medium">{a.nome}</TableCell>
                      <TableCell className="text-right">{usoDaApi(a.key, resumo.usoPorApi[a.key])}</TableCell>
                      <TableCell className="text-right">{brl(resumo.porApi[a.key])}</TableCell>
                      <TableCell className="text-right">{ativos ? brl((resumo.porApi[a.key] / ativos) * mes) : "—"}</TableCell>
                      <TableCell className="text-right font-medium">{projecao ? brl(projecao.porApi[a.key]) : "—"}</TableCell>
                    </TableRow>
                  ))}
                  <TableRow>
                    <TableCell className="font-semibold">Total</TableCell>
                    <TableCell />
                    <TableCell className="text-right font-semibold">{brl(resumo.totalUsd)}</TableCell>
                    <TableCell className="text-right font-semibold">{ativos ? brl((resumo.totalUsd / ativos) * mes) : "—"}</TableCell>
                    <TableCell className="text-right font-semibold">{projecao ? brl(projecao.totalUsd) : "—"}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
              <p className="mt-2 text-xs text-muted-foreground">
                {resumo.recallFonte === "conta" && recall && "segundos" in recall
                  ? `Recall: horas de robô da conta na Recall de ${diaMes(new Date(recall.desde))} a ${diaMes(new Date(new Date(recall.ate).getTime() - 1))} (dias inteiros, em UTC), divididas entre as empresas pelo tempo dos robôs de cada uma.`
                  : `Recall: tempo dos robôs registrado no Sales Coach${recall && "erro" in recall ? ` (a conta na Recall não respondeu: ${recall.erro})` : ""}.`}
              </p>
              {aoVivo && aoVivo.reunioes > 0 && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Coach ao vivo: {horas(aoVivo.minutos_transmitidos)} transmitidas em {inteiro(aoVivo.reunioes)} reuniões. Cada reunião
                  transmite duas trilhas (vendedor e cliente), cobradas separadamente
                  {aoVivo.com_duracao.minutos_reuniao > 0 &&
                    `: nas ${inteiro(aoVivo.com_duracao.reunioes)} com duração registrada, ${horas(aoVivo.com_duracao.minutos_reuniao)} de reunião viraram ${horas(aoVivo.com_duracao.minutos_transmitidos)} transmitidas (${(aoVivo.com_duracao.minutos_transmitidos / aoVivo.com_duracao.minutos_reuniao).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}×)`}
                  .
                  {aoVivo.sem_duracao.reunioes > 0 &&
                    ` ${horas(aoVivo.sem_duracao.minutos_transmitidos)} foram em ${inteiro(aoVivo.sem_duracao.reunioes)} reuniões sem duração registrada (sem gravação ou análise).`}
                  {aoVivo.acima.reunioes > 0 &&
                    ` ${inteiro(aoVivo.acima.reunioes)} reuniões transmitiram mais que as duas trilhas: ${horas(aoVivo.acima.minutos_excedentes)} a mais.`}
                </p>
              )}
              {comparativo && projecao && projAssembly && (
                <>
                  <h3 className="mb-1 mt-6 text-sm font-semibold">AssemblyAI × Soniox</h3>
                  <p className="mb-2 text-xs text-muted-foreground">
                    A transcrição passou da AssemblyAI para a Soniox em {DATA_SONIOX.split("-").reverse().join("/")}. "Se fosse Soniox"
                    reprecifica os mesmos minutos do período; a projeção usa as premissas abaixo (gravação da extensão em duas trilhas,
                    vendedor e cliente, cada uma cobrada).
                    {comparativo.pctSoniox > 0 && ` ${Math.round(comparativo.pctSoniox * 100)}% dos minutos do período já foram pela Soniox.`}
                  </p>
                  <div className="mb-3 grid grid-cols-2 gap-3 lg:grid-cols-3">
                    <Tile
                      label={`Economia no período (${rotuloPeriodo})`}
                      valor={brl(comparativo.economiaUsd)}
                      detalhe={comparativo.real.total > 0 ? `${Math.round((comparativo.economiaUsd / comparativo.real.total) * 100)}% da transcrição` : undefined}
                    />
                    <Tile label="Economia por mês (projeção)" valor={brl(projAssembly.totalUsd - projecao.totalUsd)} detalhe={dolares(projAssembly.totalUsd - projecao.totalUsd)} />
                    <Tile label="Economia por ano (projeção)" valor={brl((projAssembly.totalUsd - projecao.totalUsd) * 12)} />
                  </div>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Transcrição</TableHead>
                        <TableHead className="text-right">Uso no período</TableHead>
                        <TableHead className="text-right">Gasto real</TableHead>
                        <TableHead className="text-right">Se fosse Soniox</TableHead>
                        <TableHead className="text-right">Por mês com AssemblyAI</TableHead>
                        <TableHead className="text-right">Por mês com Soniox</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {([
                        ["Depois da reunião (análise)", "gravacao", "assembly_gravacao"],
                        ["Coach ao vivo", "aoVivo", "assembly_ao_vivo"],
                      ] as const).map(([nome, k, api]) => (
                        <TableRow key={k}>
                          <TableCell className="font-medium">{nome}</TableCell>
                          <TableCell className="text-right">{horas(comparativo.minutos[k])}</TableCell>
                          <TableCell className="text-right">{brl(comparativo.real[k])}</TableCell>
                          <TableCell className="text-right">{brl(comparativo.soniox[k])}</TableCell>
                          <TableCell className="text-right">{brl(projAssembly.porApi[api])}</TableCell>
                          <TableCell className="text-right font-medium">{brl(projecao.porApi[api])}</TableCell>
                        </TableRow>
                      ))}
                      <TableRow>
                        <TableCell className="font-semibold">Total</TableCell>
                        <TableCell className="text-right">{horas(comparativo.minutos.gravacao + comparativo.minutos.aoVivo)}</TableCell>
                        <TableCell className="text-right font-semibold">{brl(comparativo.real.total)}</TableCell>
                        <TableCell className="text-right font-semibold">{brl(comparativo.soniox.total)}</TableCell>
                        <TableCell className="text-right font-semibold">{brl(projAssembly.porApi.assembly_gravacao + projAssembly.porApi.assembly_ao_vivo)}</TableCell>
                        <TableCell className="text-right font-semibold">{brl(projecao.porApi.assembly_gravacao + projecao.porApi.assembly_ao_vivo)}</TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </>
              )}
              <h3 className="mb-2 mt-6 text-sm font-semibold">Planos mensais</h3>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Serviço</TableHead>
                    <TableHead className="text-right">Uso no período</TableHead>
                    <TableHead className="text-right">No período</TableHead>
                    <TableHead className="text-right">Por usuário ativo / mês</TableHead>
                    <TableHead className="text-right">Por mês</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {PLANOS.map((x) => {
                    const porMes = precos[x.preco];
                    const usoTexto =
                      x.key === "elevenlabs" ? `${inteiro(resumo.voz.elevenlabs)} caracteres`
                      : x.key === "resend" ? (resumo.emails != null ? `${inteiro(resumo.emails)} e-mails` : "—")
                      : "—";
                    return (
                      <TableRow key={x.key}>
                        <TableCell className="font-medium">{x.nome}</TableCell>
                        <TableCell className="text-right">{usoTexto}</TableCell>
                        <TableCell className="text-right">{brl(porMes * (dias / 30))}</TableCell>
                        <TableCell className="text-right">{ativos ? brl(porMes / ativos) : "—"}</TableCell>
                        <TableCell className="text-right font-medium">{porMes > 0 ? brl(porMes) : <span className="text-muted-foreground">preencha</span>}</TableCell>
                      </TableRow>
                    );
                  })}
                  <TableRow>
                    <TableCell className="font-semibold">Total com planos</TableCell>
                    <TableCell />
                    <TableCell className="text-right font-semibold">{brl(resumo.totalComPlanosUsd)}</TableCell>
                    <TableCell className="text-right font-semibold">{ativos ? brl((resumo.totalComPlanosUsd / ativos) * mes) : "—"}</TableCell>
                    <TableCell className="text-right font-semibold">{projecao ? brl(projecao.totalComPlanosUsd) : "—"}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
              <p className="mt-2 text-xs text-muted-foreground">
                Valor mensal de cada plano em "Preços usados no cálculo", só a parte que cabe ao Sales Coach (a assinatura da Lovable e a
                conta da Resend são divididas com outros produtos). O Gemini passa pelo gateway da Lovable e já está em "Por API"; não some de
                novo no Lovable Cloud. E-mails: os registrados pelo Sales Coach (novidades); convites e troca de senha não entram.
                {resumo.voz.outras > 0 && ` Vozes de reserva (fora da ElevenLabs): ${inteiro(resumo.voz.outras)} caracteres.`}
              </p>
              {resumo.outrosChamadas > 0 && (
                <p className="mt-2 text-xs text-muted-foreground">
                  {inteiro(resumo.outrosChamadas)} chamadas de outros serviços (CRMs, voz, armazenamento) não têm custo por uso nesta tabela; a voz entra nos planos.
                </p>
              )}
            </div>

            {pr && projecao && (
              <div className="rounded-xl border p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-sm font-semibold"><Calculator className="h-4 w-4" /> Projeção mensal</h3>
                  <div className="flex items-center gap-2">
                    {resumo.base.estimada && <Badge variant="outline">Sem uso no período: base estimada</Badge>}
                    <Button variant="ghost" size="sm" onClick={() => { setPremissas(null); setVenda(null); }} disabled={!premissas && !venda}>
                      <RotateCcw className="mr-1 h-3.5 w-3.5" /> Voltar ao uso atual
                    </Button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
                  {([
                    ["usuarios", "Usuários ativos", pr.usuarios, false],
                    ["reunioesPorUsuarioMes", "Reuniões por usuário / mês", pr.reunioesPorUsuarioMes, false],
                    ["minutosPorReuniao", "Minutos por reunião", pr.minutosPorReuniao, false],
                    ["pctRobo", "% gravadas pelo robô", Math.round(pr.pctRobo * 100), true],
                    ["pctAoVivo", "% com coach ao vivo", Math.round(pr.pctAoVivo * 100), true],
                  ] as [keyof Premissas, string, number, boolean][]).map(([k, label, v, pct]) => (
                    <div key={k} className="space-y-1">
                      <Label className="text-xs text-muted-foreground">{label}</Label>
                      <Input type="number" min={0} max={pct ? 100 : undefined} value={v} onChange={(e) => mudaPremissa(k, e.target.value, pct)} />
                    </div>
                  ))}
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                  <Tile
                    label="Custo por mês"
                    valor={brl(projecao.totalComPlanosUsd)}
                    detalhe={`APIs ${brl(projecao.totalUsd)} + planos ${brl(projecao.planosUsd)}`}
                  />
                  <Tile
                    label="Por usuário / mês"
                    valor={brl(projecao.porUsuarioComPlanosUsd)}
                    detalhe={`só APIs: ${brl(projecao.porUsuarioUsd)}`}
                  />
                  <Tile label="Por ano" valor={brl(projecao.totalComPlanosUsd * 12)} />
                  <Tile label="Horas de reunião / mês" valor={inteiro(projecao.minutosMes / 60)} />
                </div>
                {resultado && (
                  <div className="mt-5 border-t pt-4">
                    <div className="mb-3 flex flex-wrap items-end gap-3">
                      <h4 className="mr-auto text-sm font-semibold">Receita e margem</h4>
                      <div className="w-40 space-y-1">
                        <Label className="text-xs text-muted-foreground">Preço por usuário / mês (R$)</Label>
                        <Input inputMode="decimal" value={venda?.preco ?? String(precos.preco_usuario_brl)}
                          onChange={(e) => setVenda((v) => ({ preco: e.target.value, impostos: v?.impostos ?? String(precos.impostos_pct) }))} />
                      </div>
                      <div className="w-32 space-y-1">
                        <Label className="text-xs text-muted-foreground">Impostos e taxas (%)</Label>
                        <Input inputMode="decimal" value={venda?.impostos ?? String(precos.impostos_pct)}
                          onChange={(e) => setVenda((v) => ({ preco: v?.preco ?? String(precos.preco_usuario_brl), impostos: e.target.value }))} />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                      <Tile
                        label="Receita por mês"
                        valor={reais(resultado.receita)}
                        detalhe={`${inteiro(pr.usuarios)} × ${reais(precosVenda.preco_usuario_brl)} · impostos ${reais(resultado.impostos)}`}
                      />
                      <Tile
                        label="Lucro por mês"
                        valor={reais(resultado.lucro)}
                        negativo={resultado.lucro < 0}
                        detalhe={resultado.margem != null
                          ? `margem de ${(resultado.margem * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% · por ano ${reais(resultado.lucro * 12)}`
                          : "sem receita"}
                      />
                      <Tile
                        label="Preço para empatar"
                        valor={reais(resultado.precoEmpate)}
                        detalhe="por usuário / mês, com os impostos"
                      />
                      <Tile
                        label="Ponto de equilíbrio"
                        valor={resultado.horasEmpate == null
                          ? "não fecha"
                          : resultado.horasEmpate === Infinity
                            ? "sem limite"
                            : `${resultado.horasEmpate.toLocaleString("pt-BR", { maximumFractionDigits: 0 })} h`}
                        negativo={resultado.horasEmpate == null}
                        detalhe={`de reunião por usuário / mês · nas premissas: ${resultado.horasPorUsuario.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} h`}
                      />
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Cada hora de reunião custa {reais(projecao.porMinutoUsd * 60 * precos.cambio)} (robô, transcrição, coach ao vivo e IA, nas
                      proporções acima). Acima do ponto de equilíbrio, o usuário custa mais do que paga. O preço e os impostos daqui são só
                      para simular; para guardar, mude em "Preços usados no cálculo".
                    </p>
                  </div>
                )}
                <p className="mt-3 text-xs text-muted-foreground">
                  As premissas começam com o uso real do período. O consumo de IA por minuto de reunião, as trilhas do coach ao vivo
                  e o uso fora das reuniões (assistente, treinos, dica do dia) vêm do período escolhido. A transcrição vai a preço da
                  Soniox, em uso desde {DATA_SONIOX.split("-").reverse().join("/")}.
                </p>
              </div>
            )}

            <div>
              <h3 className="mb-2 text-sm font-semibold">Por empresa</h3>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Empresa</TableHead>
                    <TableHead className="text-right">Ativos / com acesso</TableHead>
                    <TableHead className="text-right">Reuniões</TableHead>
                    <TableHead className="text-right">Horas</TableHead>
                    <TableHead className="text-right">Custo no período</TableHead>
                    <TableHead className="text-right">Por ativo / mês</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {resumo.porEmpresa.filter((e) => e.usd > 0 || e.reunioes > 0 || e.usuarios_ativos > 0).map((e) => (
                    <TableRow key={e.org_id}>
                      <TableCell className="font-medium">{e.nome}</TableCell>
                      <TableCell className="text-right">{inteiro(e.usuarios_ativos)} / {inteiro(e.usuarios)}</TableCell>
                      <TableCell className="text-right">{inteiro(e.reunioes)}</TableCell>
                      <TableCell className="text-right">{horas(e.minutos)}</TableCell>
                      <TableCell className="text-right">{brl(e.usd)}</TableCell>
                      <TableCell className="text-right">{e.usuarios_ativos ? brl((e.usd / e.usuarios_ativos) * mes) : "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <Collapsible>
              <CollapsibleTrigger asChild>
                <Button variant="outline" size="sm" className="gap-1">
                  Preços usados no cálculo <ChevronDown className="h-3.5 w-3.5" />
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent className="mt-3 space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {CAMPOS_PRECO.map((c) => (
                    <div key={c.key} className="space-y-1">
                      <Label className="text-xs">{c.label} <span className="text-muted-foreground">({c.unidade})</span></Label>
                      <Input
                        inputMode="decimal"
                        value={rascunho[c.key] ?? ""}
                        onChange={(e) => setRascunho((r) => ({ ...r, [c.key]: e.target.value }))}
                      />
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Button size="sm" onClick={salvarPrecos} disabled={salvando}>
                    <Save className="mr-1 h-3.5 w-3.5" /> Salvar preços
                  </Button>
                  <span className="text-xs text-muted-foreground">
                    {precosAtualizados
                      ? `Atualizados em ${new Date(precosAtualizados).toLocaleDateString("pt-BR")}.`
                      : "Usando os preços de tabela de nov/2026 (Recall no plano Startup)."}{" "}
                    Confira com as faturas de cada fornecedor.
                  </span>
                </div>
              </CollapsibleContent>
            </Collapsible>
          </>
        )}
      </CardContent>
    </Card>
  );
}
