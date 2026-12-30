import { modes, seedOrder, type Cup } from "./game";

export type Fixture = {
  index: number;
  a?: number;
  b?: number;
  bye?: boolean;
};
export type Round = { name: string; matches: Fixture[]; idle?: number };
export function rounds(c: Cup) {
  const league: Round[] = [],
    knockout: Round[] = [];
  const perRound = Math.floor(c.teams.length / 2);
  c.series.forEach((s, index) => {
    const stage = s.round ? knockout : league;
    const n = s.round || Math.floor(index / perRound) + 1;
    const round = (stage[n - 1] ??= { name: "Rodada " + n, matches: [] });
    round.matches.push({ index, a: s.a, b: s.b, bye: s.b == null });
  });
  if (c.teams.length % 2)
    for (const round of league) {
      const playing = new Set(round.matches.flatMap((m) => [m.a, m.b]));
      round.idle = c.teams.findIndex((_, i) => !playing.has(i));
    }
  const determined = knockout.length > 0;
  // Project later rounds without creating playable series or changing saved indices.
  if (c.mode !== modes[4]) {
    if (c.mode === modes[3] && !knockout.length && c.qualify >= 2) {
      const n = 2 ** Math.ceil(Math.log2(c.qualify));
      const order = seedOrder(n);
      knockout.push({
        name: "Rodada 1",
        matches: Array.from({ length: n / 2 }, (_, i) => ({
          index: -1,
          bye: order[i * 2 + 1] >= c.qualify,
        })),
      });
    }
    let previous = knockout.at(-1)?.matches ?? [];
    while (previous.length > 1) {
      const winners = previous
        .map((m) => (m.index >= 0 ? c.series[m.index]?.winner : -1))
        .map((id) => (id >= 0 ? id : undefined));
      const matches = Array.from({ length: previous.length / 2 }, (_, i) => ({
        index: -1,
        a: winners[i * 2],
        b: winners[i * 2 + 1],
      }));
      knockout.push({ name: "Rodada " + (knockout.length + 1), matches });
      previous = matches;
    }
    for (const round of knockout) {
      const title = (
        {
          1: "Final",
          2: "Semifinais",
          4: "Quartas de final",
          8: "Oitavas de final",
        } as Record<number, string>
      )[round.matches.length];
      if (title) round.name += " · " + title;
    }
  }
  return { league, knockout, determined };
}
