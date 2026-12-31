import * as THREE from "three";
import { Graphics } from "./Graphics";
import { Settings } from "./Settings";
import { Input } from "./Input";
import { defaultSave, loadSave, writeSave, hasSave, clearSave, PROTAGONIST } from "./Save";
import type { SaveData, GfxToggles, Quality } from "./types";
import { CollisionWorld } from "../world/Collision";
import { City } from "../world/City";
import { DayNight } from "../world/DayNight";
import { Weather } from "../world/Weather";
import { Player } from "../entities/Player";
import { Vehicle, FLEET } from "../entities/Vehicle";
import { Traffic } from "../entities/Traffic";
import { Police } from "../entities/Police";
import { ThirdPersonCamera } from "../camera/ThirdPersonCamera";
import { MissionSystem, type MissionContext } from "../missions/MissionSystem";
import { HUD } from "../ui/HUD";
import { Menus } from "../ui/Menus";
import { AudioEngine } from "../audio/Audio";

type State = "menu" | "play" | "pause" | "map" | "photo" | "result";

interface Interactable {
  kind: "vehicle" | "workshop" | "pickup";
  pos: THREE.Vector3;
  radius: number;
  label: string;
  vehicle?: Vehicle;
  data?: any;
}

export class Game {
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(62, 1, 0.3, 2000);
  private gfx: Graphics;
  private settings = new Settings();
  private input: Input;
  private col = new CollisionWorld();
  private city: City;
  private day: DayNight;
  private weather: Weather;
  private player: Player;
  private tpc: ThirdPersonCamera;
  private traffic: Traffic;
  private police: Police;
  private missions!: MissionSystem;
  private hud: HUD;
  private menus: Menus;
  private audio = new AudioEngine();

  private state: State = "menu";
  private save: SaveData = defaultSave();
  private clock = new THREE.Clock();
  private vehicles: Vehicle[] = []; // all world vehicles (parked + mission)
  private missionVehicles: Vehicle[] = [];
  private interactables: Interactable[] = [];
  private inVehicle: Vehicle | null = null;
  private lastLookTime = 0;
  private crimeCooldown = 0;
  private nightState = false;
  private missionGiver = new THREE.Group();
  private giverMarker!: THREE.Mesh;
  private autosaveT = 0;
  private respawning = false;

  constructor(private canvas: HTMLCanvasElement) {
    this.input = new Input(canvas);
    this.gfx = new Graphics(canvas, this.scene, this.camera, this.settings);
    this.city = new City(this.scene, this.col, this.gfx.envMap);
    this.city.build();
    this.day = new DayNight(this.scene);
    this.weather = new Weather(this.scene);
    this.player = new Player(this.col);
    this.scene.add(this.player.group);
    this.tpc = new ThirdPersonCamera(this.camera, this.col);
    this.traffic = new Traffic(this.scene, this.city, this.col);
    this.police = new Police(this.scene, this.col, this.city, this.gfx.envMap);
    this.police.onBusted = () => this.onBusted();
    this.hud = new HUD(this.city);

    // mission giver marker
    this.giverMarker = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 0.9, 40, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffb648, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false })
    );
    this.giverMarker.position.y = 20;
    this.missionGiver.add(this.giverMarker);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.1, 20),
      new THREE.MeshBasicMaterial({ color: 0xffb648, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.12;
    this.missionGiver.add(ring);
    this.missionGiver.visible = false;
    this.scene.add(this.missionGiver);

    // mission context
    const ctx: MissionContext = {
      player: this.player, police: this.police, hud: this.hud, audio: this.audio, scene: this.scene,
      activeVehicleKey: () => this.inVehicle?.key ?? null,
      activeVehiclePos: () => this.inVehicle?.pos ?? null,
      spawnMissionVehicle: (key, x, z, h, label) => this.spawnMissionVehicle(key, x, z, h, label),
      clearMissionVehicles: () => this.clearMissionVehicles(),
      addMoney: (n) => this.addMoney(n),
      setTime: (h) => this.day.setTime(h),
      isNight: () => this.day.isNight,
      playerPos: () => this.player.pos,
      giveChoice: (a, b, cb) => this.giveChoice(a, b, cb),
    };
    this.missions = new MissionSystem(ctx);
    this.missions.onComplete = (m) => {
      this.save.missionIndex = Math.min(this.missions.missions.length, m.id + 1);
      this.save.stats.missionsDone++;
      this.audio.success();
      this.writeNow();
      this.state = "result";
      this.input.setEnabled(true);
      this.menus.showResult(true, "Missão concluída", `${m.title} — recompensa AU$ ${m.reward.toLocaleString("pt-BR")}. ${this.missions.ending ? "Fim de linha." : "Procure o próximo marcador."}`);
      this.input.exitPointerLock();
    };
    this.missions.onFail = (m, reason) => {
      this.audio.fail();
      this.state = "result";
      this.menus.showResult(false, "Missão falhou", `${m.title} — ${reason}`);
      this.input.exitPointerLock();
    };

    this.menus = new Menus(this.input, this.settings, {
      onContinue: () => this.beginGame(false),
      onNew: () => this.beginGame(true),
      onResume: () => this.resume(),
      onQuit: () => this.toMenu(),
      onRestartMission: () => { this.menus.hideAll(); this.resume(); this.missions.restart(); },
      onSaveGame: () => { this.writeNow(); this.hud.toast("Jogo salvo."); },
      onQuality: (q) => this.applyQuality(q),
      onToggle: (k, v) => this.applyToggle(k, v),
      onOpenMap: () => this.openMap(),
      onCloseMap: () => this.closeMap(),
    });
    this.menus.clickSound = () => { this.audio.init(); this.audio.resume(); this.audio.ui(); };

    this.setupWorldVehicles();
    this.setupPickups();

    this.menus.showStart(hasSave());
    this.canvas.addEventListener("click", () => {
      if (this.state === "play") this.input.requestPointerLock();
    });

    // QA-only hooks, enabled with ?debug in the URL (never in normal play)
    if (location.search.includes("debug")) {
      (window as any).MN = {
        setTime: (h: number) => this.day.setTime(h),
        wanted: (n: number) => this.police.reportCrime(n),
        teleport: (x: number, z: number) => this.player.teleport(x, z, 0),
        enterNearest: () => this.handleEnterExit(),
        rain: (on: boolean) => this.toggleRain(on),
        startMission: (id: number) => this.missions.startMission(id),
        state: () => ({ stars: this.police.stars, inVehicle: this.inVehicle?.cfg.name ?? null, obj: this.missions.steps[this.missions.stepIndex]?.text ?? null, money: this.save.money }),
      };
    }

    this.loop();
  }

  // ---------------- setup ----------------
  private setupWorldVehicles() {
    const spawns: [string, number, number, number][] = [
      ["bronco", 16, 150, 0],
      ["zip", -60, 95, Math.PI / 2],
      ["corrente", 70, 45, 0],
      ["vento", -20, 60, 0],
      ["taipa", -100, -35, Math.PI],
      ["zip", 120, 45, 0],
      ["corrente", -150, -115, Math.PI / 2],
    ];
    for (const [k, x, z, h] of spawns) {
      const v = new Vehicle(k, this.col, this.gfx.envMap);
      (v as any).key = k;
      v.place(x, z, h);
      this.scene.add(v.group);
      this.vehicles.push(v);
      this.interactables.push({ kind: "vehicle", pos: v.pos, radius: 3, label: FLEET[k].name, vehicle: v });
    }
    // workshop (Oficina Corrente) interactable
    this.interactables.push({ kind: "workshop", pos: new THREE.Vector3(-18, 0, 20), radius: 6, label: "Oficina Corrente" });
  }

  private setupPickups() {
    const positions: [number, number][] = [
      [40, 20], [-40, 10], [0, 60], [90, -20], [-90, -30], [150, 60], [-160, 40],
      [20, -80], [-60, -120], [120, -120], [200, -40], [-30, 95], [60, 95], [-120, 95],
    ];
    for (const [x, z] of positions) {
      const coin = new THREE.Mesh(
        new THREE.TorusGeometry(0.5, 0.18, 8, 16),
        new THREE.MeshStandardMaterial({ color: 0xffb648, emissive: 0xffb648, emissiveIntensity: 0.8, metalness: 0.8, roughness: 0.3 })
      );
      coin.position.set(x, 1.2, z); coin.rotation.x = Math.PI / 2;
      this.scene.add(coin);
      this.interactables.push({ kind: "pickup", pos: new THREE.Vector3(x, 1.2, z), radius: 2, label: "AU$", data: { mesh: coin, value: 75, alive: true } });
    }
  }

  // ---------------- game flow ----------------
  private beginGame(fresh: boolean) {
    this.audio.init(); this.audio.resume();
    const loaded = fresh ? null : loadSave();
    this.save = loaded ?? defaultSave();
    if (fresh) clearSave();
    this.applyQuality(this.save.quality);
    for (const k of Object.keys(this.save.toggles) as (keyof GfxToggles)[]) this.applyToggle(k, this.save.toggles[k], false);
    this.menus.syncQuality();

    this.addMoney(0);
    this.hud.setMoney(this.save.money);
    this.day.setTime(this.save.timeOfDay);
    this.player.teleport(this.save.posX, this.save.posZ, 0);
    this.player.health = 100; this.player.stamina = 100;
    this.police.clearWanted();
    this.exitVehicleImmediate();

    // traffic spawn once
    if (this.traffic.peds.length === 0)
      this.traffic.spawn(this.settings.preset.pedestrianCount, this.settings.preset.trafficCount);

    this.missions.completed = new Set(this.save.completed);
    this.menus.hideAll();
    document.getElementById("hud")!.classList.remove("hidden");
    if (this.input.isTouch) document.getElementById("touch")!.classList.remove("hidden");
    this.state = "play";
    this.input.setEnabled(true);
    this.input.requestPointerLock();
    this.hud.toast(`Bem-vinda a Porto Aurora, ${PROTAGONIST.split(" ")[0]}.`, 3500);
  }

  private toMenu() {
    this.writeNow();
    this.state = "menu";
    this.input.exitPointerLock();
    document.getElementById("hud")!.classList.add("hidden");
    document.getElementById("touch")!.classList.add("hidden");
    this.menus.showStart(true);
  }

  private resume() {
    this.menus.hideAll();
    this.state = "play";
    this.input.setEnabled(true);
    this.input.requestPointerLock();
  }

  private pause() {
    this.state = "pause";
    this.input.exitPointerLock();
    this.menus.showPause();
  }

  private openMap() {
    this.menus.hideAll();
    this.hud.drawBigMap(this.inVehicle?.pos ?? this.player.pos, this.player.facing);
    this.menus.showMap();
    this.state = "map";
    this.input.exitPointerLock();
  }
  private closeMap() { this.resume(); }

  private giveChoice(a: string, b: string, cb: (c: 0 | 1) => void) {
    // present as a result-like modal using the pause panel quickly
    this.hud.toast(`Decisão: 1) ${a}  ·  2) ${b}  (aperte 1 ou 2)`, 6000);
    const handler = (e: KeyboardEvent) => {
      if (e.key === "1") { cb(0); window.removeEventListener("keydown", handler); }
      else if (e.key === "2") { cb(1); window.removeEventListener("keydown", handler); }
    };
    window.addEventListener("keydown", handler);
    // touch fallback: show two temporary buttons
    if (this.input.isTouch) this.showChoiceButtons(a, b, cb, handler);
  }
  private showChoiceButtons(a: string, b: string, cb: (c: 0 | 1) => void, kh: (e: KeyboardEvent) => void) {
    const wrap = document.createElement("div");
    wrap.style.cssText = "position:fixed;left:50%;bottom:30%;transform:translateX(-50%);z-index:40;display:flex;gap:10px;pointer-events:auto";
    const mk = (t: string, c: 0 | 1) => {
      const btn = document.createElement("button"); btn.className = "btn primary"; btn.textContent = t;
      btn.onclick = () => { cb(c); window.removeEventListener("keydown", kh); wrap.remove(); };
      return btn;
    };
    wrap.appendChild(mk(a, 0)); wrap.appendChild(mk(b, 1));
    document.body.appendChild(wrap);
  }

  // ---------------- money / save ----------------
  private addMoney(n: number) {
    this.save.money = Math.max(0, this.save.money + n);
    this.hud.setMoney(this.save.money);
    if (n > 0) this.audio.pickup();
  }

  private writeNow() {
    this.save.posX = this.player.pos.x;
    this.save.posZ = this.player.pos.z;
    this.save.timeOfDay = this.day.time;
    this.save.quality = this.settings.quality;
    this.save.toggles = { ...this.settings.toggles };
    this.save.completed = [...this.missions.completed];
    this.save.missionIndex = this.missions.missions.find((m) => !this.missions.completed.has(m.id))?.id ?? this.missions.missions.length;
    writeSave(this.save);
  }

  // ---------------- graphics settings ----------------
  private applyQuality(q: Quality) {
    this.settings.applyQuality(q);
    this.gfx.applyQuality();
    this.day.sun.shadow.mapSize.set(this.settings.preset.shadowMapSize, this.settings.preset.shadowMapSize);
    this.day.sun.shadow.map?.dispose(); this.day.sun.shadow.map = null as any;
    (this.scene.fog as THREE.Fog).far = this.settings.preset.drawDistance;
    this.weather.setEnabled(this.settings.toggles.particles || this.settings.toggles.rain);
    this.save.quality = q;
  }
  private applyToggle(k: keyof GfxToggles, v: boolean, save = true) {
    this.settings.toggles[k] = v;
    this.gfx.applyToggles(this.settings.toggles);
    if (k === "rain") { this.weather.setRain(v && this.weatherRain); this.audio.setRain(v && this.weatherRain); }
    if (k === "particles") this.weather.setEnabled(v || this.settings.toggles.rain);
    if (k === "shadows") this.day.sun.castShadow = v;
    if (save) this.save.toggles[k] = v;
  }

  private weatherRain = false;
  private toggleRain(on: boolean) {
    this.weatherRain = on;
    const allow = this.settings.toggles.rain;
    this.weather.setRain(on && allow);
    this.audio.setRain(on && allow);
    this.hud.toast(on ? "Chuva chegando sobre Porto Aurora." : "A chuva passou.");
  }

  // ---------------- vehicles ----------------
  private spawnMissionVehicle(key: string, x: number, z: number, h: number, label: string): Vehicle {
    const v = new Vehicle(key, this.col, this.gfx.envMap);
    (v as any).key = key;
    v.place(x, z, h);
    this.scene.add(v.group);
    this.missionVehicles.push(v);
    this.vehicles.push(v);
    this.interactables.push({ kind: "vehicle", pos: v.pos, radius: 3.2, label, vehicle: v });
    return v;
  }
  private clearMissionVehicles() {
    for (const v of this.missionVehicles) {
      this.scene.remove(v.group);
      const i = this.vehicles.indexOf(v); if (i >= 0) this.vehicles.splice(i, 1);
      this.interactables = this.interactables.filter((it) => it.vehicle !== v);
      if (this.inVehicle === v) this.exitVehicleImmediate();
    }
    this.missionVehicles = [];
  }

  private enterVehicle(v: Vehicle) {
    this.inVehicle = v;
    this.player.setVisible(false);
    this.hud.showVehicle(v.cfg.name);
    this.audio.startEngine();
    this.tpc.setDistance(v.cfg.isBoat ? 12 : 9);
  }
  private exitVehicle() {
    if (!this.inVehicle) return;
    const v = this.inVehicle;
    const p = v.exitPoint();
    if (this.city.isWater(p.x, p.z) && !v.cfg.isBoat) { /* stay */ }
    this.player.teleport(p.x, p.z, v.heading);
    this.player.setVisible(true);
    this.hud.hideVehicle();
    this.audio.stopEngine();
    this.inVehicle = null;
    this.tpc.setDistance(7);
  }
  private exitVehicleImmediate() {
    if (this.inVehicle) { this.player.setVisible(true); this.hud.hideVehicle(); this.audio.stopEngine(); }
    this.inVehicle = null;
  }

  // ---------------- busted / wasted ----------------
  private onBusted() {
    if (this.respawning) return;
    this.respawning = true;
    this.save.stats.busted++;
    this.hud.toast("DETIDA! A Patrulha te pegou.");
    this.audio.fail();
    const fine = Math.min(this.save.money, 200);
    setTimeout(() => {
      this.addMoney(-fine);
      this.police.clearWanted(); this.police.resetBust();
      this.exitVehicleImmediate();
      this.player.teleport(16, 150, 0);
      this.player.health = 100;
      if (this.missions.active) this.missions.fail("Você foi detida.");
      this.respawning = false;
    }, 1400);
  }
  private onWasted() {
    if (this.respawning) return;
    this.respawning = true;
    this.hud.toast("NOCAUTE! Vera precisa se recuperar.");
    this.audio.fail();
    setTimeout(() => {
      this.addMoney(-Math.min(this.save.money, 120));
      this.police.clearWanted();
      this.exitVehicleImmediate();
      this.player.teleport(16, 150, 0);
      this.player.health = 100; this.player.stamina = 100;
      if (this.missions.active) this.missions.fail("Vera foi nocauteada.");
      this.respawning = false;
    }, 1400);
  }

  // ---------------- main loop ----------------
  private loop = () => {
    requestAnimationFrame(this.loop);
    let dt = this.clock.getDelta();
    if (dt > 0.05) dt = 0.05; // clamp spikes

    if (this.state === "play") this.updatePlay(dt);
    else {
      // keyboard toggles still work from pause/map so the keys that opened them close them
      if (this.state === "pause" && this.input.pressed("pause")) this.resume();
      else if (this.state === "map" && (this.input.pressed("map") || this.input.pressed("pause"))) this.closeMap();
      // still render world softly when paused/map/result
      this.day.update(0, true);
    }

    this.hud.tick(dt);
    this.gfx.render();
    this.input.endFrame();
  };

  private updatePlay(dt: number) {
    // ---- global keys ----
    if (this.input.pressed("pause")) { this.pause(); return; }
    if (this.input.pressed("map")) { this.openMap(); return; }
    if (this.input.pressed("fullscreen")) this.toggleFullscreen();
    if (this.input.pressed("photo")) { this.enterPhoto(); return; }
    if (this.input.pressed("objectives")) {
      this.hud.toast(this.missions.active ? this.missions.steps[this.missions.stepIndex]?.text ?? "—" : "Sem missão ativa. Siga o marcador âmbar.");
    }

    // ---- camera look ----
    const look = this.input.consumeLook();
    if (Math.abs(look.x) + Math.abs(look.y) > 0.1) this.lastLookTime = performance.now();
    this.tpc.addLook(look.x, look.y);

    // ---- control player or vehicle ----
    const mv = this.input.moveVector();
    if (this.inVehicle) {
      const v = this.inVehicle;
      const onWater = this.city.isWater(v.pos.x, v.pos.z);
      const brake = this.input.held("jump");
      v.update(dt, mv.y, mv.x, brake, onWater, this.police.heat > 0);
      // camera auto-align behind car when not looking
      if (performance.now() - this.lastLookTime > 900) {
        let d = v.heading - this.tpc.yaw;
        while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
        this.tpc.yaw += d * Math.min(1, dt * 2.5);
      }
      this.tpc.update(dt, v.pos, v.cfg.isBoat ? 2.4 : 1.6);
      this.hud.setSpeed(v.kmh, v.cfg.maxSpeed * 3.6);
      // engine audio
      this.audio.updateEngine(Math.min(1, Math.abs(v.speed) / v.cfg.maxSpeed), Math.abs(mv.y));
      // tyre spray / skid particles
      if (v.skidding || (onWater && Math.abs(v.speed) > 4)) {
        if (this.settings.toggles.particles) {
          const c = onWater ? new THREE.Color(0xbfe8ff) : new THREE.Color(0x888888);
          this.weather.emit(v.pos.x, 0.3, v.pos.z, c, 2, 3, 2, onWater ? 1.6 : 0.8);
        }
        if (Math.random() < 0.3) this.audio.skid();
      }
      // crash feedback
      if (v.damage > 0) { this.tpc.kick(Math.min(0.5, v.damage * 0.01)); }
      this.handleVehicleCrimes(dt, v);
      // sync headlights
      v.setHeadlights(this.day.isNight || this.weatherRain);
      // player follows vehicle position (so exit/mission checks near car)
      this.player.pos.copy(v.pos);
    } else {
      const camFwd = this.tpc.forwardXZ(new THREE.Vector3());
      this.player.update(dt, mv.x, mv.y, camFwd, this.input.held("run"), this.input.pressed("jump"));
      this.tpc.update(dt, this.player.pos, 1.4);
      if (this.player.speed > 3 && this.player.grounded && Math.random() < dt * 6) this.audio.step();
    }

    // ---- enter / exit ----
    if (this.input.pressed("enter")) this.handleEnterExit();

    // ---- interactions (workshop / pickups) + prompt ----
    this.updateInteractables();

    // ---- world systems ----
    this.day.update(dt, false);
    this.day.focus(this.inVehicle ? this.inVehicle.pos : this.player.pos);
    this.syncNight();
    this.city.update(dt, performance.now() * 0.001, this.day.isNight);
    this.city.updateWaterSun(this.day.sun.position.clone().normalize(), this.day.sun.color, (this.scene.fog as THREE.Fog).color);
    this.weather.update(dt, this.camera.position);
    this.traffic.update(dt, this.inVehicle?.pos ?? this.player.pos, this.police.heat);

    // ---- police ----
    this.police.update(dt, this.inVehicle?.pos ?? this.player.pos, !!this.inVehicle, true);
    this.hud.setWanted(this.police.stars);
    if (this.police.heat > 0) {
      const nd = this.police.nearestDistance(this.inVehicle?.pos ?? this.player.pos);
      this.audio.setSiren(true);
      this.audio.setSirenDistance(Math.min(1, nd / 120));
    } else this.audio.setSiren(false);

    // ---- missions ----
    this.updateMissionGiver();
    this.missions.update(dt);

    // ---- health / vitals ----
    this.updateHealth(dt);
    this.hud.setHealth(this.player.health);
    this.hud.setStamina(this.player.stamina);
    this.hud.setClock(this.day.clock());
    this.hud.setWeather(this.weatherRain, this.day.isNight);

    // motion blur amount
    const sp = this.inVehicle ? Math.min(1, Math.abs(this.inVehicle.speed) / 30) : 0;
    this.gfx.setMotion(sp);

    // minimap
    this.hud.updateMinimap(
      this.inVehicle?.pos ?? this.player.pos,
      this.inVehicle ? this.inVehicle.heading : this.player.facing,
      this.missions.marker,
      this.police.vehiclePositions(),
      this.nextGiverMarker()
    );

    // sea ambience
    this.audio.setSea(this.city.isWater(this.player.pos.x, this.player.pos.z) ? 1 : 0.3);

    // random weather over time
    this.maybeWeather(dt);

    // autosave
    this.autosaveT += dt;
    if (this.autosaveT > 25) { this.autosaveT = 0; this.writeNow(); }
    this.save.stats.distance += (this.inVehicle ? Math.abs(this.inVehicle.speed) : this.player.speed) * dt;
  }

  private nextGiverMarker(): { pos: THREE.Vector3; color: number }[] {
    const m = this.nextMission();
    if (m && !this.missions.active) return [{ pos: m.start, color: m.color }];
    return [];
  }

  private nextMission() {
    return this.missions.missions.find((m) => !this.missions.completed.has(m.id)) ?? null;
  }

  private updateMissionGiver() {
    const m = this.nextMission();
    if (!m || this.missions.active) { this.missionGiver.visible = false; return; }
    this.missionGiver.visible = true;
    this.missionGiver.position.set(m.start.x, 0, m.start.z);
    const ring = this.missionGiver.children[1] as THREE.Mesh;
    ring.scale.setScalar(1 + Math.sin(performance.now() * 0.004) * 0.15);
    (this.giverMarker.material as THREE.MeshBasicMaterial).color.set(m.color);
    const pos = this.inVehicle?.pos ?? this.player.pos;
    if (pos.distanceTo(m.start) < 6) {
      this.missions.startMission(m.id);
    }
  }

  private handleEnterExit() {
    if (this.inVehicle) { this.exitVehicle(); return; }
    // find nearest vehicle within range
    let best: Vehicle | null = null, bestD = 4;
    for (const v of this.vehicles) {
      const d = v.pos.distanceTo(this.player.pos);
      if (d < bestD) { bestD = d; best = v; }
    }
    if (best) this.enterVehicle(best);
  }

  private updateInteractables() {
    const pos = this.inVehicle?.pos ?? this.player.pos;
    let prompt: string | null = null;
    // nearest vehicle prompt when on foot
    if (!this.inVehicle) {
      let bestD = 4, bestLabel = "";
      for (const v of this.vehicles) {
        const d = v.pos.distanceTo(pos);
        if (d < bestD) { bestD = d; bestLabel = v.cfg.name; }
      }
      if (bestLabel) prompt = `E — Entrar: ${bestLabel}`;
    } else {
      // show exit hint subtly handled elsewhere
    }
    // workshop + pickups
    for (const it of this.interactables) {
      if (it.kind === "pickup") {
        if (!it.data.alive) continue;
        it.data.mesh.rotation.z += 0.03;
        if (pos.distanceTo(it.pos) < it.radius) {
          it.data.alive = false; it.data.mesh.visible = false;
          this.addMoney(it.data.value);
          this.hud.toast(`+AU$ ${it.data.value}`, 1200);
        }
      } else if (it.kind === "workshop") {
        if (!this.inVehicle && this.player.pos.distanceTo(it.pos) < it.radius) {
          prompt = "AÇÃO — Oficina Corrente (melhorar veículo)";
          if (this.input.pressed("action")) this.useWorkshop();
        } else if (this.inVehicle && this.inVehicle.pos.distanceTo(it.pos) < it.radius + 2) {
          prompt = "AÇÃO — Reparar e melhorar na Oficina";
          if (this.input.pressed("action")) this.useWorkshop();
        }
      }
    }
    this.hud.prompt(prompt);
  }

  private useWorkshop() {
    const v = this.inVehicle;
    const cost = 300;
    if (!v) { this.hud.toast("Entre com um veículo na oficina para melhorá-lo."); return; }
    if (this.save.money < cost) { this.hud.toast(`Precisa de AU$ ${cost} para o upgrade.`); return; }
    this.addMoney(-cost);
    v.cfg.maxSpeed *= 1.08;
    v.cfg.accel *= 1.08;
    v.damage = 0;
    // repaint to a neon tone
    const colors = [0x39e7d8, 0xff3ea5, 0xffb648, 0x8a6bff];
    (v.group.children[0] as THREE.Mesh);
    this.save.ownedUpgrades.push(v.key + ":" + Date.now());
    this.hud.toast(`${v.cfg.name} turbinada e reparada! (-AU$ ${cost})`);
    this.audio.success();
  }

  private handleVehicleCrimes(dt: number, v: Vehicle) {
    this.crimeCooldown -= dt;
    const fast = Math.abs(v.speed) > 6;
    if (!fast) return;
    // hit pedestrians
    for (const p of this.traffic.peds) {
      if (p.pos.distanceTo(v.pos) < v.radius + 0.6) {
        if (this.settings.toggles.particles) this.weather.emit(p.pos.x, 1, p.pos.z, new THREE.Color(0xff6a6a), 6, 3, 3, 1);
        p.pos.x += (Math.random() - 0.5) * 6; p.pos.z += (Math.random() - 0.5) * 6;
        p.state = "flee";
        if (this.crimeCooldown <= 0) { this.police.reportCrime(0.5); this.crimeCooldown = 0.6; this.audio.crash(0.4); }
      }
    }
    // hit police
    for (const pp of this.police.vehiclePositions()) {
      if (pp.distanceTo(v.pos) < v.radius + 2.2 && this.crimeCooldown <= 0) {
        this.police.reportCrime(0.4); this.crimeCooldown = 0.8; this.audio.crash(0.6);
      }
    }
  }

  private updateHealth(dt: number) {
    // damage from vehicle crashes
    if (this.inVehicle && this.inVehicle.damage > 60) {
      this.player.health -= (this.inVehicle.damage - 60) * dt * 0.4;
      this.inVehicle.damage *= 1 - dt * 0.5;
    }
    this.player.health = Math.min(100, this.player.health + dt * 1.5);
    if (this.player.health <= 0 && !this.respawning) this.onWasted();
  }

  private syncNight() {
    const night = this.day.isNight;
    if (night !== this.nightState) {
      this.nightState = night;
      this.city.setNight(night);
    }
  }

  private weatherTimer = 40;
  private maybeWeather(dt: number) {
    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) {
      this.weatherTimer = 60 + Math.random() * 120;
      this.toggleRain(!this.weatherRain && Math.random() < 0.5);
    }
  }

  private toggleFullscreen() {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
    else document.exitFullscreen?.();
  }

  // ---------------- photo mode ----------------
  private enterPhoto() {
    this.state = "photo";
    document.getElementById("photo-frame")!.classList.remove("hidden");
    document.getElementById("hud")!.classList.add("hidden");
    this.input.exitPointerLock();
    const loop = () => {
      if (this.state !== "photo") return;
      requestAnimationFrame(loop);
      const dt = Math.min(0.05, this.clock.getDelta());
      const look = this.input.consumeLook();
      this.tpc.addLook(look.x, look.y);
      // free orbit distance with move
      const mv = this.input.moveVector();
      this.tpc.setDistance(Math.max(3, Math.min(22, this.tpc.distance - mv.y * 2)));
      this.tpc.update(dt, this.inVehicle?.pos ?? this.player.pos, 1.6);
      this.day.update(0, true);
      this.weather.update(dt, this.camera.position);
      this.gfx.render();
      if (this.input.pressed("photo")) this.exitPhoto();
      if (this.input.pressed("action")) this.capturePhoto();
      this.input.endFrame();
    };
    loop();
  }
  private exitPhoto() {
    document.getElementById("photo-frame")!.classList.add("hidden");
    document.getElementById("hud")!.classList.remove("hidden");
    this.tpc.setDistance(this.inVehicle ? 9 : 7);
    this.resume();
  }
  private capturePhoto() {
    try {
      const url = this.gfx.renderer.domElement.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = url; a.download = `porto-aurora-${Date.now()}.png`; a.click();
      this.hud.toast("Foto salva!");
    } catch { this.hud.toast("Não foi possível salvar a foto."); }
  }
}
