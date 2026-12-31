/** Unified input: keyboard, mouse-look (pointer lock), and touch
 *  (left virtual stick + right look-pad + action buttons). Supports basic
 *  key remapping persisted to localStorage. */

export type Action =
  | "fwd" | "back" | "left" | "right"
  | "run" | "jump" | "enter"
  | "action" | "action2"
  | "objectives" | "map" | "pause" | "photo" | "fullscreen";

export const ACTION_LABELS: Record<Action, string> = {
  fwd: "Frente", back: "Trás", left: "Esquerda", right: "Direita",
  run: "Correr", jump: "Pular / Freio de mão", enter: "Entrar / Sair",
  action: "Ação principal", action2: "Ação secundária",
  objectives: "Objetivos", map: "Mapa", pause: "Pausar",
  photo: "Modo foto", fullscreen: "Tela cheia",
};

const DEFAULT_MAP: Record<Action, string> = {
  fwd: "KeyW", back: "KeyS", left: "KeyA", right: "KeyD",
  run: "ShiftLeft", jump: "Space", enter: "KeyE",
  action: "Mouse0", action2: "Mouse2",
  objectives: "Tab", map: "KeyM", pause: "KeyP",
  photo: "KeyN", fullscreen: "F11",
};

const MAP_KEY = "mare-de-neon:keymap:v1";

export class Input {
  private down = new Set<string>();
  private justPressed = new Set<Action>();
  map: Record<Action, string> = { ...DEFAULT_MAP };

  lookDX = 0;
  lookDY = 0;
  private touchMove = { x: 0, y: 0 };
  private touchActive = false;
  pointerLocked = false;

  // touch action button states
  private touchButtons: Partial<Record<Action, boolean>> = {};
  private touchButtonsJust: Partial<Record<Action, boolean>> = {};

  isTouch = false;
  private canvas: HTMLCanvasElement;
  private enabled = true;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.loadMap();
    this.isTouch = "ontouchstart" in window || navigator.maxTouchPoints > 0;
    this.attachKeyboard();
    this.attachMouse();
    if (this.isTouch) this.attachTouch();
  }

  setEnabled(v: boolean) { this.enabled = v; if (!v) this.down.clear(); }

  private loadMap() {
    try {
      const raw = localStorage.getItem(MAP_KEY);
      if (raw) this.map = { ...DEFAULT_MAP, ...JSON.parse(raw) };
    } catch { /* ignore */ }
  }
  saveMap() { try { localStorage.setItem(MAP_KEY, JSON.stringify(this.map)); } catch { /* ignore */ } }
  resetMap() { this.map = { ...DEFAULT_MAP }; this.saveMap(); }
  rebind(a: Action, code: string) { this.map[a] = code; this.saveMap(); }

  private codeOf(a: Action) { return this.map[a]; }

  private attachKeyboard() {
    window.addEventListener("keydown", (e) => {
      if (!this.enabled) return;
      // F11/Tab/P etc handled by game; prevent default for a few
      if (["Tab", "Space"].includes(e.code)) e.preventDefault();
      if (this.down.has(e.code)) return;
      this.down.add(e.code);
      for (const a of Object.keys(this.map) as Action[]) {
        if (this.codeOf(a) === e.code) this.justPressed.add(a);
      }
    });
    window.addEventListener("keyup", (e) => this.down.delete(e.code));
    window.addEventListener("blur", () => this.down.clear());
  }

  private attachMouse() {
    this.canvas.addEventListener("mousedown", (e) => {
      if (!this.enabled) return;
      const code = `Mouse${e.button}`;
      this.down.add(code);
      for (const a of Object.keys(this.map) as Action[]) {
        if (this.codeOf(a) === code) this.justPressed.add(a);
      }
    });
    window.addEventListener("mouseup", (e) => this.down.delete(`Mouse${e.button}`));
    window.addEventListener("contextmenu", (e) => e.preventDefault());
    document.addEventListener("mousemove", (e) => {
      if (this.pointerLocked && this.enabled) {
        this.lookDX += e.movementX;
        this.lookDY += e.movementY;
      }
    });
    document.addEventListener("pointerlockchange", () => {
      this.pointerLocked = document.pointerLockElement === this.canvas;
    });
  }

  requestPointerLock() {
    if (!this.isTouch && !this.pointerLocked) {
      this.canvas.requestPointerLock?.();
    }
  }
  exitPointerLock() { if (this.pointerLocked) document.exitPointerLock?.(); }

  private attachTouch() {
    const joy = document.getElementById("joy-left")!;
    const knob = joy.querySelector(".knob") as HTMLElement;
    const look = document.getElementById("look-right")!;
    let joyId = -1, lookId = -1, cx = 0, cy = 0;
    const R = 46;

    joy.addEventListener("touchstart", (e) => {
      const t = e.changedTouches[0];
      joyId = t.identifier;
      const r = joy.getBoundingClientRect();
      cx = r.left + r.width / 2; cy = r.top + r.height / 2;
      this.touchActive = true; e.preventDefault();
    }, { passive: false });
    const joyMove = (e: TouchEvent) => {
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier !== joyId) continue;
        let dx = t.clientX - cx, dy = t.clientY - cy;
        const d = Math.hypot(dx, dy) || 1;
        const cl = Math.min(d, R);
        dx = (dx / d) * cl; dy = (dy / d) * cl;
        knob.style.transform = `translate(${dx}px, ${dy}px)`;
        this.touchMove.x = dx / R; this.touchMove.y = dy / R;
      }
    };
    joy.addEventListener("touchmove", (e) => { joyMove(e); e.preventDefault(); }, { passive: false });
    const joyEnd = (e: TouchEvent) => {
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === joyId) {
          joyId = -1; this.touchActive = false;
          this.touchMove.x = 0; this.touchMove.y = 0;
          knob.style.transform = "translate(0,0)";
        }
      }
    };
    joy.addEventListener("touchend", joyEnd);
    joy.addEventListener("touchcancel", joyEnd);

    let lastLX = 0, lastLY = 0;
    look.addEventListener("touchstart", (e) => {
      const t = e.changedTouches[0]; lookId = t.identifier;
      lastLX = t.clientX; lastLY = t.clientY; e.preventDefault();
    }, { passive: false });
    look.addEventListener("touchmove", (e) => {
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier !== lookId) continue;
        this.lookDX += (t.clientX - lastLX) * 1.6;
        this.lookDY += (t.clientY - lastLY) * 1.6;
        lastLX = t.clientX; lastLY = t.clientY;
      }
      e.preventDefault();
    }, { passive: false });
    const lookEnd = () => { lookId = -1; };
    look.addEventListener("touchend", lookEnd);
    look.addEventListener("touchcancel", lookEnd);

    // action buttons
    document.querySelectorAll<HTMLButtonElement>("#touch-buttons .tb").forEach((b) => {
      const a = b.dataset.k as Action;
      b.addEventListener("touchstart", (e) => {
        this.touchButtons[a] = true; this.touchButtonsJust[a] = true; e.preventDefault();
      }, { passive: false });
      const end = (e: TouchEvent) => { this.touchButtons[a] = false; e.preventDefault(); };
      b.addEventListener("touchend", end, { passive: false });
      b.addEventListener("touchcancel", end, { passive: false });
    });
  }

  /** Held state for an action. */
  held(a: Action): boolean {
    if (this.touchButtons[a]) return true;
    return this.down.has(this.codeOf(a));
  }

  /** One-shot: true once per press, then consumed. */
  pressed(a: Action): boolean {
    if (this.touchButtonsJust[a]) { this.touchButtonsJust[a] = false; return true; }
    if (this.justPressed.has(a)) { this.justPressed.delete(a); return true; }
    return false;
  }

  /** Movement vector from WASD or touch joystick. x = strafe (+right), y = forward (+fwd). */
  moveVector(): { x: number; y: number } {
    if (this.touchActive) return { x: this.touchMove.x, y: -this.touchMove.y };
    let x = 0, y = 0;
    if (this.held("fwd")) y += 1;
    if (this.held("back")) y -= 1;
    if (this.held("right")) x += 1;
    if (this.held("left")) x -= 1;
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    return { x, y };
  }

  /** Consume accumulated look deltas (pixels). */
  consumeLook(): { x: number; y: number } {
    const r = { x: this.lookDX, y: this.lookDY };
    this.lookDX = 0; this.lookDY = 0;
    return r;
  }

  endFrame() { this.justPressed.clear(); }
}
