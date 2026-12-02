import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { temperatureLabels, useOrgConfig } from "@/hooks/useOrgConfig";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import {
  Plus,
  Upload,
  Calendar,
  Search,
  Thermometer,
  Clock,
  Target,
  Link,
  Pencil,
  Trash2,
  RotateCcw,
  MoreVertical,
  FileStack,
  CalendarDays,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { Tables } from "@/integrations/supabase/types";
import { CalendarConnect } from "@/components/CalendarConnect";
import { recordingLinkProblem } from "@/lib/mediaLink";
import { MinhaAgenda } from "@/components/MinhaAgenda";
import type { CalendarConnection } from "@/lib/calendar";

type Meeting = Tables<"meetings">;
type Profile = Tables<"profiles">;

const PROCESSING_STALE_AFTER_MS = 30 * 60 * 1000;

const isMeetingProcessingStalled = (meeting: Pick<Meeting, "status" | "updated_at">) =>
  ["baixando", "transcrevendo", "analisando"].includes(meeting.status) &&
  Date.now() - new Date(meeting.updated_at).getTime() > PROCESSING_STALE_AFTER_MS;

const statusLabels: Record<string, string> = {
  ao_vivo: "Ao vivo",
  enviado: "Enviado",
  baixando: "Baixando",
  transcrevendo: "Transcrevendo",
  analisando: "Analisando",
  completo: "Completo",
  erro: "Erro",
};

const statusColors: Record<string, string> = {
  ao_vivo: "bg-info/10 text-info",
  enviado: "bg-muted text-muted-foreground",
  baixando: "bg-info/10 text-info",
  transcrevendo: "bg-info/10 text-info",
  analisando: "bg-warning/10 text-warning",
  completo: "bg-success/10 text-success",
  erro: "bg-destructive/10 text-destructive",
};


const Agendas = () => {
  const { config } = useOrgConfig();
  const meetingTypes = config.meetingTypes;
  const defaultMeetingType = meetingTypes[0]?.key ?? "";
  // Faixas de todas as metodologias e playbooks; as da padrão prevalecem.
  const tempLabels = { ...config.allLevelLabels, ...temperatureLabels(config.temperatureLevels) };
  const typeLabel = (key: string | null) =>
    meetingTypes.find((t) => t.key === key)?.label ?? key ?? "—";

  // Com a agenda conectada, a página ganha a visão "Minha agenda" (?visao=agenda).
  const [calConn, setCalConn] = useState<CalendarConnection | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const visao = calConn && searchParams.get("visao") === "agenda" ? "agenda" : "lista";
  const setVisao = (v: string) => {
    const q = new URLSearchParams(searchParams);
    if (v === "agenda") q.set("visao", "agenda"); else q.delete("visao");
    setSearchParams(q, { replace: true });
  };
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("todos");
  const [filterSeller, setFilterSeller] = useState("todos");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedMeeting, setSelectedMeeting] = useState<Meeting | null>(null);
  const [uploading, setUploading] = useState(false);
  const [sourceTab, setSourceTab] = useState("file");
  const [newMeeting, setNewMeeting] = useState({
    title: "",
    lead_name: "",
    lead_company: "",
    lead_email: "",
    meeting_date: "",
    youtube_url: "",
    meeting_type: "",
    seller_id: "",
  });
  const [editForm, setEditForm] = useState({
    title: "",
    lead_name: "",
    lead_company: "",
    lead_email: "",
    meeting_type: "",
    seller_id: "",
  });
  const [file, setFile] = useState<File | null>(null);
  const [bulkDialogOpen, setBulkDialogOpen] = useState(false);
  const [bulkLinks, setBulkLinks] = useState("");
  const [bulkMeetingType, setBulkMeetingType] = useState("");
  const [bulkSellerId, setBulkSellerId] = useState("");
  const [bulkImporting, setBulkImporting] = useState(false);
  const [bulkProgress, setBulkProgress] = useState({ current: 0, total: 0 });
  const { user, role } = useAuth();
  const isVendedor = role === "vendedor";
  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    fetchMeetings();
    fetchProfiles();
  }, []);

  // Os tipos de reunião vêm da configuração da organização; assim que chegam,
  // preenche o padrão dos formulários que ainda estão vazios.
  useEffect(() => {
    if (!defaultMeetingType) return;
    setNewMeeting((prev) => (prev.meeting_type ? prev : { ...prev, meeting_type: defaultMeetingType }));
    setBulkMeetingType((prev) => prev || defaultMeetingType);
  }, [defaultMeetingType]);

  const fetchMeetings = async () => {
    const { data, error } = await supabase
      .from("meetings")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } else {
      setMeetings(data || []);
    }
    setLoading(false);
  };

  const fetchProfiles = async () => {
    const { data } = await supabase.from("profiles").select("*");
    if (data) setProfiles(data);
  };

  const resetForm = () => {
    setNewMeeting({
      title: "", lead_name: "", lead_company: "", lead_email: "",
      meeting_date: "", youtube_url: "", meeting_type: defaultMeetingType, seller_id: "",
    });
    setFile(null);
    setSourceTab("file");
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newMeeting.title) return;
    const problema = sourceTab === "link" && newMeeting.youtube_url ? recordingLinkProblem(newMeeting.youtube_url) : null;
    if (problema) {
      toast({ title: "Esse link não serve para transcrição", description: problema, variant: "destructive" });
      return;
    }
    setUploading(true);

    try {
      let fileUrl = null;
      let fileType = null;

      if (sourceTab === "file" && file) {
        const filePath = `${user.id}/${Date.now()}-${file.name}`;
        const { error: uploadError } = await supabase.storage
          .from("meeting-files")
          .upload(filePath, file);
        if (uploadError) throw uploadError;
        fileUrl = filePath;
        fileType = file.type;
      }

      const sellerId = newMeeting.seller_id || user.id;

      const { error } = await supabase.from("meetings").insert({
        title: newMeeting.title,
        seller_id: sellerId,
        lead_name: newMeeting.lead_name || null,
        lead_company: newMeeting.lead_company || null,
        lead_email: newMeeting.lead_email || null,
        meeting_date: newMeeting.meeting_date || null,
        file_url: fileUrl,
        file_type: fileType,
        youtube_url: (sourceTab === "link" && newMeeting.youtube_url) ? newMeeting.youtube_url : null,
        meeting_type: newMeeting.meeting_type,
      });

      if (error) throw error;
      toast({ title: "Sucesso!", description: "Agenda criada com sucesso." });
      setDialogOpen(false);
      resetForm();
      fetchMeetings();
    } catch (error: any) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  const handleEdit = (meeting: Meeting) => {
    setSelectedMeeting(meeting);
    setEditForm({
      title: meeting.title,
      lead_name: meeting.lead_name || "",
      lead_company: meeting.lead_company || "",
      lead_email: meeting.lead_email || "",
      meeting_type: meeting.meeting_type || defaultMeetingType,
      seller_id: meeting.seller_id || "",
    });
    setEditDialogOpen(true);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMeeting) return;
    try {
      const { error } = await supabase.from("meetings").update({
        title: editForm.title,
        lead_name: editForm.lead_name || null,
        lead_company: editForm.lead_company || null,
        lead_email: editForm.lead_email || null,
        meeting_type: editForm.meeting_type,
        seller_id: editForm.seller_id || selectedMeeting.seller_id,
      }).eq("id", selectedMeeting.id);
      if (error) throw error;
      toast({ title: "Sucesso!", description: "Agenda atualizada." });
      setEditDialogOpen(false);
      fetchMeetings();
    } catch (error: any) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    }
  };

  const handleDelete = async () => {
    if (!selectedMeeting) return;
    try {
      const { error } = await supabase.from("meetings").delete().eq("id", selectedMeeting.id);
      if (error) throw error;
      toast({ title: "Agenda apagada", description: "A agenda foi removida com sucesso." });
      setDeleteDialogOpen(false);
      setSelectedMeeting(null);
      fetchMeetings();
    } catch (error: any) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    }
  };

  // Refaz só a análise com a transcrição já salva (ex.: mudou o tipo de agenda).
  // Não apaga nada antes: a análise atual fica até a nova chegar.
  const handleReanalyzeOnly = async (meeting: Meeting) => {
    const { error } = await supabase.functions.invoke("analyze-meeting", {
      body: { meetingId: meeting.id, reusarTranscricao: true },
    });
    if (error) {
      const motivo = await (error as { context?: Response }).context?.json?.()
        .then((b: { error?: string }) => b?.error).catch(() => null);
      toast({ title: "Não deu para refazer a análise", description: motivo || error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Análise refeita com a mesma transcrição", description: "Fica pronta em instantes, com o tipo de agenda atual." });
    fetchMeetings();
  };

  const handleReanalyze = async (meeting: Meeting) => {
    // Ainda ao vivo: quem decide é o servidor (espera o robô ou usa a
    // transcrição do coach ao vivo), sem apagar nada antes.
    if (meeting.status === "ao_vivo") {
      const { error } = await supabase.functions.invoke("analyze-meeting", { body: { meetingId: meeting.id } });
      if (error) {
        const motivo = await (error as { context?: Response }).context?.json?.()
          .then((b: { error?: string }) => b?.error).catch(() => null);
        toast({ title: "Ainda sem gravação", description: motivo || error.message });
      } else {
        toast({ title: "Análise iniciada!", description: "O processamento pode levar alguns minutos." });
        fetchMeetings();
      }
      return;
    }
    try {
      // Clear previous analysis data
      await Promise.all([
        supabase.from("analysis_results").delete().eq("meeting_id", meeting.id),
        supabase.from("transcriptions").delete().eq("meeting_id", meeting.id),
        supabase.from("highlights").delete().eq("meeting_id", meeting.id),
      ]);

      // Reset meeting status
      await supabase.from("meetings").update({
        status: "enviado",
        overall_score: null,
        temperature: null,
      }).eq("id", meeting.id);

      // Start new analysis
      const { error } = await supabase.functions.invoke("analyze-meeting", {
        body: { meetingId: meeting.id },
      });
      if (error) throw error;

      toast({ title: "Re-análise iniciada!", description: "O processamento pode levar alguns minutos." });
      fetchMeetings();
    } catch (error: any) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    }
  };

  const handleBulkImport = async () => {
    if (!user) return;
    const todas = bulkLinks.split("\n").map((l) => l.trim()).filter((l) => l.length > 0);
    const recusadas = todas.map((l) => recordingLinkProblem(l)).filter((p): p is string => !!p);
    const lines = todas.filter((l) => !recordingLinkProblem(l));

    if (lines.length === 0) {
      toast({
        title: "Nenhum link válido",
        description: recusadas[0] ?? "Cole links do Google Drive (ou links diretos do arquivo), um por linha.",
        variant: "destructive",
      });
      return;
    }
    if (recusadas.length) {
      toast({ title: `${recusadas.length} ${recusadas.length === 1 ? "link ignorado" : "links ignorados"}`, description: recusadas[0] });
    }

    setBulkImporting(true);
    setBulkProgress({ current: 0, total: lines.length });

    try {
      const { data, error } = await supabase.functions.invoke("import-bulk-meetings", {
        body: {
          links: lines,
          meeting_type: bulkMeetingType,
          seller_id: bulkSellerId || user.id,
        },
      });

      if (error) throw error;

      const successCount = data.results?.filter((r: any) => r.status === "processing" || r.status === "created_no_analysis").length || 0;
      const errorCount = data.results?.filter((r: any) => r.status === "error").length || 0;

      setBulkProgress({ current: lines.length, total: lines.length });

      toast({
        title: `Importação concluída`,
        description: `${successCount} agenda(s) criada(s)${errorCount > 0 ? `, ${errorCount} erro(s)` : ""}. A análise está em andamento.`,
      });

      setBulkDialogOpen(false);
      setBulkLinks("");
      setBulkMeetingType(defaultMeetingType);
      setBulkSellerId("");
      fetchMeetings();
    } catch (error: any) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } finally {
      setBulkImporting(false);
      setBulkProgress({ current: 0, total: 0 });
    }
  };

  const filtered = meetings.filter((m) => {
    const matchesSearch =
      m.title.toLowerCase().includes(search.toLowerCase()) ||
      m.lead_name?.toLowerCase().includes(search.toLowerCase()) ||
      m.lead_company?.toLowerCase().includes(search.toLowerCase());
    const matchesType = filterType === "todos" || m.meeting_type === filterType;
    const matchesSeller = filterSeller === "todos" || m.seller_id === filterSeller;
    return matchesSearch && matchesType && matchesSeller;
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div data-tour="agendas-titulo">
          <h1 className="text-3xl font-bold">Agendas</h1>
          <p className="text-muted-foreground">{isVendedor ? "Visualize suas reuniões e análises" : "Gerencie e analise suas reuniões comerciais"}</p>
        </div>
        {!isVendedor && (
          <div className="flex gap-2">
            <Dialog open={bulkDialogOpen} onOpenChange={setBulkDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="outline">
                  <FileStack className="h-4 w-4 mr-2" />
                  Importar em Lote
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                  <DialogTitle>Importar em Lote</DialogTitle>
                  <DialogDescription>Cole vários links de gravações no Google Drive (ou links diretos do arquivo), um por linha</DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>Links (um por linha)</Label>
                    <Textarea
                      value={bulkLinks}
                      onChange={(e) => setBulkLinks(e.target.value)}
                      placeholder={"https://drive.google.com/file/d/...\nhttps://drive.google.com/file/d/...\nhttps://www.dropbox.com/..."}
                      rows={8}
                    />
                    <p className="text-xs text-muted-foreground">
                      {bulkLinks.split("\n").filter((l) => l.trim().length > 0).length} link(s) detectado(s)
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Tipo</Label>
                      <Select value={bulkMeetingType} onValueChange={setBulkMeetingType}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {meetingTypes.map((t) => (
                            <SelectItem key={t.key} value={t.key}>{t.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Executivo</Label>
                      <Select value={bulkSellerId} onValueChange={setBulkSellerId}>
                        <SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger>
                        <SelectContent>
                          {profiles.map((p) => (
                            <SelectItem key={p.user_id} value={p.user_id}>
                              {p.full_name || p.user_id}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  {bulkImporting && bulkProgress.total > 0 && (
                    <div className="space-y-2">
                      <Progress value={(bulkProgress.current / bulkProgress.total) * 100} />
                      <p className="text-xs text-muted-foreground text-center">
                        Processando {bulkProgress.current}/{bulkProgress.total}...
                      </p>
                    </div>
                  )}
                  <Button onClick={handleBulkImport} className="w-full" disabled={bulkImporting}>
                    {bulkImporting ? "Importando..." : "Importar Todos"}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button data-tour="nova-agenda">
              <Plus className="h-4 w-4 mr-2" />
              Nova Agenda
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Nova Agenda</DialogTitle>
              <DialogDescription>Envie um arquivo ou cole um link para análise</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleUpload} className="space-y-4">
              <div className="space-y-2">
                <Label>Título *</Label>
                <Input
                  value={newMeeting.title}
                  onChange={(e) => setNewMeeting({ ...newMeeting, title: e.target.value })}
                  placeholder="Ex: Reunião Discovery - Empresa X"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Tipo</Label>
                  <Select
                    value={newMeeting.meeting_type}
                    onValueChange={(v) => setNewMeeting({ ...newMeeting, meeting_type: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {meetingTypes.map((t) => (
                        <SelectItem key={t.key} value={t.key}>{t.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Executivo</Label>
                  <Select
                    value={newMeeting.seller_id}
                    onValueChange={(v) => setNewMeeting({ ...newMeeting, seller_id: v })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione..." />
                    </SelectTrigger>
                    <SelectContent>
                      {profiles.map((p) => (
                        <SelectItem key={p.user_id} value={p.user_id}>
                          {p.full_name || p.user_id}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Nome do Lead</Label>
                  <Input
                    value={newMeeting.lead_name}
                    onChange={(e) => setNewMeeting({ ...newMeeting, lead_name: e.target.value })}
                    placeholder="Nome"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Empresa</Label>
                  <Input
                    value={newMeeting.lead_company}
                    onChange={(e) => setNewMeeting({ ...newMeeting, lead_company: e.target.value })}
                    placeholder="Empresa"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Email do Lead</Label>
                  <Input
                    type="email"
                    value={newMeeting.lead_email}
                    onChange={(e) => setNewMeeting({ ...newMeeting, lead_email: e.target.value })}
                    placeholder="email@empresa.com"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Data da Reunião</Label>
                  <Input
                    type="datetime-local"
                    value={newMeeting.meeting_date}
                    onChange={(e) => setNewMeeting({ ...newMeeting, meeting_date: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Fonte do Áudio/Vídeo</Label>
                <Tabs value={sourceTab} onValueChange={setSourceTab}>
                  <TabsList className="w-full">
                    <TabsTrigger value="file" className="flex-1">
                      <Upload className="h-3 w-3 mr-1" />
                      Upload
                    </TabsTrigger>
                    <TabsTrigger value="link" className="flex-1">
                      <Link className="h-3 w-3 mr-1" />
                      Link (Google Drive)
                    </TabsTrigger>
                  </TabsList>
                  <TabsContent value="file">
                    <div className="border-2 border-dashed rounded-lg p-6 text-center">
                      <Upload className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                      <Input
                        type="file"
                        accept=".mp3,.wav,.m4a,.mp4"
                        onChange={(e) => setFile(e.target.files?.[0] || null)}
                        className="mx-auto"
                      />
                      <p className="text-xs text-muted-foreground mt-2">MP3, WAV, M4A, MP4 — máx 20MB</p>
                    </div>
                  </TabsContent>
                  <TabsContent value="link">
                    <Input
                      value={newMeeting.youtube_url}
                      onChange={(e) => setNewMeeting({ ...newMeeting, youtube_url: e.target.value })}
                      placeholder="https://drive.google.com/file/d/..."
                    />
                    <p className="text-xs text-muted-foreground mt-2">Link do arquivo no Google Drive, compartilhado com "Qualquer pessoa com o link". Também vale Dropbox ou o link direto do áudio ou vídeo. YouTube não funciona.</p>
                  </TabsContent>
                </Tabs>
              </div>

              <Button type="submit" className="w-full" disabled={uploading}>
                {uploading ? "Enviando..." : "Criar Agenda"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
          </div>
        )}
      </div>

      <CalendarConnect onStatus={setCalConn} />

      {calConn && (
        <Tabs value={visao} onValueChange={setVisao}>
          <TabsList data-tour="agendas-visao">
            <TabsTrigger value="lista">Reuniões gravadas</TabsTrigger>
            <TabsTrigger value="agenda">
              <CalendarDays className="mr-1.5 h-4 w-4" />
              Minha agenda
            </TabsTrigger>
          </TabsList>
        </Tabs>
      )}

      {visao === "agenda" && calConn ? (
        <MinhaAgenda provider={calConn.provider} statusLabels={statusLabels} tempLabels={tempLabels} />
      ) : (
      <>
      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row gap-3" data-tour="agendas-filtros">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar agendas..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={filterType} onValueChange={setFilterType}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="Tipo" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos os tipos</SelectItem>
            {meetingTypes.map((t) => (
              <SelectItem key={t.key} value={t.key}>{t.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {!isVendedor && (
        <Select value={filterSeller} onValueChange={setFilterSeller}>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="Executivo" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos executivos</SelectItem>
            {profiles.map((p) => (
              <SelectItem key={p.user_id} value={p.user_id}>
                {p.full_name || p.user_id}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        )}
      </div>

      {/* Meeting list */}
      {loading ? (
        <div className="text-center py-12 text-muted-foreground">Carregando...</div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Calendar className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-20" />
            <h3 className="text-lg font-medium mb-1">Nenhuma agenda encontrada</h3>
            <p className="text-muted-foreground text-sm">
              Clique em "Nova Agenda" para enviar sua primeira reunião para análise
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 animate-stagger" data-tour="agendas-lista">
          {filtered.map((meeting) => (
            <Card
              key={meeting.id}
              className="cursor-pointer card-hover-glow"
              onClick={() => navigate(`/agendas/${meeting.id}`)}
            >
              <CardContent className="p-4 md:p-5">
                {(() => {
                  const isStalled = isMeetingProcessingStalled(meeting);
                  const statusLabel = isStalled ? "Travado" : (statusLabels[meeting.status] || meeting.status);
                  const statusClassName = isStalled
                    ? "bg-destructive/10 text-destructive"
                    : (statusColors[meeting.status] || "bg-muted text-muted-foreground");
                  const score = meeting.overall_score;
                  const scoreTone = score === null
                    ? "bg-muted text-muted-foreground"
                    : score >= 75 ? "bg-success/10 text-success"
                    : score >= 55 ? "bg-warning/10 text-warning"
                    : "bg-destructive/10 text-destructive";
                  const tempTone: Record<string, string> = {
                    congelado: "bg-muted text-muted-foreground",
                    frio: "bg-info/10 text-info",
                    morno: "bg-warning/10 text-warning",
                    quente: "bg-destructive/10 text-destructive",
                    muito_quente: "bg-destructive/15 text-destructive",
                  };

                  return (
                <div className="flex items-center gap-4">
                  <div className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-xl font-bold tabular-nums ${scoreTone}`}>
                    {score !== null ? score : <Target className="h-5 w-5 opacity-60" />}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate font-semibold">{meeting.title}</h3>
                      <Badge variant="outline" className="rounded-full border-border/80 px-2.5 text-[11px] font-medium">
                        {typeLabel(meeting.meeting_type)}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted-foreground">
                      {meeting.lead_name && <span>{meeting.lead_name}</span>}
                      {meeting.lead_company && <span>• {meeting.lead_company}</span>}
                      {meeting.meeting_date && (
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {new Date(meeting.meeting_date).toLocaleDateString("pt-BR")}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {meeting.temperature && (
                      <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${tempTone[meeting.temperature] ?? "bg-muted text-muted-foreground"}`}>
                        {tempLabels[meeting.temperature]}
                      </span>
                    )}
                    {meeting.status === "erro" && meeting.error_message ? (
                      <Tooltip>
                        <TooltipTrigger asChild onClick={(e) => e.stopPropagation()}>
                          <Badge className={`${statusClassName} cursor-help rounded-full px-2.5`}>
                            {statusLabel}
                          </Badge>
                        </TooltipTrigger>
                        <TooltipContent side="top" className="max-w-xs text-xs">
                          <p>{meeting.error_message}</p>
                        </TooltipContent>
                      </Tooltip>
                    ) : (
                      <Badge className={`${statusClassName} rounded-full px-2.5`}>
                        {statusLabel}
                      </Badge>
                    )}
                    {!isVendedor && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                        <DropdownMenuItem onClick={() => handleEdit(meeting)}>
                          <Pencil className="h-4 w-4 mr-2" />
                          Editar
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleReanalyze(meeting)}>
                          <RotateCcw className="h-4 w-4 mr-2" />
                          Refazer análise
                        </DropdownMenuItem>
                        {meeting.status === "completo" && (
                          <DropdownMenuItem onClick={() => handleReanalyzeOnly(meeting)}>
                            <RotateCcw className="h-4 w-4 mr-2" />
                            Refazer só a análise
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem
                          className="text-destructive"
                          onClick={() => {
                            setSelectedMeeting(meeting);
                            setDeleteDialogOpen(true);
                          }}
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          Apagar
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                    )}
                  </div>
                </div>
                  );
                })()}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      </>
      )}

      {/* Edit Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Editar Agenda</DialogTitle>
            <DialogDescription>Atualize os dados da agenda</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEditSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>Título *</Label>
              <Input
                value={editForm.title}
                onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Nome do Lead</Label>
                <Input
                  value={editForm.lead_name}
                  onChange={(e) => setEditForm({ ...editForm, lead_name: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Empresa</Label>
                <Input
                  value={editForm.lead_company}
                  onChange={(e) => setEditForm({ ...editForm, lead_company: e.target.value })}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Email do Lead</Label>
                <Input
                  type="email"
                  value={editForm.lead_email}
                  onChange={(e) => setEditForm({ ...editForm, lead_email: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Tipo</Label>
                <Select
                  value={editForm.meeting_type}
                  onValueChange={(v) => setEditForm({ ...editForm, meeting_type: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {meetingTypes.map((t) => (
                      <SelectItem key={t.key} value={t.key}>{t.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Executivo</Label>
              <Select
                value={editForm.seller_id}
                onValueChange={(v) => setEditForm({ ...editForm, seller_id: v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione..." />
                </SelectTrigger>
                <SelectContent>
                  {profiles.map((p) => (
                    <SelectItem key={p.user_id} value={p.user_id}>
                      {p.full_name || p.user_id}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button type="submit" className="w-full">Salvar</Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Apagar agenda?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação é irreversível. A agenda "{selectedMeeting?.title}" e todos os dados de análise serão removidos permanentemente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Apagar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default Agendas;
