import { useMemo } from "react";
import { useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  House,
  LayoutDashboard,
  CalendarDays,
  BookOpen,
  Sparkles,
  Dumbbell,
  MonitorSmartphone,
  Users,
  Settings,
  Building2,
  type LucideIcon,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { usePlatformAdmin } from "@/hooks/usePlatformAdmin";

/**
 * Itens do menu, por frente (Vendas / Gestão) e por papel. Usado pelo menu
 * lateral do visual atual (AppSidebar) e pela moldura do visual novo
 * (ShellVidro).
 */

export interface NavItem {
  title: string;
  url: string;
  icon: LucideIcon;
  roles: string[];
  end?: boolean;
  /** Chave do contador exibido ao lado do item. */
  badge?: "processing";
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export type TabKey = "vendas" | "gestao";

const ALL_ROLES = ["admin", "gestor", "vendedor"];
const MANAGEMENT = ["admin", "gestor"];

const TABS: { key: TabKey; label: string; groups: NavGroup[] }[] = [
  {
    key: "vendas",
    label: "Vendas",
    groups: [
      {
        label: "Análise",
        items: [
          { title: "Início", url: "/", icon: House, roles: ALL_ROLES, end: true },
          { title: "Visão geral", url: "/visao-geral", icon: LayoutDashboard, roles: MANAGEMENT },
          { title: "Agendas", url: "/agendas", icon: CalendarDays, roles: ALL_ROLES, badge: "processing" },
        ],
      },
      {
        label: "Inteligência",
        items: [
          { title: "Base de conhecimento", url: "/conhecimento", icon: BookOpen, roles: MANAGEMENT },
          { title: "Gerador de argumentos", url: "/argumentos", icon: Sparkles, roles: ALL_ROLES },
          { title: "Modo de treino", url: "/treino", icon: Dumbbell, roles: ALL_ROLES },
        ],
      },
      {
        label: "Ferramentas",
        items: [{ title: "Extensão Chrome", url: "/extensao", icon: MonitorSmartphone, roles: ALL_ROLES }],
      },
    ],
  },
  {
    key: "gestao",
    label: "Gestão",
    groups: [
      {
        label: "Administração",
        items: [
          { title: "Equipe", url: "/equipe", icon: Users, roles: MANAGEMENT },
          { title: "Configurações", url: "/configuracoes", icon: Settings, roles: MANAGEMENT },
        ],
      },
    ],
  },
];

const PLATFORM_GROUP: NavGroup = {
  label: "Plataforma",
  items: [{ title: "Empresas clientes", url: "/plataforma", icon: Building2, roles: ALL_ROLES }],
};

export const ROLE_LABELS: Record<string, string> = {
  admin: "Administrador",
  gestor: "Gestor",
  vendedor: "Executivo",
};

const PROCESSING_STATUSES = ["enviado", "baixando", "transcrevendo", "analisando"];

/** Reuniões ainda em processamento na organização — aparece como contador em "Agendas". */
function useProcessingCount(enabled: boolean) {
  const { data } = useQuery({
    queryKey: ["sidebar-processing-count"],
    enabled,
    refetchInterval: 60_000,
    queryFn: async () => {
      const { count } = await supabase
        .from("meetings")
        .select("id", { count: "exact", head: true })
        .in("status", PROCESSING_STATUSES);
      return count ?? 0;
    },
  });
  return data ?? 0;
}

export type Aba = { key: TabKey; label: string; groups: NavGroup[] };

/** Abas e itens que o papel pode ver, a rota ativa e o contador de agendas em processamento. */
export function useNavegacao() {
  const location = useLocation();
  const { role, session } = useAuth();
  const { isPlatformAdmin } = usePlatformAdmin();
  const processing = useProcessingCount(!!session);

  const isActive = (path: string) =>
    path === "/" ? location.pathname === "/" : location.pathname.startsWith(path);

  // Abas com os itens que o papel do usuário pode ver; "Plataforma" entra em Gestão.
  const tabs = useMemo<Aba[]>(() => {
    return TABS.map((tab) => {
      const groups = tab.groups
        .map((group) => ({ ...group, items: group.items.filter((item) => !role || item.roles.includes(role)) }))
        .filter((group) => group.items.length > 0);
      if (tab.key === "gestao" && isPlatformAdmin) groups.push(PLATFORM_GROUP);
      return { ...tab, groups };
    }).filter((tab) => tab.groups.length > 0);
  }, [role, isPlatformAdmin]);

  const tabOfRoute = useMemo<TabKey | null>(() => {
    for (const tab of tabs) {
      for (const group of tab.groups) {
        if (group.items.some((item) => isActive(item.url))) return tab.key;
      }
    }
    return null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabs, location.pathname]);

  return { tabs, tabOfRoute, isActive, processing };
}
