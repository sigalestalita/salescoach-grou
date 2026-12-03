import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { supportSession, type SupportSession } from "@/lib/support";

type AppRole = Database["public"]["Enums"]["app_role"];

interface AuthContextType {
  session: Session | null;
  user: User | null;
  profile: { full_name: string | null; avatar_url: string | null; team_id: string | null; org_id: string | null } | null;
  role: AppRole | null;
  /** Organização do usuário. Null enquanto ele não aceitou um convite. */
  orgId: string | null;
  /** Operador da plataforma vendo a conta de um cliente (só leitura). */
  support: SupportSession | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  session: null,
  user: null,
  profile: null,
  role: null,
  orgId: null,
  support: null,
  loading: true,
  signOut: async () => {},
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<AuthContextType["profile"]>(null);
  const [role, setRole] = useState<AppRole | null>(null);
  const [support, setSupport] = useState<SupportSession | null>(null);
  const [loading, setLoading] = useState(true);

  // Id do usuário cujo perfil/papel já estão carregados. O Supabase dispara
  // onAuthStateChange (evento TOKEN_REFRESHED) toda vez que a aba volta a
  // ficar visível, mesmo sem o usuário ter feito nada — sem essa referência,
  // cada refresh de token acendia "loading" de novo, o que desmontava
  // AppLayout inteiro (via ProtectedRoute) e apagava o estado de qualquer
  // tela aberta, como uma conversa de treino em andamento.
  const loadedForUserId = useRef<string | null>(null);

  // Perfil e papel definem a organização e o roteamento. Enquanto não chegam,
  // a aplicação continua em estado de carregamento — sem isso, a rota
  // protegida enxergaria "usuário sem organização" a cada abertura.
  const fetchUserData = async (userId: string, consertou = false) => {
    try {
      const [profileRes, roleRes, supportRes] = await Promise.all([
        supabase.from("profiles").select("full_name, avatar_url, team_id, org_id").eq("user_id", userId).maybeSingle(),
        // Quem é de mais de uma empresa tem um papel em cada: vale o da empresa ativa.
        supabase.from("user_roles").select("role, org_id").eq("user_id", userId),
        supportSession(),
      ]);
      setProfile(profileRes.data ?? null);
      // No modo suporte o banco trata o operador como admin da empresa visitada.
      setSupport(supportRes);
      // Mais de um papel na mesma empresa (ex.: admin e gestor): vale o mais alto.
      const ordem: Record<string, number> = { admin: 0, gestor: 1, vendedor: 2 };
      const papel = (roleRes.data ?? [])
        .filter((r) => r.org_id === profileRes.data?.org_id)
        .sort((a, b) => (ordem[a.role] ?? 9) - (ordem[b.role] ?? 9))[0] ?? null;
      // Empresa ativa vazia, ou de uma empresa onde a pessoa não tem mais papel (saiu,
      // foi removida, perfil apagado), mas ela é de outra: ativa uma delas e entra,
      // em vez de cair em "Acesso pendente". Uma tentativa só, sem laço.
      if (!supportRes && !papel && !consertou) {
        const { data: empresas } = await supabase.rpc("minhas_empresas");
        const destino = (empresas ?? [])[0];
        if (destino) {
          const { error } = await supabase.rpc("trocar_empresa", { _org_id: destino.org_id });
          if (!error) return fetchUserData(userId, true);
        }
      }
      setRole(supportRes ? "admin" : (papel?.role as AppRole) ?? null);
      loadedForUserId.current = userId;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        // Mesmo usuário de antes (refresh de token, aba voltando a ficar
        // visível): só atualiza o token, sem recarregar nada visível.
        if (loadedForUserId.current === session.user.id) return;
        setLoading(true);
        // Fora da callback para não segurar o lock interno do Supabase Auth.
        setTimeout(() => { fetchUserData(session.user.id); }, 0);
      } else {
        loadedForUserId.current = null;
        setProfile(null);
        setRole(null);
        setSupport(null);
        setLoading(false);
      }
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchUserData(session.user.id);
      } else {
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{ session, user, profile, role, orgId: support?.orgId ?? profile?.org_id ?? null, support, loading, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};
