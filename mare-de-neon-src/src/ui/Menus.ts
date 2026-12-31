import { Input, ACTION_LABELS, type Action } from "../core/Input";
import type { Settings } from "../core/Settings";
import type { GfxToggles, Quality } from "../core/types";

export interface MenuHandlers {
  onContinue: () => void;
  onNew: () => void;
  onResume: () => void;
  onQuit: () => void;
  onRestartMission: () => void;
  onSaveGame: () => void;
  onQuality: (q: Quality) => void;
  onToggle: (key: keyof GfxToggles, val: boolean) => void;
  onOpenMap: () => void;
  onCloseMap: () => void;
}

const TOGGLE_LABELS: Record<keyof GfxToggles, string> = {
  shadows: "Sombras", bloom: "Brilho (bloom)", reflections: "Reflexos", volumetric: "Luz volumétrica",
  motionBlur: "Desfoque de movimento", particles: "Partículas", rain: "Chuva",
};

const $ = (id: string) => document.getElementById(id)!;

export class Menus {
  private listeningFor: Action | null = null;

  constructor(private input: Input, private settings: Settings, private h: MenuHandlers) {
    this.wire();
    this.buildToggles();
    this.buildKeymap();
    this.buildCredits();
    this.syncQuality();
    this.attachRebind();
  }

  private wire() {
    $("btn-continue").onclick = () => { this.a(); this.h.onContinue(); };
    $("btn-new").onclick = () => { this.a(); this.h.onNew(); };
    $("btn-controls").onclick = () => { this.a(); this.show("controls"); };
    $("btn-credits").onclick = () => { this.a(); this.show("credits"); };

    $("p-resume").onclick = () => { this.a(); this.h.onResume(); };
    $("p-map").onclick = () => { this.a(); this.h.onOpenMap(); };
    $("p-settings").onclick = () => { this.a(); this.show("settings"); };
    $("p-controls").onclick = () => { this.a(); this.show("controls"); };
    $("p-restart").onclick = () => { this.a(); this.h.onRestartMission(); };
    $("p-save").onclick = () => { this.a(); this.h.onSaveGame(); };
    $("p-quit").onclick = () => { this.a(); this.h.onQuit(); };

    $("s-back").onclick = () => { this.a(); this.hide("settings"); if (!$("pause").classList.contains("hidden")) {} };
    $("c-back").onclick = () => { this.a(); this.hide("controls"); };
    $("cr-back").onclick = () => { this.a(); this.hide("credits"); };
    $("map-back").onclick = () => { this.a(); this.h.onCloseMap(); };
    $("r-retry").onclick = () => { this.a(); this.hide("result"); this.h.onRestartMission(); };
    $("r-continue").onclick = () => { this.a(); this.hide("result"); this.h.onResume(); };

    // quality segments (both on start + settings)
    for (const segId of ["quality-seg", "quality-seg2"]) {
      $(segId).querySelectorAll("button").forEach((b) => {
        b.addEventListener("click", () => {
          this.a();
          this.h.onQuality((b as HTMLButtonElement).dataset.q as Quality);
          this.syncQuality();
        });
      });
    }
  }

  private a() { /* click sound hook set by Game */ this.clickSound?.(); }
  clickSound?: () => void;

  syncQuality() {
    for (const segId of ["quality-seg", "quality-seg2"]) {
      $(segId).querySelectorAll("button").forEach((b) => {
        b.classList.toggle("on", (b as HTMLButtonElement).dataset.q === this.settings.quality);
      });
    }
    // refresh toggle checkboxes
    this.refreshToggles();
  }

  private buildToggles() {
    const wrap = $("toggles");
    wrap.innerHTML = "";
    (Object.keys(TOGGLE_LABELS) as (keyof GfxToggles)[]).forEach((k) => {
      const label = document.createElement("label");
      const span = document.createElement("span"); span.textContent = TOGGLE_LABELS[k];
      const inp = document.createElement("input"); inp.type = "checkbox";
      inp.checked = this.settings.toggles[k];
      inp.onchange = () => { this.a(); this.h.onToggle(k, inp.checked); };
      inp.dataset.k = k;
      label.appendChild(span); label.appendChild(inp);
      wrap.appendChild(label);
    });
  }
  private refreshToggles() {
    $("toggles").querySelectorAll("input").forEach((inp) => {
      const k = (inp as HTMLInputElement).dataset.k as keyof GfxToggles;
      (inp as HTMLInputElement).checked = this.settings.toggles[k];
    });
  }

  private buildKeymap() {
    const wrap = $("keymap"); wrap.innerHTML = "";
    (Object.keys(ACTION_LABELS) as Action[]).forEach((a) => {
      const row = document.createElement("div"); row.className = "keyrow";
      const name = document.createElement("span"); name.textContent = ACTION_LABELS[a];
      const cap = document.createElement("span"); cap.className = "kcap";
      cap.textContent = this.prettyKey(this.input.map[a]); cap.dataset.a = a;
      row.appendChild(name); row.appendChild(cap); wrap.appendChild(row);
    });
  }
  private prettyKey(code: string) {
    return code.replace("Key", "").replace("Digit", "").replace("Left", " L").replace("Right", " R")
      .replace("Mouse0", "Mouse E").replace("Mouse2", "Mouse D").replace("Space", "Espaço");
  }
  private attachRebind() {
    $("keymap").addEventListener("click", (e) => {
      const t = e.target as HTMLElement;
      if (!t.classList.contains("kcap")) return;
      $("keymap").querySelectorAll(".kcap").forEach((k) => k.classList.remove("listening"));
      t.classList.add("listening"); t.textContent = "…";
      this.listeningFor = t.dataset.a as Action;
    });
    window.addEventListener("keydown", (e) => {
      if (!this.listeningFor) return;
      e.preventDefault();
      this.input.rebind(this.listeningFor, e.code);
      this.listeningFor = null;
      this.buildKeymap();
    }, true);
  }

  private buildCredits() {
    $("credits-body").innerHTML = `
      <p><b>Maré de Neon</b> — jogo original de ação em mundo aberto. Cidade, personagens,
      veículos, facções, história, interface e sons são criações próprias. Nenhuma marca,
      personagem, mapa, logo, música ou efeito de franquias existentes foi utilizado.</p>
      <h3>Tecnologia</h3>
      <p>TypeScript · Vite · Three.js (WebGL) · Web Audio API · localStorage.</p>
      <h3>Assets</h3>
      <p>Geometria, texturas (cor + <code>normal maps</code>), céu, água e todos os efeitos
      sonoros são <b>gerados por procedimento em tempo de execução</b> — não há arquivos de
      imagem, modelo 3D ou áudio de terceiros embarcados. Por construção, 100% original.</p>
      <h3>Licenças</h3>
      <p>three.js — licença MIT (© three.js authors). Vite — MIT. TypeScript — Apache-2.0.
      Detalhes completos em <code>CREDITS.md</code>.</p>
      <h3>Protagonista</h3>
      <p>Vera Solano — mecânica de barcos que volta a Porto Aurora atrás do irmão desaparecido.</p>
    `;
  }

  // ---------- screen control ----------
  show(id: string) { $(id).classList.remove("hidden"); }
  hide(id: string) { $(id).classList.add("hidden"); }
  hideAll() { ["start", "pause", "settings", "controls", "bigmap", "credits", "result"].forEach((i) => this.hide(i)); }

  showStart(hasSave: boolean) {
    this.hideAll();
    ($("btn-continue") as HTMLButtonElement).disabled = !hasSave;
    this.show("start");
  }
  showPause() { this.show("pause"); }
  hidePause() { this.hide("pause"); }
  showMap() { this.show("bigmap"); }
  hideMap() { this.hide("bigmap"); }
  showResult(ok: boolean, title: string, sub: string) {
    const t = $("result-title"); t.textContent = title;
    t.className = ok ? "ok" : "fail";
    $("result-sub").textContent = sub;
    this.show("result");
  }
}
