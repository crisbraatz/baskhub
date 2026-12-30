import { defaults, type Player, type Cup, type Game, type Rules } from "./game";
export const key = "baskhub.v1";
const empty = {
  version: 2,
  games: [] as Game[],
  players: [] as Player[],
  cups: [] as Cup[],
  live: null as Game | null,
  sound: true,
  voice: true,
  light: false,
  motion: true,
  wake: true,
  vibrate: true,
  rules: defaults,
};
export const db: typeof empty =
  JSON.parse(localStorage.getItem(key) || "null") || structuredClone(empty);
// Older backups use numeric foul limits and a different name for the qualifying stage.
if (db.version !== 2) {
  for (const c of db.cups)
    if (c.mode === "Temporada + playoffs") c.mode = "Classificação + playoffs";
  const games = db.live ? [db.live, ...db.games] : db.games;
  for (const r of [
    db.rules,
    ...db.cups.map((c) => c.rules),
    ...games.map((g) => g.rules),
  ]) {
    r.extra ??= 2;
    r.individual = !!r.individual;
  }
  if (db.rules.shot === 12) db.rules.shot = 24;
  for (const p of db.players) {
    if (p.attrs[0] === "Alto") p.attrs[0] = "Grande";
    if (p.attrs[1] === "Magro") p.attrs[1] = "Leve";
  }
  db.version = 2;
}
export let storageError = false;
export function save() {
  try {
    localStorage.setItem(key, JSON.stringify(db));
    storageError = false;
  } catch {
    storageError = true;
  }
}
export let refresh: () => void = () => {};
export function subscribe(fn: () => void) {
  refresh = fn;
}
export const change = () => {
  save();
  refresh();
};
export let page = "Início",
  install: (Event & { prompt: () => Promise<unknown> }) | undefined;
export const focus = {} as { cup: Cup; result: Game };
export function go(p: string) {
  page = p;
  window.scrollTo(0, 0);
  change();
}
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  install = e as typeof install;
  refresh();
});
export const label = (p: Player) =>
  [p.num ? "#" + p.num : "", p.name].filter(Boolean).join(" ");
export const clock = (ms: number) => {
  const n = Math.ceil(ms / 1000);
  return [Math.floor(n / 60), n % 60]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
};
export const format = (r: Rules) => r.size + "×" + r.size;

export async function promptInstall() {
  const event = install;
  install = undefined;
  await event?.prompt();
  refresh();
}
window.addEventListener("appinstalled", () => {
  install = undefined;
  refresh();
});
