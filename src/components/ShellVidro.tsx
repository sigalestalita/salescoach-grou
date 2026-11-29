import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { CircleHelp, LogOut, Palette, PanelLeftClose, PanelLeftOpen, Search } from "lucide-react";
import markWhite from "@/assets/salescoach-mark-white.png";
import { useAuth } from "@/contexts/AuthContext";
import { useBranding } from "@/contexts/BrandingContext";
import { useHub } from "@/components/hub/HubContext";
import { EmpresaSwitcher } from "@/components/EmpresaSwitcher";
import { ROLE_LABELS, useNavegacao, type NavItem, type TabKey } from "@/components/navegacao";
import { trocarVisual } from "@/lib/visual";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/**
 * Moldura do visual novo (em teste): vidro nas cores do Sales Coach.
 *
 * Barra superior em pílula (marca, pergunta ao assistente, atalhos e conta),
 * o conteúdo num palco de vidro grande e dois menus flutuantes: o lateral,
 * que minimizado é uma coluna só de ícones encostada no palco e aberto vira um
 * painel com nomes e grupos; e o inferior, com os itens da frente atual (Vendas
 * ou Gestão) e um indicador que desliza até o item ativo. No celular o lateral
 * some e o inferior fica fixo embaixo.
 */

const CHAVE_MENU = "sc-visual-menu";

const CURTO: Record<string, string> = {
  "/": "Início",
  "/visao-geral": "Visão geral",
  "/agendas": "Agendas",
  "/conhecimento": "Conhecimento",
  "/argumentos": "Argumentos",
  "/treino": "Treino",
  "/extensao": "Extensão",
  "/equipe": "Equipe",
  "/configuracoes": "Configurações",
  "/plataforma": "Empresas",
};

/** O que a pílula do assistente sugere em cada tela. */
const PERGUNTA: [string, string][] = [
  ["/visao-geral", "Como está o desempenho do time este mês?"],
  ["/agendas", "Quais reuniões da semana estão quentes?"],
  ["/conhecimento", "O que o assistente já sabe dos nossos produtos?"],
  ["/argumentos", "Como respondo a “está caro”?"],
  ["/treino", "Que objeção eu deveria treinar hoje?"],
  ["/equipe", "Quem do time precisa de atenção?"],
];

function pergunta(pathname: string) {
  return PERGUNTA.find(([rota]) => pathname.startsWith(rota))?.[1] ?? "O que precisa da minha atenção hoje?";
}

/** Indicador que desliza até o item ativo de um menu. */
function useIndicador(chave: string) {
  const nav = useRef<HTMLElement>(null);
  const marca = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const container = nav.current;
    const indicador = marca.current;
    if (!container || !indicador) return;
    const ajustar = () => {
      const atual = container.querySelector<HTMLElement>('[aria-current="page"]');
      if (!atual) { indicador.dataset.pronto = "false"; return; }
      indicador.style.width = `${atual.offsetWidth}px`;
      indicador.style.height = `${atual.offsetHeight}px`;
      indicador.style.transform = `translate(${atual.offsetLeft}px, ${atual.offsetTop}px)`;
      indicador.dataset.pronto = "true";
    };
    const observador = new ResizeObserver(ajustar);
    observador.observe(container);
    container.querySelectorAll("a").forEach((a) => observador.observe(a));
    ajustar();
    return () => observador.disconnect();
  }, [chave]);
  return { nav, marca };
}

function Contador({ n }: { n: number }) {
  if (!n) return null;
  return <span className="vg-contador" aria-label={`${n} em processamento`}>{n}</span>;
}

export function ShellVidro({ children, faixas }: { children: ReactNode; faixas?: ReactNode }) {
  const location = useLocation();
  const { profile, role, signOut } = useAuth();
  const { branding } = useBranding();
  const { openHub } = useHub();
  const { tabs, tabOfRoute, isActive, processing } = useNavegacao();
  const palco = useRef<HTMLDivElement>(null);

  const [aberto, setAberto] = useState(() => {
    try { return localStorage.getItem(CHAVE_MENU) === "aberto"; } catch { return false; }
  });
  const alternarMenu = () => {
    setAberto((v) => {
      try { localStorage.setItem(CHAVE_MENU, v ? "fechado" : "aberto"); } catch { /* sem armazenamento */ }
      return !v;
    });
  };

  // Frente do menu inferior: a da rota; fora dela, a última escolhida.
  const [frente, setFrente] = useState<TabKey>(tabOfRoute ?? "vendas");
  useEffect(() => { if (tabOfRoute) setFrente(tabOfRoute); }, [tabOfRoute]);
  const atual = tabs.find((t) => t.key === frente) ?? tabs[0];
  const outra = tabs.find((t) => t.key !== atual?.key);
  const itensFrente = atual?.groups.flatMap((g) => g.items) ?? [];

  // Tela nova começa do topo do palco.
  useEffect(() => { palco.current?.scrollTo({ top: 0 }); }, [location.pathname]);

  const lateral = useIndicador(`${location.pathname}|${aberto}|${tabs.length}`);
  const inferior = useIndicador(`${location.pathname}|${frente}|${tabs.length}`);

  const iniciais = (profile?.full_name ?? "").split(" ").filter(Boolean).slice(0, 2)
    .map((p) => p[0]?.toUpperCase()).join("") || "U";
  const contagem = (item: NavItem) => (item.badge === "processing" ? processing : 0);

  return (
    <div className="vg-app">
      <div className="vg-fundo" aria-hidden="true" />
      <div className="vg-surround" data-menu={aberto ? "aberto" : "fechado"}>
        <header className="vg-top">
          <div className="vg-brand">
            <span className="vg-logo" aria-hidden="true">
              <img src={branding.logo_url ?? markWhite} alt="" />
            </span>
            <div className="min-w-0">
              <strong>{branding.product_name}</strong>
              <small>{branding.org_name && branding.org_name !== branding.product_name ? branding.org_name : "Inteligência comercial"}</small>
            </div>
          </div>

          <button type="button" className="vg-ask" onClick={() => openHub("assistente")} aria-label="Perguntar ao assistente">
            <span className="vg-orb" aria-hidden="true" />
            <span className="vg-prompt" key={location.pathname}>{pergunta(location.pathname)}</span>
            <Search className="vg-ask-search" aria-hidden="true" />
          </button>

          <div className="vg-top-actions">
            <button type="button" className="vg-icon-button" title="Ajuda desta tela" aria-label="Ajuda" onClick={() => openHub("ajuda")}>
              <CircleHelp />
            </button>
            <button type="button" className="vg-icon-button" title="Voltar ao visual atual" aria-label="Voltar ao visual atual" onClick={() => trocarVisual("classico")}>
              <Palette />
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" className="vg-icon-button vg-conta" aria-label="Sua conta">{iniciais}</button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="leading-tight">
                  <div className="truncate">{profile?.full_name || "Usuário"}</div>
                  <div className="mt-0.5 text-xs font-normal text-muted-foreground">{role ? ROLE_LABELS[role] : ""}</div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => trocarVisual("classico")}>
                  <Palette className="mr-2 h-4 w-4" /> Voltar ao visual atual
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => signOut()}>
                  <LogOut className="mr-2 h-4 w-4" /> Sair
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <div className="vg-stage-wrap">
          {aberto ? (
            <aside className="vg-menu" aria-label="Menu">
              <div className="vg-menu-head">
                <span>Menu</span>
                <button type="button" className="vg-icon-button vg-icon-sm" onClick={alternarMenu} title="Minimizar o menu" aria-label="Minimizar o menu">
                  <PanelLeftClose />
                </button>
              </div>
              <EmpresaSwitcher />
              <nav ref={lateral.nav} className="vg-menu-nav" aria-label="Telas">
                <span ref={lateral.marca} className="vg-indicador" aria-hidden="true" />
                {tabs.map((tab) => (
                  <div key={tab.key} className="vg-menu-frente">
                    {tabs.length > 1 && <div className="vg-menu-frente-nome">{tab.label}</div>}
                    {tab.groups.map((group) => (
                      <div key={group.label} className="vg-menu-grupo">
                        <div className="vg-menu-grupo-nome">{group.label}</div>
                        {group.items.map((item) => (
                          <Link key={item.url} to={item.url}
                            aria-current={isActive(item.url) ? "page" : undefined}
                            data-tour={`nav-${item.url === "/" ? "inicio" : item.url.slice(1)}`}>
                            <item.icon aria-hidden="true" />
                            <span className="flex-1 truncate">{item.title}</span>
                            <Contador n={contagem(item)} />
                          </Link>
                        ))}
                      </div>
                    ))}
                  </div>
                ))}
              </nav>
            </aside>
          ) : (
            <nav ref={lateral.nav} className="vg-dock vg-dock-side" aria-label="Atalhos">
              <span ref={lateral.marca} className="vg-indicador" aria-hidden="true" />
              <button type="button" className="vg-dock-toggle" onClick={alternarMenu} aria-label="Abrir o menu">
                <PanelLeftOpen aria-hidden="true" />
                <span className="vg-dock-tip" aria-hidden="true">Abrir o menu</span>
              </button>
              {tabs.map((tab, i) => (
                <div key={tab.key} className="contents">
                  {i > 0 && <i className="vg-dock-divisor" aria-hidden="true" />}
                  {tab.groups.flatMap((g) => g.items).map((item) => (
                    <Link key={item.url} to={item.url} aria-label={item.title}
                      aria-current={isActive(item.url) ? "page" : undefined}
                      data-tour={`nav-${item.url === "/" ? "inicio" : item.url.slice(1)}`}>
                      <item.icon aria-hidden="true" />
                      {contagem(item) > 0 && <i className="vg-ponto" aria-hidden="true" />}
                      <span className="vg-dock-tip" aria-hidden="true">{item.title}</span>
                    </Link>
                  ))}
                </div>
              ))}
            </nav>
          )}

          <main className="vg-stage">
            <div className="vg-stage-scroll" ref={palco}>
              {faixas && <div className="vg-faixas">{faixas}</div>}
              <div className="vg-conteudo" key={location.pathname}>{children}</div>
            </div>
          </main>

          <nav ref={inferior.nav} className="vg-dock vg-dock-bottom" aria-label={atual ? `Telas de ${atual.label}` : "Telas"}>
            <span ref={inferior.marca} className="vg-indicador" aria-hidden="true" />
            {itensFrente.map((item) => (
              <Link key={item.url} to={item.url}
                aria-current={isActive(item.url) ? "page" : undefined}>
                <item.icon aria-hidden="true" />
                <span>{CURTO[item.url] ?? item.title}</span>
                <Contador n={contagem(item)} />
              </Link>
            ))}
            {outra && (
              <button type="button" className="vg-dock-frente" onClick={() => setFrente(outra.key)}>
                <span>{outra.label}</span>
              </button>
            )}
          </nav>
        </div>
      </div>
    </div>
  );
}
