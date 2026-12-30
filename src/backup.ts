import { z } from "zod";
const text = z.string(),
  n = z.int().nonnegative(),
  bool = z.boolean(),
  side = z.int().min(0).max(1);
const player = z.object({
  inactive: bool.optional(),
  id: text,
  name: text,
  num: text,
  attrs: text.array(),
  good: text.array(),
  bad: text.array(),
});
const team = z.object({
  name: text,
  color: text.regex(/^#[0-9a-f]{6}$/i),
  players: player.array(),
});
const rules = z.object({
  size: n.min(1).max(5),
  three: bool,
  target: n,
  lead: bool,
  minutes: n,
  periods: n.positive(),
  shot: n,
  fouls: n,
  individual: z.union([bool, n]).transform(Boolean),
  extra: n.min(1).max(30).default(2),
  timeouts: n,
  duration: n,
  track: bool,
  bench: bool,
  tie: text,
});
const game = z.object({
  id: text,
  cup: text,
  series: z.int(),
  teams: team.array().length(2),
  rules,
  remaining: n,
  shot: n,
  timeout: n,
  elapsed: n,
  last: n,
  period: n,
  golden: bool,
  notice: text,
  winner: z.int().min(-1).max(1),
  date: n,
  events: z
    .object({
      side,
      kind: z.enum(["Cesta", "Falta", "Troca", "Tempo"]),
      value: n,
      player: text.optional(),
      out: text.optional(),
      time: n,
      period: n.positive().optional(),
      manual: bool.optional(),
    })
    .array(),
});
const cup = z
  .object({
    id: text,
    name: text,
    mode: text,
    teams: team.array().min(2).max(16),
    rules,
    best: n,
    qualify: n,
    champ: z.int(),
    queue: n.array(),
    limit: n,
    streak: n,
    king: z.int(),
    series: z
      .object({
        round: n,
        a: n,
        b: n.optional(),
        wins: n.array().length(2),
        winner: z.int(),
        best: n,
      })
      .array(),
  })
  .refine(
    (c) =>
      c.champ < c.teams.length &&
      c.series.every(
        (s) =>
          s.a < c.teams.length &&
          (s.b === undefined ? s.winner === s.a : s.b < c.teams.length),
      ),
  );
export const backup = z
  .object({
    version: z.union([z.literal(1), z.literal(2)]).default(1),
    games: game.array(),
    players: player.array(),
    cups: cup.array(),
    live: game.nullable(),
    sound: bool,
    voice: bool,
    light: bool,
    motion: bool,
    wake: bool,
    vibrate: bool,
    rules,
  })
  .refine((db) =>
    [db.live, ...db.games].every(
      (g) =>
        !g?.cup || db.cups.some((c) => c.id === g.cup && c.series[g.series]),
    ),
  );
