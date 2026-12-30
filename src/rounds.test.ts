import { describe, expect, it } from "vitest";
import {
  defaults,
  modes,
  record,
  schedule,
  start,
  team,
  type Cup,
  type Game,
} from "./game";
import { rounds } from "./rounds";

function makeCup(n: number, mode: number, qualify = 2, best = 1): Cup {
  const c: Cup = {
    id: "cup",
    name: "Copa",
    mode: modes[mode],
    teams: Array.from({ length: n }, (_, i) => team(i)),
    rules: defaults,
    best,
    qualify,
    series: [],
    champ: -1,
    queue: [],
    limit: 0,
    streak: 0,
    king: -1,
  };
  schedule(c);
  return c;
}

function playNext(c: Cup, games: Game[], winner = 0) {
  const index = c.series.findIndex((s) => s.winner < 0);
  const g = start([], defaults, c.id, index);
  g.winner = winner;
  g.events = [
    { side: winner, kind: "Cesta", value: 2, time: 0 },
    { side: 1 - winner, kind: "Cesta", value: 1, time: 0 },
  ];
  games.unshift(g);
  record(c, g, games);
}

describe("Rodadas e projeção de chaves", () => {
  it("projeta todas as rodadas do mata-mata e preenche vencedores já conhecidos", () => {
    const c = makeCup(8, 0);
    const initial = rounds(c);
    expect(initial.league).toEqual([]);
    expect(initial.knockout.map((r) => [r.name, r.matches.length])).toEqual([
      ["Rodada 1 · Quartas de final", 4],
      ["Rodada 2 · Semifinais", 2],
      ["Rodada 3 · Final", 1],
    ]);
    expect(initial.knockout[1].matches[0]).toMatchObject({
      index: -1,
      a: undefined,
      b: undefined,
    });
    const games: Game[] = [];
    playNext(c, games, 0);
    const updated = rounds(c);
    expect(updated.knockout[1].matches[0].a).toBe(0);
    expect(updated.knockout[1].matches[0].b).toBeUndefined();
  });

  it("mostra avanços diretos já projetados na próxima fase com 6 times", () => {
    const c = makeCup(6, 0);
    const { knockout } = rounds(c);
    expect(knockout.map((r) => r.name)).toEqual([
      "Rodada 1 · Quartas de final",
      "Rodada 2 · Semifinais",
      "Rodada 3 · Final",
    ]);
    expect(knockout[0].matches.filter((m) => m.bye)).toHaveLength(2);
    expect(knockout[1].matches[0]).toMatchObject({ a: 0, b: undefined });
    expect(knockout[1].matches[1]).toMatchObject({ a: 1, b: undefined });
  });

  it("agrupa todos contra todos por rodada com folga quando há número ímpar de times", () => {
    const c = makeCup(5, 2);
    const { league, knockout } = rounds(c);
    expect(knockout).toEqual([]);
    expect(league).toHaveLength(5);
    expect(league.every((r) => r.matches.length === 2)).toBe(true);
    expect(new Set(league.map((r) => r.idle)).size).toBe(5);
  });

  it("mostra jogos da classificação e playoffs vazios até definir classificados", () => {
    const c = makeCup(5, 3, 4, 3);
    const before = rounds(c);
    expect(before.determined).toBe(false);
    expect(before.league).toHaveLength(5);
    expect(before.knockout.map((r) => [r.name, r.matches.length])).toEqual([
      ["Rodada 1 · Semifinais", 2],
      ["Rodada 2 · Final", 1],
    ]);
    expect(
      before.knockout.every((r) =>
        r.matches.every(
          (m) => m.index === -1 && m.a === undefined && m.b === undefined,
        ),
      ),
    ).toBe(true);

    const games: Game[] = [];
    for (let i = 0; i < 10; i++) playNext(c, games, 0);
    const after = rounds(c);
    expect(after.determined).toBe(true);
    expect(after.knockout[0].matches.every((m) => m.index >= 0)).toBe(true);
    expect(after.knockout[1].matches).toHaveLength(1);
    expect(after.knockout[1].matches[0].index).toBe(-1);
  });

  it("projeta avanços diretos nos playoffs vazios quando 6 times se classificam", () => {
    const c = makeCup(7, 3, 6, 1);
    const { knockout, determined } = rounds(c);
    expect(determined).toBe(false);
    expect(knockout.map((r) => [r.name, r.matches.length])).toEqual([
      ["Rodada 1 · Quartas de final", 4],
      ["Rodada 2 · Semifinais", 2],
      ["Rodada 3 · Final", 1],
    ]);
    expect(knockout[0].matches.filter((m) => m.bye)).toHaveLength(2);
  });
});
