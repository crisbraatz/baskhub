import { describe, it, expect } from "vitest";
import { team, defaults, start, modes, type Player, type Cup } from "./game";
import { playerError, skills, supportedSkills } from "./players";
import {
  activeCup,
  clearHistory,
  deleteCup,
  initialFilters,
  playerList,
  type Order,
} from "./records";

const ana: Player = {
  id: "1",
  name: "Ana Sá",
  num: "07",
  attrs: ["Médio", "Leve", "Armador", "Destaque"],
  good: ["Defesa"],
  bad: [],
};
const cris = {
  ...ana,
  id: "2",
  name: "Cris Lima",
  num: "10",
  attrs: ["Grande", "Forte", "Pivô", "Casual"],
};
const teams = [
  { ...team(0), players: [ana] },
  { ...team(1), players: [cris] },
];
const cup: Cup = {
  id: "cup",
  name: "Copa",
  teams,
  rules: defaults,
  champ: 1,
  mode: modes[0],
  series: [],
  queue: [],
  king: -1,
  streak: 0,
  limit: 0,
  best: 1,
  qualify: 2,
};
const first = start(teams, { ...defaults, track: true });
first.winner = 0;
first.events = [
  { kind: "Cesta", player: ana.id, side: 0, value: 3, time: 0 },
  { kind: "Cesta", player: cris.id, side: 1, value: 1, time: 0 },
];
const other = start([team(0), teams[1]], defaults);
other.winner = 0;

describe("Cadastro", () => {
  it.each(["", "Ana", "Ana   ", "  123 ", "Ana 9"])(
    "exige sobrenome em %s",
    (name) => expect(playerError({ ...ana, name }, [])).toMatch(/sobrenome/),
  );
  it.each(["7", "07"])("não repete a camisa %s", (num) =>
    expect(playerError({ ...cris, num }, [ana])).toMatch(/camisa/),
  );
  it("rejeita três dígitos", () =>
    expect(playerError({ ...cris, num: "100" }, [ana])).toMatch(/dígitos/));
  it("permite camisa em branco e edição do próprio atleta", () => {
    expect(playerError({ ...cris, num: "" }, [{ ...ana, num: "" }])).toBe("");
    expect(playerError(ana, [ana, cris])).toBe("");
  });
  it("aceita homônimos com camisas distintas", () =>
    expect(playerError({ ...cris, name: " ana SA " }, [ana])).toBe(""));
  it("exige números de ambos os homônimos", () =>
    expect(
      playerError({ ...cris, num: "", name: " ana    SA " }, [ana]),
    ).toMatch(/camisas diferentes/i));
  it("mantém apenas os nove fundamentos escolhidos", () => {
    expect(skills).toEqual([
      "Arremesso",
      "Finalização",
      "Rebote",
      "Assistência",
      "Roubo",
      "Toco",
      "Defesa",
      "Ataque",
      "Drible",
    ]);
    expect(supportedSkills(["Passe", "Força", "Defesa"])).toEqual([
      "Assistência",
      "Defesa",
    ]);
  });
});
describe("Classificação dos atletas", () => {
  const list = (order: Order, ascending: boolean) =>
    playerList([ana, cris], [first, other], [cup], {
      ...initialFilters,
      order,
      ascending,
    });
  it.each([
    ["rate", ana],
    ["average", ana],
    ["titles", cris],
  ] as const)("ordena por %s nos dois sentidos", (field, leader) => {
    expect(list(field, false)[0].p).toBe(leader);
    expect(list(field, true)[1].p).toBe(leader);
  });
  it("usa apenas jogos com autoria na média", () =>
    expect(list("average", false)[1]).toMatchObject({
      played: 2,
      points: 1,
      average: 1,
      titles: 1,
      rate: 0,
    }));
  it("combina pesquisa por nome, posição e nível", () => {
    const f = {
      ...initialFilters,
      search: "Sa",
      position: "Armador",
      level: "Destaque",
    };
    expect(playerList([ana, cris], [], [], f).map((x) => x.p)).toEqual([ana]);
    expect(playerList([ana, cris], [], [], { ...f, level: "Casual" })).toEqual(
      [],
    );
  });
});
describe("Histórico", () => {
  it("identifica o campeonato em aberto e libera um novo após o título", () => {
    const open = { ...cup, champ: -1 };
    expect(activeCup([cup, open])).toBe(open);
    expect(activeCup([cup])).toBeUndefined();
  });
  it("zera apenas jogos e campeonatos, sem alterar a origem", () => {
    const data = {
      games: [first],
      cups: [cup],
      live: other,
      players: [ana],
      voice: true,
    };
    expect(clearHistory(data)).toEqual({
      ...data,
      games: [],
      cups: [],
      live: null,
    });
    expect(data.games).toHaveLength(1);
  });
  it("exclui o campeonato, preserva partidas concluídas e libera nova criação", () => {
    const open = { ...cup, id: "open", champ: -1 };
    const finished = start(teams, defaults, "open", 0);
    finished.winner = 0;
    const live = start(teams, defaults, "open", 1);
    const state = {
      games: [finished, first],
      cups: [open, cup],
      live: live as typeof live | null,
    };
    deleteCup(state, "open");
    expect(state.cups).toEqual([cup]);
    expect(activeCup(state.cups)).toBeUndefined();
    expect(state.live).toBeNull();
    expect(state.games).toHaveLength(2);
    expect(finished.cup).toBe("");
    expect(finished.series).toBe(-1);
  });
});

it("preserva o histórico ao desativar e reativar", () => {
  const inactive = { ...ana, inactive: true };
  expect(playerList([inactive], [first], [], initialFilters)).toHaveLength(0);
  expect(
    playerList([inactive], [first], [], {
      ...initialFilters,
      inactive: true,
    })[0],
  ).toMatchObject({ points: 3, played: 1, wins: 1 });
  expect(playerList([ana], [first], [], initialFilters)[0].points).toBe(3);
});
it("ordena por aproveitamento decrescente ao abrir", () => {
  expect(playerList([cris, ana], [first], [], initialFilters)[0].p).toEqual(
    ana,
  );
});
it("limpa os cadastros quando solicitado e mantém preferências", () => {
  const state = {
    players: [ana, { ...cris, inactive: true }],
    games: [first],
    cups: [cup],
    live: other,
    light: true,
  };
  expect(clearHistory(state, true)).toEqual({
    players: [],
    games: [],
    cups: [],
    live: null,
    light: true,
  });
});
