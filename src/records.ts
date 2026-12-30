import { total, type Game, type Cup, type Player } from "./game";
import { normalized } from "./players";
export const activeCup = (cups: Cup[]) => cups.find((c) => c.champ < 0);
export const clearHistory = <
  T extends {
    players: Player[];
    games: Game[];
    cups: Cup[];
    live: Game | null;
  },
>(
  state: T,
  removePlayers = false,
) => ({
  ...state,
  players: removePlayers ? [] : state.players,
  games: [],
  cups: [],
  live: null,
});
export const orderOptions = {
  rate: "Vitórias (%)",

  titles: "Títulos",
  average: "Média de pontos",
};
export type Order = keyof typeof orderOptions;
export const initialFilters = {
  search: "",
  position: "",
  level: "",
  inactive: false,
  order: "rate" as Order,
  ascending: false,
};
export function playerList(
  players: Player[],
  games: Game[],
  cups: Cup[],
  filters: typeof initialFilters,
) {
  const { search, position, level, order, ascending } = filters;
  const query = normalized(search);
  const records = players
    .filter(
      (p) =>
        !!p.inactive === filters.inactive &&
        (!position || p.attrs[2] === position) &&
        (!level || p.attrs[3] === level) &&
        normalized(p.name).includes(query),
    )
    .map((p) => {
      const side = (g: Game) =>
        g.teams.findIndex((t) => t.players.some((x) => x.id === p.id));
      const matches = games.filter((g) => side(g) >= 0);
      const wins = matches.filter((g) => side(g) === g.winner).length;
      const tracked = matches.filter((g) => g.rules.track);
      const points = tracked.reduce(
        (n, g) => n + total(g, side(g), "Cesta", p.id),
        0,
      );
      const titles = cups.filter((c) =>
        c.teams[c.champ]?.players.some((x) => x.id === p.id),
      ).length;
      return {
        p,
        side,
        matches,
        played: matches.length,
        wins,
        points,
        titles,
        average: points / (tracked.length || 1),
        rate: wins / (matches.length || 1),
      };
    });
  return records.sort((a, b) => {
    const byName = a.p.name.localeCompare(b.p.name, "pt-BR");
    return (a[order] - b[order]) * (ascending ? 1 : -1) || byName;
  });
}

export function deleteCup(
  state: { games: Game[]; cups: Cup[]; live: Game | null },
  id: string,
) {
  state.cups = state.cups.filter((c) => c.id !== id);
  for (const g of state.games)
    if (g.cup === id) {
      g.cup = "";
      g.series = -1;
    }
  if (state.live?.cup === id) state.live = null;
}
