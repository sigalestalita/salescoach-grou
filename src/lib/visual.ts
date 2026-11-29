import { useSyncExternalStore } from "react";

/**
 * Visual da interface. "minimal" é o visual novo, em teste: vidro nas cores do
 * Sales Coach, fonte Manrope, menus flutuantes (src/components/ShellVidro.tsx). Fica guardado
 * no navegador de cada pessoa; ?visual=minimal ou ?visual=classico no endereço
 * liga ou desliga (dá para mandar o link para alguém testar).
 */
export type Visual = "classico" | "minimal";

const CHAVE = "sc-visual";
const EVENTO = "sc-visual";
const FONTE = "https://fonts.googleapis.com/css2?family=Manrope:wght@400..800&display=swap";

let atual: Visual = "classico";

export function lerVisual(): Visual {
  try {
    const pedido = new URLSearchParams(window.location.search).get("visual");
    if (pedido === "minimal" || pedido === "classico") {
      localStorage.setItem(CHAVE, pedido);
      return pedido;
    }
    return localStorage.getItem(CHAVE) === "minimal" ? "minimal" : "classico";
  } catch {
    return "classico";
  }
}

export function aplicarVisual(v: Visual) {
  atual = v;
  const html = document.documentElement;
  html.classList.toggle("visual-minimal", v === "minimal");
  // A Manrope só carrega para quem está no visual novo.
  if (v === "minimal" && !document.getElementById("fonte-visual-minimal")) {
    const link = document.createElement("link");
    link.id = "fonte-visual-minimal";
    link.rel = "stylesheet";
    link.href = FONTE;
    document.head.appendChild(link);
  }
}

export function trocarVisual(v: Visual) {
  try { localStorage.setItem(CHAVE, v); } catch { /* sem armazenamento: vale até recarregar */ }
  aplicarVisual(v);
  window.dispatchEvent(new Event(EVENTO));
}

function assinar(cb: () => void) {
  window.addEventListener(EVENTO, cb);
  return () => window.removeEventListener(EVENTO, cb);
}

export function useVisual(): Visual {
  return useSyncExternalStore(assinar, () => atual, () => "classico");
}
