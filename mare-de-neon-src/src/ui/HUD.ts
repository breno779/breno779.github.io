import * as THREE from "three";
import type { City } from "../world/City";

const STAR_SVG = `<svg class="star" viewBox="0 0 24 24"><path d="M12 2l2.9 6.1 6.6.9-4.8 4.6 1.2 6.7L12 18.2 5.9 20.4 7.1 13.6 2.3 9l6.6-.9z"/></svg>`;

export class HUD {
  private objText = document.getElementById("obj-text")!;
  private moneyVal = document.getElementById("money-val")!;
  private healthFill = document.getElementById("health-fill")!;
  private stamFill = document.getElementById("stam-fill")!;
  private wanted = document.getElementById("wanted")!;
  private clockVal = document.getElementById("clock-val")!;
  private weatherIco = document.getElementById("weather-ico")!;
  private vehHud = document.getElementById("vehicle-hud")!;
  private vehName = document.getElementById("veh-name")!;
  private speedVal = document.getElementById("speed-val")!;
  private gearFill = document.getElementById("gearfill")!;
  private toastEl = document.getElementById("toast")!;
  private promptEl = document.getElementById("prompt")!;
  private compass = document.getElementById("compass")!;
  private minimap = document.getElementById("minimap") as HTMLCanvasElement;
  private mctx = this.minimap.getContext("2d")!;
  private bigmap = document.getElementById("map-canvas") as HTMLCanvasElement;
  private dialogEl: HTMLElement;
  private toastTimer = 0;

  waypoint: THREE.Vector3 | null = null;

  constructor(private city: City) {
    // stars
    this.wanted.innerHTML = STAR_SVG.repeat(6);
    this.setWanted(0);
    // dialog box
    this.dialogEl = document.createElement("div");
    this.dialogEl.id = "dialog";
    this.dialogEl.style.cssText =
      "position:absolute;left:50%;bottom:22%;transform:translateX(-50%);max-width:min(80vw,560px);" +
      "background:rgba(6,10,20,0.88);border:1px solid rgba(57,231,216,0.4);border-left:4px solid #39e7d8;" +
      "border-radius:12px;padding:12px 18px;display:none;box-shadow:0 0 20px rgba(57,231,216,0.25);";
    this.dialogEl.innerHTML = `<div id="d-who" style="color:#39e7d8;font-size:11px;letter-spacing:1px;margin-bottom:3px"></div><div id="d-text" style="font-size:15px;line-height:1.4"></div>`;
    document.getElementById("hud")!.appendChild(this.dialogEl);

    // big map click → waypoint
    this.bigmap.addEventListener("click", (e) => {
      const r = this.bigmap.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      const world = this.mapToWorld(px, py);
      this.waypoint = world;
      this.drawBigMap(this._lastPlayer, this._lastFacing);
    });
  }

  setObjective(t: string) { this.objText.textContent = t; }
  setMoney(n: number) { this.moneyVal.textContent = Math.round(n).toLocaleString("pt-BR"); }
  setHealth(h: number) { (this.healthFill as HTMLElement).style.transform = `scaleX(${Math.max(0, h) / 100})`; }
  setStamina(s: number) { (this.stamFill as HTMLElement).style.transform = `scaleX(${Math.max(0, s) / 100})`; }
  setClock(t: string) { this.clockVal.textContent = t; }
  setWeather(rain: boolean, night: boolean) { this.weatherIco.textContent = rain ? "🌧" : night ? "🌙" : "☀"; }

  setWanted(stars: number) {
    const paths = this.wanted.querySelectorAll("path");
    paths.forEach((p, i) => {
      const on = i < stars;
      (p as SVGPathElement).style.fill = on ? "#ffb648" : "rgba(255,255,255,0.14)";
      (p as SVGPathElement).style.filter = on ? "drop-shadow(0 0 5px rgba(255,182,72,0.9))" : "none";
    });
  }

  showVehicle(name: string) { this.vehHud.classList.remove("hidden"); this.vehName.textContent = name; }
  hideVehicle() { this.vehHud.classList.add("hidden"); }
  setSpeed(kmh: number, max = 180) {
    this.speedVal.textContent = String(Math.round(kmh));
    (this.gearFill as HTMLElement).style.width = `${Math.min(100, (kmh / max) * 100)}%`;
  }

  toast(msg: string, ms = 3200) {
    this.toastEl.textContent = msg;
    this.toastEl.classList.add("show");
    this.toastTimer = ms / 1000;
  }
  dialog(who: string | null, text: string) {
    if (!who) { this.dialogEl.style.display = "none"; return; }
    this.dialogEl.style.display = "block";
    (this.dialogEl.querySelector("#d-who") as HTMLElement).textContent = who;
    (this.dialogEl.querySelector("#d-text") as HTMLElement).textContent = text;
  }
  prompt(text: string | null) {
    if (!text) { this.promptEl.classList.add("hidden"); return; }
    this.promptEl.classList.remove("hidden"); this.promptEl.textContent = text;
  }

  tick(dt: number) {
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastEl.classList.remove("show");
    }
  }

  // ---------------- minimap ----------------
  private _lastPlayer = new THREE.Vector3();
  private _lastFacing = 0;
  updateMinimap(player: THREE.Vector3, facing: number, marker: THREE.Vector3 | null, police: THREE.Vector3[], missionMarkers: { pos: THREE.Vector3; color: number }[]) {
    this._lastPlayer.copy(player); this._lastFacing = facing;
    const c = this.mctx, S = this.minimap.width, R = S / 2;
    const scale = 0.34; // world->map px
    c.clearRect(0, 0, S, S);
    c.save();
    // clip circle
    c.beginPath(); c.arc(R, R, R - 2, 0, Math.PI * 2); c.clip();
    c.fillStyle = "#0a1324"; c.fillRect(0, 0, S, S);
    c.translate(R, R);
    c.rotate(facing);

    const w2m = (wx: number, wz: number) => ({ x: (wx - player.x) * scale, y: (wz - player.z) * scale });

    // sea
    c.fillStyle = "rgba(20,120,160,0.4)";
    const sea = w2m(0, this.city.seaZ + 250);
    c.save(); c.translate(0, 0); c.fillRect(-S, w2m(0, this.city.seaZ).y, S * 2, S * 2); c.restore();

    // roads
    c.strokeStyle = "rgba(120,140,160,0.5)"; c.lineWidth = 2.4;
    for (const [a, b] of this.city.roadEdges) {
      const na = this.city.roadNodes[a], nb = this.city.roadNodes[b];
      const pa = w2m(na.x, na.y), pb = w2m(nb.x, nb.y);
      c.beginPath(); c.moveTo(pa.x, pa.y); c.lineTo(pb.x, pb.y); c.stroke();
    }
    // pois
    for (const poi of this.city.pois) {
      const p = w2m(poi.pos.x, poi.pos.z);
      c.fillStyle = "#" + poi.color.toString(16).padStart(6, "0");
      c.globalAlpha = 0.8; c.beginPath(); c.arc(p.x, p.y, 2.2, 0, 7); c.fill(); c.globalAlpha = 1;
    }
    // police
    c.fillStyle = "#4488ff";
    for (const pp of police) { const p = w2m(pp.x, pp.z); c.beginPath(); c.arc(p.x, p.y, 3, 0, 7); c.fill(); }
    // mission marker
    if (marker) {
      const p = w2m(marker.x, marker.z);
      c.fillStyle = "#39e7d8"; c.beginPath(); c.arc(p.x, p.y, 4, 0, 7); c.fill();
    }
    for (const mm of missionMarkers) {
      const p = w2m(mm.pos.x, mm.pos.z);
      c.fillStyle = "#" + mm.color.toString(16).padStart(6, "0");
      c.beginPath(); c.arc(p.x, p.y, 3.4, 0, 7); c.fill();
    }
    // waypoint
    if (this.waypoint) {
      const p = w2m(this.waypoint.x, this.waypoint.z);
      c.strokeStyle = "#ff3ea5"; c.lineWidth = 2; c.beginPath(); c.arc(p.x, p.y, 4, 0, 7); c.stroke();
    }
    c.restore();

    // player arrow (fixed center, pointing up)
    c.save(); c.translate(R, R);
    c.fillStyle = "#ffffff";
    c.beginPath(); c.moveTo(0, -6); c.lineTo(4.5, 5); c.lineTo(0, 2.5); c.lineTo(-4.5, 5); c.closePath(); c.fill();
    c.restore();

    // compass letter
    const dirs = ["N", "NE", "L", "SE", "S", "SO", "O", "NO"];
    const idx = Math.round(((-facing / (Math.PI * 2)) * 8 + 8)) % 8;
    this.compass.textContent = dirs[idx];
  }

  // ---------------- big map ----------------
  private mapRange = 300;
  private worldToMap(wx: number, wz: number) {
    const S = this.bigmap.width;
    return { x: (wx / (this.mapRange * 2) + 0.5) * S, y: (wz / (this.mapRange * 2) + 0.5) * S };
  }
  private mapToWorld(px: number, py: number) {
    return new THREE.Vector3((px - 0.5) * this.mapRange * 2, 0, (py - 0.5) * this.mapRange * 2);
  }
  drawBigMap(player: THREE.Vector3, facing: number) {
    const c = this.bigmap.getContext("2d")!, S = this.bigmap.width;
    c.fillStyle = "#081220"; c.fillRect(0, 0, S, S);
    // sea
    const seaTop = this.worldToMap(0, this.city.seaZ).y;
    c.fillStyle = "rgba(20,120,160,0.35)"; c.fillRect(0, seaTop, S, S - seaTop);
    // beach
    const b0 = this.worldToMap(0, this.city.beachZ0).y;
    c.fillStyle = "rgba(224,206,164,0.25)"; c.fillRect(0, b0, S, seaTop - b0);
    // roads
    c.strokeStyle = "rgba(150,170,190,0.6)"; c.lineWidth = 4;
    for (const [a, b] of this.city.roadEdges) {
      const na = this.city.roadNodes[a], nb = this.city.roadNodes[b];
      const pa = this.worldToMap(na.x, na.y), pb = this.worldToMap(nb.x, nb.y);
      c.beginPath(); c.moveTo(pa.x, pa.y); c.lineTo(pb.x, pb.y); c.stroke();
    }
    // pois
    c.font = "11px system-ui";
    for (const poi of this.city.pois) {
      const p = this.worldToMap(poi.pos.x, poi.pos.z);
      c.fillStyle = "#" + poi.color.toString(16).padStart(6, "0");
      c.beginPath(); c.arc(p.x, p.y, 4, 0, 7); c.fill();
      if (poi.kind === "district" || poi.kind === "marina" || poi.kind === "beach") {
        c.fillStyle = "rgba(230,246,255,0.8)"; c.fillText(poi.name, p.x + 7, p.y + 3);
      }
    }
    // waypoint
    if (this.waypoint) {
      const p = this.worldToMap(this.waypoint.x, this.waypoint.z);
      c.strokeStyle = "#ff3ea5"; c.lineWidth = 3;
      c.beginPath(); c.arc(p.x, p.y, 7, 0, 7); c.stroke();
      c.beginPath(); c.moveTo(p.x - 11, p.y); c.lineTo(p.x + 11, p.y); c.moveTo(p.x, p.y - 11); c.lineTo(p.x, p.y + 11); c.stroke();
    }
    // player
    const pp = this.worldToMap(player.x, player.z);
    c.save(); c.translate(pp.x, pp.y); c.rotate(-facing);
    c.fillStyle = "#39e7d8"; c.beginPath(); c.moveTo(0, -9); c.lineTo(6, 8); c.lineTo(0, 4); c.lineTo(-6, 8); c.closePath(); c.fill();
    c.restore();
  }
}
