import * as THREE from "three";
import type { Player } from "../entities/Player";
import type { Vehicle } from "../entities/Vehicle";
import type { Police } from "../entities/Police";
import type { HUD } from "../ui/HUD";
import type { AudioEngine } from "../audio/Audio";

export interface DialogLine { who: string; text: string; }

export interface MissionContext {
  player: Player;
  police: Police;
  hud: HUD;
  audio: AudioEngine;
  scene: THREE.Scene;
  activeVehicleKey(): string | null;
  activeVehiclePos(): THREE.Vector3 | null;
  spawnMissionVehicle(key: string, x: number, z: number, heading: number, label: string): Vehicle;
  clearMissionVehicles(): void;
  addMoney(n: number): void;
  setTime(h: number): void;
  isNight(): boolean;
  playerPos(): THREE.Vector3;
  giveChoice(a: string, b: string, cb: (choice: 0 | 1) => void): void;
}

export type StepResult = "running" | "done" | "fail";

export interface Step {
  text: string;
  marker?: THREE.Vector3;
  markerColor?: number;
  dialog?: DialogLine[];
  timeLimit?: number; // seconds; fail if exceeded
  failText?: string;
  onEnter?: (ctx: MissionContext) => void;
  check: (ctx: MissionContext, dt: number, elapsed: number) => StepResult;
  onDone?: (ctx: MissionContext) => void;
}

export interface Mission {
  id: number;
  title: string;
  giver: string;
  reward: number;
  start: THREE.Vector3; // where the "!" mission marker lives
  color: number;
  build: (ctx: MissionContext) => Step[];
}

const P = (x: number, z: number) => new THREE.Vector3(x, 0, z);
const near = (a: THREE.Vector3, b: THREE.Vector3, r: number) => a.distanceTo(b) < r;

// ---- helper step builders ----
function goToOnFoot(text: string, pos: THREE.Vector3, r = 4, color = 0x39e7d8, dialog?: DialogLine[]): Step {
  return {
    text, marker: pos, markerColor: color, dialog,
    check: (ctx) => (near(ctx.playerPos(), pos, r) ? "done" : "running"),
  };
}
function enterVehicle(text: string, key: string, color = 0xffb648, dialog?: DialogLine[]): Step {
  return {
    text, markerColor: color, dialog,
    check: (ctx) => (ctx.activeVehicleKey() === key ? "done" : "running"),
  };
}
function driveTo(text: string, pos: THREE.Vector3, r = 7, color = 0x39e7d8, timeLimit?: number, failText?: string, dialog?: DialogLine[]): Step {
  return {
    text, marker: pos, markerColor: color, timeLimit, failText, dialog,
    check: (ctx) => {
      const vp = ctx.activeVehiclePos();
      const p = vp ?? ctx.playerPos();
      return near(p, pos, r) ? "done" : "running";
    },
  };
}

export class MissionSystem {
  missions: Mission[] = [];
  active: Mission | null = null;
  steps: Step[] = [];
  stepIndex = 0;
  private elapsed = 0;
  private beacon: THREE.Mesh;
  private beaconRing: THREE.Mesh;
  marker: THREE.Vector3 | null = null;
  private ctx: MissionContext;
  // dialog
  private dialogQueue: DialogLine[] = [];
  private dialogT = 0;
  onComplete?: (m: Mission) => void;
  onFail?: (m: Mission, reason: string) => void;
  completed = new Set<number>();
  ending: string | null = null;

  constructor(ctx: MissionContext) {
    this.ctx = ctx;
    const g = new THREE.CylinderGeometry(1.2, 1.2, 60, 16, 1, true);
    this.beacon = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x39e7d8, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
    this.beacon.position.y = 30; this.beacon.visible = false;
    ctx.scene.add(this.beacon);
    this.beaconRing = new THREE.Mesh(new THREE.RingGeometry(2.4, 3, 24),
      new THREE.MeshBasicMaterial({ color: 0x39e7d8, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }));
    this.beaconRing.rotation.x = -Math.PI / 2; this.beaconRing.position.y = 0.1; this.beaconRing.visible = false;
    ctx.scene.add(this.beaconRing);
    this.defineMissions();
  }

  // ---------------- mission definitions ----------------
  private defineMissions() {
    const V = "Vera";
    this.missions = [
      {
        id: 0, title: "Primeira Maré", giver: "Dona Lúcia", reward: 250,
        start: P(10, 115), color: 0x39e7d8,
        build: () => [
          { ...goToOnFoot("Vá até sua caminhonete na marina", P(16, 150), 4, 0xffb648, [
            { who: "Dona Lúcia", text: "Vera, que bom que voltou. Porto Aurora mudou desde que o Tomás sumiu." },
            { who: V, text: "Vim atrás de respostas, Dona Lúcia. E da minha irmã." },
            { who: "Dona Lúcia", text: "Pega a Bronco na marina e passa na Oficina Corrente. O Elias tem algo pra te mostrar." },
          ]) },
          enterVehicle("Entre na Serra Bronco (tecla E / botão E)", "bronco", 0xffb648),
          driveTo("Dirija até a Oficina Corrente no centro", P(-18, 20), 8, 0x39e7d8, undefined, undefined, [
            { who: V, text: "A cidade inteira cheira a maresia e neon…" },
          ]),
          {
            text: "Fale com Elias na oficina", marker: P(-18, 20), markerColor: 0x39e7d8,
            dialog: [
              { who: "Elias", text: "Vera! O pessoal do Sindicato Coral anda movimentando carga pela orla à noite." },
              { who: "Elias", text: "O Tomás descobriu algo. Vou te ajudar — mas vai ter gente no seu pé." },
            ],
            onEnter: (ctx) => ctx.addMoney(0),
            check: (ctx, _dt, el) => (el > 5 ? "done" : "running"),
          },
        ],
      },
      {
        id: 1, title: "Perseguição na Orla", giver: "Elias", reward: 500,
        start: P(-18, 20), color: 0xff3ea5,
        build: (ctx) => {
          ctx.spawnMissionVehicle("taipa", -40, 40, 0, "Taipa GT (missão)");
          return [
            enterVehicle("Pegue a Taipa GT", "taipa", 0xff3ea5, [
              { who: "Elias", text: "Leva a Taipa. É rápida. Você vai precisar." },
            ]),
            {
              text: "Fuja da Patrulha e perca o rastro (perca as estrelas)",
              markerColor: 0xff3ea5, timeLimit: 120, failText: "Você foi alcançada.",
              dialog: [{ who: "Elias", text: "A Patrulha te marcou! Corre pela orla e some das vistas!" }],
              onEnter: (ctx2) => ctx2.police.reportCrime(2.2),
              check: (ctx2) => (ctx2.police.heat <= 0 ? "done" : "running"),
            },
          ];
        },
      },
      {
        id: 2, title: "Carga Afundada", giver: "Marina Aurora", reward: 650,
        start: P(10, 118), color: 0x1f8fb5,
        build: (ctx) => {
          ctx.spawnMissionVehicle("corsario", 10, 168, 0, "Corsário 21 (lancha)");
          const buoys = [P(-120, 240), P(60, 320), P(180, 260)];
          const steps: Step[] = [
            enterVehicle("Embarque na lancha Corsário 21", "corsario", 0x1f8fb5, [
              { who: V, text: "Se a carga foi pelo mar, começa pela marina." },
            ]),
          ];
          buoys.forEach((b, i) =>
            steps.push(driveTo(`Alcance a boia ${i + 1} de ${buoys.length}`, b, 12, 0x1f8fb5)));
          steps.push(driveTo("Volte com as provas para a marina", P(10, 165), 12, 0x39e7d8, undefined, undefined, [
            { who: V, text: "Caixas lacradas com o símbolo do Coral. Então é verdade." },
          ]));
          return steps;
        },
      },
      {
        id: 3, title: "Ferro-Velho", giver: "Elias", reward: 700,
        start: P(-18, 20), color: 0xffb648,
        build: (ctx) => {
          ctx.spawnMissionVehicle("bronco", -30, 30, 0, "Serra Bronco");
          return [
            enterVehicle("Pegue uma caminhonete", "bronco", 0xffb648),
            driveTo("Vá até a Zona Industrial Barra Seca", P(180, -40), 10, 0xffb648, undefined, undefined, [
              { who: "Elias", text: "Os galpões da Barra Seca escondem os manifestos de carga." },
            ]),
            goToOnFoot("Recupere os manifestos (a pé)", P(165, -55), 5, 0xffb648),
            {
              text: "Saia da zona industrial com os documentos",
              marker: P(60, 40), markerColor: 0xff3ea5,
              dialog: [{ who: V, text: "Peguei. Agora é sair daqui antes que fechem os portões." }],
              onEnter: (ctx2) => ctx2.police.reportCrime(1.5),
              check: (ctx2) => (near(ctx2.activeVehiclePos() ?? ctx2.playerPos(), P(60, 40), 12) ? "done" : "running"),
            },
          ];
        },
      },
      {
        id: 4, title: "Estrada da Serra", giver: "Elias", reward: 800,
        start: P(140, -120), color: 0x8a6bff,
        build: (ctx) => {
          ctx.spawnMissionVehicle("taipa", 140, -110, 0, "Taipa GT");
          const route = [P(200, -180), P(140, -210), P(20, -200), P(-120, -190), P(-180, -120)];
          const steps: Step[] = [enterVehicle("Pegue o carro esportivo", "taipa", 0x8a6bff, [
            { who: "Elias", text: "Leva isso pro contato na saída da serra. Tempo é tudo." },
          ])];
          route.forEach((r, i) =>
            steps.push(driveTo(`Posto de controle ${i + 1}/${route.length}`, r, 10, 0x8a6bff, 999)));
          steps[1].timeLimit = 110; steps[1].failText = "O contato foi embora. Tempo esgotado.";
          return steps;
        },
      },
      {
        id: 5, title: "Infiltração Noturna", giver: "Vera", reward: 900,
        start: P(150, -40), color: 0x2f8f4a,
        build: () => [
          {
            text: "Chegue a noite (aguarde ou use um carro para esperar)",
            markerColor: 0x2f8f4a,
            dialog: [{ who: V, text: "À noite eles baixam a guarda. É quando eu entro." }],
            onEnter: (ctx) => { if (!ctx.isNight()) ctx.setTime(22); },
            check: (ctx) => (ctx.isNight() ? "done" : "running"),
          },
          goToOnFoot("Infiltre-se no galpão trancado (a pé, sem ser vista)", P(172, -58), 4, 0x2f8f4a, [
            { who: V, text: "Devagar. Se eu for vista agora, a Patrulha fecha tudo." },
          ]),
          {
            text: "Fuja sem levantar mais de 2 estrelas",
            marker: P(60, 40), markerColor: 0x2f8f4a, timeLimit: 90,
            failText: "Procurada demais. A operação foi comprometida.",
            onEnter: (ctx) => ctx.police.reportCrime(0.8),
            check: (ctx) => {
              if (ctx.police.stars > 2) return "fail";
              return near(ctx.playerPos(), P(60, 40), 10) || near(ctx.activeVehiclePos() ?? ctx.playerPos(), P(60, 40), 10) ? "done" : "running";
            },
          },
        ],
      },
      {
        id: 6, title: "Maré Alta", giver: "Vera", reward: 1500,
        start: P(0, 10), color: 0xffffff,
        build: () => [
          {
            text: "Encontre Elias no centro para a decisão final",
            marker: P(0, 10), markerColor: 0xffffff,
            dialog: [
              { who: "Elias", text: "Temos tudo: manifestos, a carga, os nomes. O que fazemos?" },
              { who: V, text: "Duas saídas. E as duas me custam caro." },
            ],
            check: (_ctx, _dt, el) => (el > 6 ? "done" : "running"),
          },
          {
            text: "Escolha o destino das provas",
            markerColor: 0xffffff,
            onEnter: (ctx) => {
              ctx.giveChoice("Entregar aos Fareiros (justiça)", "Queimar tudo e sumir (liberdade)", (choice) => {
                this.ending = choice === 0 ? "justica" : "liberdade";
              });
            },
            check: () => (this.ending ? "done" : "running"),
          },
          {
            text: "Conclua o destino escolhido",
            markerColor: 0xffb648,
            onEnter: (ctx) => {
              if (this.ending === "justica") {
                this.steps[2].marker = P(-210, 100);
                this.steps[2].text = "Leve as provas ao Farol dos Fareiros (orla oeste)";
                ctx.hud.toast("Final A — Justiça: leve as provas ao Farol.");
              } else {
                this.steps[2].marker = P(30, 320);
                this.steps[2].text = "Suma pelo mar com os despojos (boia ao largo)";
                ctx.hud.toast("Final B — Liberdade: fuja pelo mar.");
              }
            },
            check: (ctx) => {
              const m = this.steps[2].marker!;
              const p = ctx.activeVehiclePos() ?? ctx.playerPos();
              return near(p, m, 12) ? "done" : "running";
            },
            onDone: (ctx) => {
              if (this.ending === "justica")
                ctx.hud.toast("Os Fareiros acendem o farol. Porto Aurora respira. Vera ficou — e nunca parou de procurar Tomás.");
              else
                ctx.hud.toast("A maré leva Vera para longe. Rica, livre, e carregando um nome que o mar não devolve.");
            },
          },
        ],
      },
    ];
  }

  // ---------------- lifecycle ----------------
  startMission(id: number) {
    const m = this.missions.find((x) => x.id === id);
    if (!m) return false;
    this.active = m;
    this.ending = null;
    this.ctx.clearMissionVehicles();
    this.steps = m.build(this.ctx);
    this.stepIndex = 0;
    this.elapsed = 0;
    this.enterStep();
    this.ctx.hud.toast(`Missão: ${m.title}`);
    return true;
  }

  private enterStep() {
    const s = this.steps[this.stepIndex];
    if (!s) return;
    this.elapsed = 0;
    this.ctx.hud.setObjective(s.text);
    this.marker = s.marker ?? null;
    s.onEnter?.(this.ctx);
    if (s.dialog) { this.dialogQueue = [...s.dialog]; this.dialogT = 0; this.advanceDialog(); }
  }

  private advanceDialog() {
    const line = this.dialogQueue.shift();
    if (line) { this.ctx.hud.dialog(line.who, line.text); this.dialogT = 3.6; }
    else { this.ctx.hud.dialog(null, ""); }
  }

  skipDialog() { if (this.dialogQueue.length) this.advanceDialog(); else this.ctx.hud.dialog(null, ""); }

  restart() { if (this.active) this.startMission(this.active.id); }

  fail(reason: string) {
    const m = this.active;
    this.active = null; this.marker = null;
    this.ctx.hud.setObjective("—");
    this.ctx.clearMissionVehicles();
    if (m) this.onFail?.(m, reason);
  }

  private complete() {
    const m = this.active!;
    this.completed.add(m.id);
    this.ctx.addMoney(m.reward);
    this.active = null; this.marker = null;
    this.ctx.hud.setObjective("—");
    this.ctx.clearMissionVehicles();
    this.onComplete?.(m);
  }

  update(dt: number) {
    // dialog advance
    if (this.dialogQueue.length || this.dialogT > 0) {
      this.dialogT -= dt;
      if (this.dialogT <= 0 && this.dialogQueue.length) this.advanceDialog();
      else if (this.dialogT <= 0) this.ctx.hud.dialog(null, "");
    }

    // beacon
    if (this.marker) {
      this.beacon.visible = true; this.beaconRing.visible = true;
      this.beacon.position.set(this.marker.x, 30, this.marker.z);
      this.beaconRing.position.set(this.marker.x, 0.1, this.marker.z);
      const c = this.steps[this.stepIndex]?.markerColor ?? 0x39e7d8;
      (this.beacon.material as THREE.MeshBasicMaterial).color.set(c);
      (this.beaconRing.material as THREE.MeshBasicMaterial).color.set(c);
      this.beaconRing.scale.setScalar(1 + Math.sin(performance.now() * 0.004) * 0.12);
    } else {
      this.beacon.visible = false; this.beaconRing.visible = false;
    }

    if (!this.active) return;
    const s = this.steps[this.stepIndex];
    if (!s) return;
    this.elapsed += dt;

    if (s.timeLimit && this.elapsed > s.timeLimit) {
      this.fail(s.failText ?? "Tempo esgotado.");
      return;
    }
    const r = s.check(this.ctx, dt, this.elapsed);
    if (r === "fail") { this.fail(s.failText ?? "Missão falhou."); return; }
    if (r === "done") {
      s.onDone?.(this.ctx);
      this.ctx.audio.ui();
      this.stepIndex++;
      if (this.stepIndex >= this.steps.length) this.complete();
      else this.enterStep();
    }
  }

  // time remaining for HUD
  timeLeft(): number | null {
    const s = this.steps[this.stepIndex];
    if (this.active && s?.timeLimit && s.timeLimit < 900) return Math.max(0, s.timeLimit - this.elapsed);
    return null;
  }
}
