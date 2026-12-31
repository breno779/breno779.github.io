import "./style.css";
import { Game } from "./core/Game";

const loadFill = document.getElementById("load-fill") as HTMLElement;
const loadText = document.getElementById("load-text") as HTMLElement;
const loading = document.getElementById("loading") as HTMLElement;

const steps = [
  "Erguendo Porto Aurora…",
  "Pintando o neon da orla…",
  "Enchendo a marina…",
  "Acordando a Patrulha Aurora…",
  "Ajustando a maré…",
];

let p = 0;
function setProgress(v: number, text?: string) {
  p = v;
  loadFill.style.width = `${v}%`;
  if (text) loadText.textContent = text;
}

async function boot() {
  const canvas = document.getElementById("game") as HTMLCanvasElement;
  for (let i = 0; i < steps.length; i++) {
    setProgress((i / steps.length) * 70, steps[i]);
    await new Promise((r) => setTimeout(r, 120));
  }
  setProgress(78, "Montando o mundo…");
  await new Promise((r) => requestAnimationFrame(() => r(null)));

  try {
    // Building the Game constructs the whole world synchronously.
    new Game(canvas);
  } catch (err) {
    console.error(err);
    loadText.textContent = "Erro ao iniciar. Veja o console.";
    loadText.style.color = "#ff6a6a";
    return;
  }

  setProgress(100, "Pronto!");
  await new Promise((r) => setTimeout(r, 250));
  loading.style.transition = "opacity 0.5s";
  loading.style.opacity = "0";
  setTimeout(() => loading.classList.add("hidden"), 520);
}

boot();
