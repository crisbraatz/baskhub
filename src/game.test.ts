import { it, expect, describe } from "vitest";
import {
  moveAthlete,
  canScore,
  addCorrection,
  normalizeRules,
  periodCount,
  start,
  defaults,
  team,
  teamName,
  total,
  court,
  tick,
  victory,
  advanceClock,
  draw,
  schedule,
  teamCounts,
  qualifiedCounts,
  record,
  table,
  modes,
  type Player,
  type Cup,
  type Game,
} from "./game";
const player = (i: number): Player => ({
  id: String(i),
  name: "Atleta " + i,
  num: "",
  good: [],
  bad: [],
  attrs: [i % 2 ? "Alto" : "Baixo"],
});
const game = () => start([team(0), team(1)], { ...defaults });
function score(g: Game, a: number, b: number) {
  g.events = [a, b].map((value, side) => ({
    side,
    value,
    time: 0,
    kind: "Cesta",
  }));
}
describe("Partida", () => {
  it("gera nomes únicos para 16 times", () => {
    for (const style of ["Cor", "Letra", "Número"])
      expect(
        new Set(Array.from({ length: 16 }, (_, i) => teamName(style, i))).size,
      ).toBe(16);
    expect([0, 1].map((i) => teamName("Camisa", i))).toEqual([
      "Com camisa",
      "Sem camisa",
    ]);
  });
  it("só encerra com diferença mínima quando configurada", () => {
    const g = game();
    score(g, 21, 20);
    expect(victory(g)).toBe(true);
    g.rules.lead = true;
    expect(victory(g)).toBe(false);
    score(g, 22, 20);
    expect(victory(g)).toBe(true);
  });
  it("aceita jogo livre e cesta de ouro", () => {
    const g = game();
    g.rules.target = 0;
    score(g, 50, 49);
    expect(victory(g)).toBe(false);
    advanceClock(g);
    expect(victory(g)).toBe(true);
  });
  it("preserva o ponto do titular após substituição e desfaz troca", () => {
    const g = game();
    g.teams[0].players = [0, 1, 2, 3].map(player);
    g.events.push(
      { side: 0, kind: "Cesta", player: "1", time: 0, value: 2 },
      { side: 0, kind: "Troca", out: "1", player: "3", time: 2, value: 1 },
    );
    expect(court(g, 0)).toEqual(["0", "3", "2"]);
    expect(total(g, 0, "Cesta", "1")).toBe(2);
    g.events.pop();
    expect(court(g, 0)).toContain("1");
  });
  it("congela no instante da violação mesmo após recarregar", () => {
    const g = game();
    g.last = 100;
    tick(g, 30000);
    expect(g.shot).toBe(0);
    expect(g.remaining).toBe(576000);
    tick(g, 40000);
    expect(g.elapsed).toBe(24000);
  });
  it("pedido não consome tempo de posse ou partida", () => {
    const g = game();
    g.last = 1;
    g.timeout = 30000;
    tick(g, 31000);
    expect(g.elapsed).toBe(0);
    expect(g.shot).toBe(24000);
    expect(g.last).toBe(0);
  });
  it("prioriza fim de período e reinicia os relógios", () => {
    const g = game();
    g.rules.periods = 2;
    g.remaining = 12000;
    g.last = 1;
    tick(g, 12001);
    expect(g.notice).toBe("Fim do período");
    advanceClock(g);
    expect(g.remaining).toBe(600000);
    expect(g.period).toBe(2);
  });
  it("prorroga por dois minutos", () => {
    const g = game();
    g.rules.tie = "Prorrogação";
    advanceClock(g);
    expect(g.remaining).toBe(120000);
  });
  it("distribui sem duplicatas e equilibra altura", () => {
    const groups = draw(
      Array.from({ length: 8 }, (_, i) => player(i)),
      4,
      ["Altura"],
    );
    expect(new Set(groups.flat()).size).toBe(8);
    for (const t of groups)
      expect(new Set(t.map((p) => p.attrs[0])).size).toBe(2);
  });
});
function competition(n: number, mode = 0, best = 1) {
  const c: Cup = {
    name: "Teste",
    id: "c",
    mode: modes[mode],
    best,
    teams: Array.from({ length: n }, (_, i) => team(i)),
    rules: defaults,
    series: [],
    champ: -1,
    qualify: 2,
    queue: [],
    limit: 2,
    streak: 0,
    king: -1,
  };
  schedule(c);
  const games: Game[] = [];
  function play(winner = 0) {
    const g = start(
      [],
      defaults,
      "c",
      c.series.findIndex((s) => s.winner < 0),
    );
    g.winner = winner;
    score(g, winner ? 1 : 2, winner ? 2 : 1);
    games.push(g);
    record(c, g, games);
  }
  return { c, games, play };
}
describe("Campeonatos", () => {
  it.each(Array.from({ length: 8 }, (_, i) => (i + 1) * 2))(
    "elimina %i times sem confronto duplicado ou rodada travada",
    (n) => {
      const { c, play } = competition(n);
      for (let i = 1; i < n; i++) play();
      expect(c.champ).toBe(0);
      expect(c.series.every((s) => s.winner >= 0)).toBe(true);
    },
  );
  it.each([3, 5, 7])("melhor de %i exige maioria", (n) => {
    let { c, play } = competition(2, 1, n);
    for (let i = 0; i < n - 1; i++) play(i % 2);
    expect(c.champ).toBe(-1);
    play(1);
    expect(c.champ).toBe(1);
  });
  it.each([3, 4, 5, 6])("todos contra todos com %i times", (n) => {
    const { c, play, games } = competition(n, 2);
    const pairs = c.series.map((s) => [s.a, s.b].sort().join());
    expect(new Set(pairs).size).toBe((n * (n - 1)) / 2);
    pairs.forEach(() => play());
    expect(table(c, games).every((x) => x.w + x.l === n - 1)).toBe(true);
    expect(c.champ).toBeGreaterThanOrEqual(0);
  });
  it("classifica 2 e mantém tabela após playoffs", () => {
    const { c, play, games } = competition(4, 3, 3);
    for (let i = 0; i < 6; i++) play();
    const ranking = table(c, games);
    expect(c.series[6].a).toBe(ranking[0].id);
    for (let i = 0; i < 2; i++) play();
    expect(c.champ).toBe(ranking[0].id);
    expect(table(c, games)).toEqual(ranking);
  });
  it("rei da quadra respeita o limite de vitórias", () => {
    const { c, play } = competition(4, 4);
    play();
    expect(c.series[1].a).toBe(0);
    play();
    expect(c.queue).toEqual([2, 0]);
    expect(c.series[2].a).toBe(3);
  });
  it("restringe quantidades de times e classificados por formato", () => {
    expect(teamCounts(modes[0])).toEqual([2, 4, 6, 8, 10, 12, 14, 16]);
    expect(teamCounts(modes[1])).toEqual([2, 4, 6, 8, 10, 12, 14, 16]);
    expect(teamCounts(modes[2])).toContain(3);
    expect(teamCounts(modes[2])[0]).toBe(2);
    expect(teamCounts(modes[3])[0]).toBe(3);
    expect(teamCounts(modes[3])).toContain(5);
    expect(qualifiedCounts(3)).toEqual([2]);
    expect(qualifiedCounts(4)).toEqual([2]);
    expect(qualifiedCounts(5)).toEqual([2, 4]);
    expect(qualifiedCounts(7)).toEqual([2, 4, 6]);
    expect(() => competition(3, 0)).toThrow();
    expect(() => competition(5, 1, 3)).toThrow();
    expect(() => {
      const c: Cup = {
        name: "Teste",
        id: "bad",
        mode: modes[3],
        best: 3,
        teams: Array.from({ length: 4 }, (_, i) => team(i)),
        rules: defaults,
        series: [],
        champ: -1,
        qualify: 4,
        queue: [],
        limit: 0,
        streak: 0,
        king: -1,
      };
      schedule(c);
    }).toThrow();
  });
  it("aceita número ímpar de times em classificação + playoffs com classificados pares", () => {
    const c: Cup = {
      name: "Liga",
      id: "odd",
      mode: modes[3],
      best: 1,
      teams: Array.from({ length: 5 }, (_, i) => team(i)),
      rules: defaults,
      series: [],
      champ: -1,
      qualify: 4,
      queue: [],
      limit: 0,
      streak: 0,
      king: -1,
    };
    schedule(c);
    expect(c.series).toHaveLength(10);
  });
  it.each([5, 6, 7, 8, 9, 10, 12, 16])(
    "evita jogos seguidos para o mesmo time com %i times em todos contra todos",
    (n) => {
      const { c } = competition(n, 2);
      for (let i = 1; i < c.series.length; i++) {
        const prev = [c.series[i - 1].a, c.series[i - 1].b];
        const curr = [c.series[i].a, c.series[i].b];
        expect(curr.some((id) => prev.includes(id))).toBe(false);
      }
    },
  );
  it("organiza chaves em padrão de torneio dando descanso entre quartas e semifinais", () => {
    const { c, play } = competition(8, 0);
    expect(c.series.map((s) => [s.a, s.b])).toEqual([
      [0, 7],
      [3, 4],
      [1, 6],
      [2, 5],
    ]);
    for (let i = 0; i < 4; i++) play(0);
    // Semifinal 1 usa vencedores dos dois primeiros jogos (que descansaram durante os jogos 3 e 4)
    expect([c.series[4].a, c.series[4].b]).toEqual([0, 3]);
    expect([c.series[5].a, c.series[5].b]).toEqual([1, 2]);
  });
  it("sorteia confrontos preservando todos os times e o descanso entre jogos", () => {
    const c: Cup = {
      name: "Sorteado",
      id: "rand",
      mode: modes[2],
      best: 1,
      teams: Array.from({ length: 6 }, (_, i) => team(i)),
      rules: defaults,
      series: [],
      champ: -1,
      qualify: 2,
      queue: [],
      limit: 0,
      streak: 0,
      king: -1,
    };
    schedule(c, true);
    expect(c.series).toHaveLength(15);
    expect(
      new Set(c.series.map((s) => [s.a, s.b].sort((a, b) => a - b).join("-")))
        .size,
    ).toBe(15);
    for (let i = 1; i < c.series.length; i++) {
      const prev = [c.series[i - 1].a, c.series[i - 1].b];
      const curr = [c.series[i].a, c.series[i].b];
      expect(curr.some((id) => prev.includes(id))).toBe(false);
    }
  });
});
it("registra correções sem horário e sem modificar lances antigos", () => {
  const g = game();
  score(g, 2, 5);
  addCorrection(g, 0, 2);
  expect(g.events[2]).toMatchObject({ manual: true, value: 2 });
  expect(total(g, 0)).toBe(4);
  expect(total(g, 1)).toBe(5);
  addCorrection(g, 0, 3);
  expect(g.events).toHaveLength(3);
});
it("bloqueia cestas com relógio parado, durante o pedido e ao fim da posse", () => {
  const g = game();
  expect(canScore(g)).toBe(false);
  g.last = 1;
  expect(canScore(g)).toBe(true);
  g.timeout = 100;
  expect(canScore(g)).toBe(false);
  g.timeout = 0;
  tick(g, 24001);
  expect(canScore(g)).toBe(false);
});
it("reinicia pedidos e faltas por time a cada período e preserva totais", () => {
  const g = game();
  g.rules.periods = 2;
  for (const kind of ["Tempo", "Falta"] as const) {
    g.events.push({ kind, side: 0, period: 1, time: 25, value: 1 });
    expect(periodCount(g, 0, kind)).toBe(1);
    expect(periodCount(g, 1, kind)).toBe(0);
  }
  advanceClock(g);
  expect(periodCount(g, 0, "Tempo")).toBe(0);
  expect(periodCount(g, 0, "Falta")).toBe(0);
  expect(total(g, 0, "Tempo")).toBe(1);
});
it("normaliza configurações antigas nos novos jogos", () => {
  expect(
    normalizeRules({
      ...defaults,
      size: 4,
      bench: true,
      minutes: 0,
      periods: 4,
      individual: true,
      shot: 12,
      timeouts: 4,
      tie: "Empate",
    }),
  ).toMatchObject({
    bench: false,
    periods: 1,
    fouls: 5,
    individual: false,
    shot: 24,
    timeouts: 1,
    tie: "Cesta de ouro",
  });
});
it("não encerra empatado e respeita a margem após o tempo regulamentar", () => {
  const g = game();
  g.remaining = 0;
  expect(victory(g)).toBe(false);
  score(g, 10, 9);
  expect(victory(g)).toBe(true);
  g.rules.lead = true;
  expect(victory(g)).toBe(false);
  advanceClock(g);
  expect(victory(g)).toBe(false);
  score(g, 11, 9);
  expect(victory(g)).toBe(true);
});
it("aplica a duração escolhida em cada tempo extra", () => {
  const g = game();
  g.rules.tie = "Prorrogação";
  g.rules.extra = 4;
  advanceClock(g);
  expect(g.remaining).toBe(240000);
  expect(g.shot).toBe(24000);
});

describe("Escalação parcial", () => {
  const teams = [
    { ...team(0), players: [player(0), player(1)] },
    { ...team(1), players: [] as Player[] },
  ];
  it("sorteia só os atletas conhecidos, sem duplicar ou inventar titulares", () => {
    const groups = draw(teams[0].players, 2, []);
    expect(groups.map((g) => g.length)).toEqual([1, 1]);
    expect(
      groups
        .flat()
        .map((p) => p.id)
        .sort(),
    ).toEqual(["0", "1"]);
  });
  it("move para outra equipe sem alterar a escalação original", () => {
    const next = moveAthlete(
      teams,
      { team: 0, index: 1 },
      { team: 1 },
      defaults,
    );
    expect(next.map((t) => t.players.map((p) => p.id))).toEqual([["0"], ["1"]]);
    expect(teams[0].players).toHaveLength(2);
  });
  it("permite trocar de lugar em equipes cheias, mas não exceder a capacidade", () => {
    const rules = { ...defaults, size: 1 };
    const pair = moveAthlete(teams, { team: 0, index: 1 }, { team: 1 }, rules);
    expect(moveAthlete(pair, { team: 0, index: 0 }, { team: 1 }, rules)).toBe(
      pair,
    );
    const swapped = moveAthlete(
      pair,
      { team: 0, index: 0 },
      { team: 1, index: 0 },
      rules,
    );
    expect(swapped.map((t) => t.players[0].id)).toEqual(["1", "0"]);
  });
  it("troca titular e reserva no mesmo time", () => {
    const rules = { ...defaults, bench: true };
    const lineup = [{ ...team(0), players: [0, 1, 2, 3].map(player) }, team(1)];
    const next = moveAthlete(
      lineup,
      { team: 0, index: 3 },
      { team: 0, index: 0 },
      rules,
    );
    expect(court(start(next, rules), 0)).toEqual(["3", "1", "2"]);
  });
});
