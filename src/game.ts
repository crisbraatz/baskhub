export const uid = () => crypto.randomUUID();
export const palette = [
  "#ff671e",
  "#519aff",
  "#9ddd51",
  "#bb94ff",
  "#ff5765",
  "#ffd344",
  "#38d9c6",
  "#f898cd",
];
export function teamName(mode: string, i: number) {
  const color = [
    "Laranja",
    "Azul",
    "Verde",
    "Roxo",
    "Vermelho",
    "Amarelo",
    "Turquesa",
    "Rosa",
  ][i % 8];
  return mode === "Cor"
    ? color + (i >= 8 ? " 2" : "")
    : mode === "Camisa"
      ? i
        ? "Sem camisa"
        : "Com camisa"
      : "Time " + (mode === "Número" ? i + 1 : String.fromCharCode(65 + i));
}
export type Player = {
  inactive?: boolean;
  id: string;
  name: string;
  num: string;
  attrs: string[];
  good: string[];
  bad: string[];
};
export type Team = { name: string; color: string; players: Player[] };
export const team = (i: number, mode = "Letra"): Team => ({
  name: teamName(mode, i),
  color: palette[i % 8],
  players: [],
});
export const defaults = {
  size: 3,
  three: false,
  target: 21,
  lead: false,
  minutes: 10,
  periods: 1,
  shot: 24,
  fouls: 0,
  individual: false,
  extra: 2,
  timeouts: 0,
  duration: 60,
  track: false,
  bench: false,
  tie: "Cesta de ouro",
};
export type Rules = typeof defaults;
export function normalizeRules(r: Rules): Rules {
  return {
    ...r,
    target: r.target || (r.minutes ? 0 : 21),
    periods: r.minutes && [2, 4].includes(r.periods) ? r.periods : 1,
    shot: r.shot ? 24 : 0,
    fouls: r.fouls || r.individual ? 5 : 0,
    individual: false,
    timeouts: r.timeouts ? 1 : 0,
    duration: 60,
    bench: [3, 5].includes(r.size) && r.bench,
    tie: r.tie === "Prorrogação" ? r.tie : "Cesta de ouro",
  };
}
export type Play = {
  side: number;
  kind: "Cesta" | "Falta" | "Tempo" | "Troca";
  value: number;
  player?: string;
  out?: string;
  time: number;
  period?: number;
  manual?: boolean;
};
export function start(teams: Team[], rules: Rules, cup = "", series = -1) {
  return {
    id: uid(),
    teams,
    rules,
    cup,
    series,
    events: [] as Play[],
    remaining: rules.minutes * 60000,
    shot: rules.shot * 1000,
    timeout: 0,
    elapsed: 0,
    last: 0,
    period: 1,
    golden: false,
    notice: "",
    winner: -1,
    date: Date.now(),
  };
}
export type Game = ReturnType<typeof start>;
export function total(
  g: Game,
  i: number,
  kind: Play["kind"] = "Cesta",
  player?: string,
) {
  return g.events.reduce(
    (n, e) =>
      n +
      (e.side === i && e.kind === kind && (!player || player === e.player)
        ? e.value
        : 0),
    0,
  );
}
export const scores = (g: Game) => [total(g, 0), total(g, 1)];
export function court(g: Game, i: number) {
  let ids = g.teams[i].players.slice(0, g.rules.size).map((p) => p.id);
  for (const e of g.events)
    if (e.kind === "Troca" && e.side === i)
      ids = ids.map((id) => (id === e.out ? e.player! : id));
  return ids;
}
export function periodCount(g: Game, side: number, kind: "Tempo" | "Falta") {
  return g.events.filter(
    (e) => e.side === side && e.kind === kind && (e.period ?? 1) === g.period,
  ).length;
}
export function canScore(g: Game) {
  return !!g.last && !g.timeout && !g.notice && !victory(g);
}
export function addCorrection(g: Game, side: number, value: number) {
  if (g.last || ![1, 2, ...(g.rules.three ? [3] : [])].includes(value)) return;
  g.events.push({ side, value, kind: "Cesta", manual: true, time: 0 });
}
export function victory(g: Game) {
  const [a, b] = scores(g),
    r = g.rules;
  const expired = r.minutes > 0 && !g.remaining && g.period >= r.periods;
  return (
    Math.abs(a - b) >= (r.lead ? 2 : 1) &&
    (g.golden || expired || (r.target > 0 && Math.max(a, b) >= r.target))
  );
}
export function tick(g: Game, now: number) {
  if (!g.last) return;
  let dt = Math.max(0, now - g.last);
  g.last = now;
  if (g.timeout) {
    g.timeout = Math.max(0, g.timeout - dt);
    if (!g.timeout) {
      g.last = 0;
      g.notice = "Fim do pedido de tempo";
    }
    return;
  }
  const timed = g.rules.minutes && !g.golden;
  dt = Math.min(
    dt,
    timed ? g.remaining : Infinity,
    g.rules.shot ? g.shot : Infinity,
  );
  g.elapsed += dt;
  if (timed) g.remaining -= dt;
  if (g.rules.shot) g.shot -= dt;
  if (timed && !g.remaining) {
    g.notice = "Fim do período";
    g.last = 0;
  } else if (g.rules.shot && !g.shot) {
    g.notice = "Posse esgotada";
    g.last = 0;
  }
}
export function advanceClock(g: Game) {
  g.notice = "";
  g.shot = g.rules.shot * 1000;
  if (g.period < g.rules.periods) {
    g.period++;
    g.remaining = g.rules.minutes * 60000;
  } else if (g.rules.tie === "Prorrogação") {
    g.period++;
    g.remaining = g.rules.extra * 60000;
  } else g.golden = true;
}
export function shuffle<T>(items: T[]) {
  let a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    let j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function draw(players: Player[], count: number, criteria: string[]) {
  const features = players.map((p) => {
    const v: Record<string, number> = {};
    p.attrs.forEach((a, i) => {
      if (a && criteria.includes(["Altura", "Peso", "Posição", "Nível"][i]))
        v[i + a] = 1;
    });
    if (criteria.includes("Técnica")) {
      for (const a of p.good) v[a] = 1;
      for (const a of p.bad) v[a] = -1;
    }
    return v;
  });
  let best: Player[][] = [],
    loss = Infinity;
  for (let k = 0; k < (criteria.length ? 350 : 1); k++) {
    const teams: Player[][] = Array.from({ length: count }, () => []);
    const sums = teams.map(() => ({}) as Record<string, number>);
    shuffle(players.map((_, i) => i)).forEach((i, j) => {
      teams[j % count].push(players[i]);
      const s = sums[j % count];
      for (const [a, n] of Object.entries(features[i])) s[a] = (s[a] || 0) + n;
    });
    const cost = sums
      .flatMap((s) => Object.values(s))
      .reduce((n, x) => n + x * x, 0);
    if (cost < loss) {
      best = teams;
      loss = cost;
    }
  }
  return players.length < count ? shuffle(best) : best;
}
export const modes = [
  "Mata-mata",
  "Playoffs",
  "Todos contra todos",
  "Classificação + playoffs",
  "Rei da quadra",
];
type Series = {
  round: number;
  a: number;
  b: number;
  wins: number[];
  winner: number;
  best: number;
};
export type Cup = {
  id: string;
  name: string;
  mode: string;
  teams: Team[];
  rules: Rules;
  best: number;
  qualify: number;
  series: Series[];
  champ: number;
  queue: number[];
  limit: number;
  streak: number;
  king: number;
};
export function seedOrder(size: number) {
  let order = [0];
  while (order.length < size) {
    const sum = order.length * 2 - 1;
    order = order.flatMap((seed) => [seed, sum - seed]);
  }
  return order;
}
function pair(a: number, b: number, round: number, best = 1): Series {
  return { a, b, round, best, wins: [0, 0], winner: b === undefined ? a : -1 };
}
function bracket(c: Cup, ids: number[], round: number) {
  if (ids.length === 1) {
    c.champ = ids[0];
    return;
  }
  if (round === 1) {
    const n = 2 ** Math.ceil(Math.log2(ids.length));
    const order = seedOrder(n);
    for (let i = 0; i < n / 2; i++)
      c.series.push(pair(ids[order[i * 2]], ids[order[i * 2 + 1]], 1, c.best));
    return;
  }
  for (let i = 0; i < ids.length / 2; i++)
    c.series.push(pair(ids[i * 2], ids[i * 2 + 1], round, c.best));
}
export function teamCounts(mode: string) {
  const step = mode === modes[0] || mode === modes[1] ? 2 : 1;
  const min = mode === modes[3] ? 3 : 2;
  return Array.from(
    { length: Math.floor((16 - min) / step) + 1 },
    (_, i) => min + i * step,
  );
}
export function qualifiedCounts(count: number) {
  return Array.from(
    { length: Math.floor((count - 1) / 2) },
    (_, i) => (i + 1) * 2,
  );
}
export function schedule(c: Cup, randomize = false) {
  if (
    !teamCounts(c.mode).includes(c.teams.length) ||
    (c.mode === modes[3] &&
      !qualifiedCounts(c.teams.length).includes(c.qualify))
  )
    throw new Error("Quantidade inválida de times ou classificados.");
  let ids = c.teams.map((_, i) => i);
  if (randomize) ids = shuffle(ids);
  if (c.mode === modes[4]) {
    c.queue = ids.slice(2);
    c.series.push(pair(0, 1, 1));
  } else if (modes.slice(2, 4).includes(c.mode)) {
    if (ids.length % 2) ids.push(-1);
    const byRound: [number, number][][] = [];
    for (let r = 1; r < ids.length; r++) {
      const round: [number, number][] = [];
      for (let i = 0; i < ids.length / 2; i++) {
        const a = ids[i],
          b = ids[ids.length - 1 - i];
        if (a >= 0 && b >= 0) round.push([a, b]);
      }
      byRound.push(round);
      ids.splice(1, 0, ids.pop()!);
    }
    // Order matches within each round so the most-rested teams play first.
    const last = Array(c.teams.length).fill(-1000);
    let slot = 0;
    for (const round of byRound) {
      const pool = round.slice();
      while (pool.length) {
        let bestIdx = 0;
        let bestScore = Infinity;
        for (let i = 0; i < pool.length; i++) {
          const [a, b] = pool[i];
          const score =
            Math.max(last[a], last[b]) * 10000 + (last[a] + last[b]);
          if (score < bestScore) {
            bestScore = score;
            bestIdx = i;
          }
        }
        const [a, b] = pool.splice(bestIdx, 1)[0];
        last[a] = last[b] = slot++;
        c.series.push(pair(a, b, 0));
      }
    }
  } else bracket(c, ids, 1);
}
export function table(c: Cup, games: Game[]) {
  return c.teams
    .map((t, id) => {
      let w = 0,
        l = 0,
        diff = 0,
        pts = 0;
      for (const g of games)
        if (g.cup === c.id) {
          const s = c.series[g.series];
          if (!s || (s.round && c.mode === modes[3])) continue;
          const i = [s.a, s.b].indexOf(id);
          if (i < 0) continue;
          if (g.winner === i) w++;
          else l++;
          pts += total(g, i);
          diff += total(g, i) - total(g, 1 - i);
        }
      return { t, id, w, l, diff, pts };
    })
    .sort(
      (a, b) => b.w - a.w || b.diff - a.diff || b.pts - a.pts || a.id - b.id,
    );
}
export function record(c: Cup, g: Game, games: Game[]) {
  const s = c.series[g.series],
    i = g.winner;
  if (s.winner >= 0 || i < 0) throw Error("Resultado inválido");
  if (++s.wins[i] <= s.best / 2) return;
  const winner = (s.winner = i ? s.b : s.a);
  if (c.mode === modes[4]) {
    c.streak = c.king === winner ? c.streak + 1 : 1;
    c.king = winner;
    c.queue.push(i ? s.a : s.b);
    if (c.limit && c.streak >= c.limit) {
      c.queue.push(winner);
      c.streak = 0;
    } else c.queue.unshift(winner);
    c.series.push(pair(c.queue.shift()!, c.queue.shift()!, s.round + 1));
    return;
  }
  if (c.series.some((x) => x.winner < 0)) return;
  if (!s.round) {
    const ids = table(c, games).map((x) => x.id);
    if (c.mode === modes[2]) c.champ = ids[0];
    else bracket(c, ids.slice(0, c.qualify), 1);
  } else
    bracket(
      c,
      c.series.filter((x) => x.round === s.round).map((x) => x.winner),
      s.round + 1,
    );
}

export type Slot = { team: number; index?: number };
export function moveAthlete(teams: Team[], from: Slot, to: Slot, rules: Rules) {
  const source = teams[from.team],
    target = teams[to.team];
  if (from.index === undefined || !source?.players[from.index] || !target)
    return teams;
  const swap = to.index !== undefined;
  if (swap && !target.players[to.index!]) return teams;
  if (
    !swap &&
    source !== target &&
    !rules.bench &&
    target.players.length >= rules.size
  )
    return teams;
  const next = teams.map((t) =>
    t === source || t === target ? { ...t, players: [...t.players] } : t,
  );
  const a = next[from.team].players,
    b = next[to.team].players;
  if (to.index !== undefined)
    [a[from.index], b[to.index]] = [b[to.index], a[from.index]];
  else b.push(a.splice(from.index, 1)[0]);
  return next;
}
