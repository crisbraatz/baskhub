import { describe, it, expect } from "vitest";
import { cupLetters, cupName, displayName, initials } from "./players";
import { backup } from "./backup";
import { defaults } from "./game";
describe("Atletas", () => {
  it.each([
    ["  cRIs    ", "Cris"],
    ["JOÃO  da  SILVA 12", "João da Silva"],
    ["áGATHA dOS   sANTOS", "Ágatha dos Santos"],
    [" *#13", ""],
    ["gonçalves", "Gonçalves"],
  ])("normaliza %s", (raw, expected) =>
    expect(displayName(raw)).toBe(expected),
  );
  it.each([
    ["  copa 3x3   dos amigos!@# ", "Copa 3x3 dos Amigos"],
    ["TORNEIO  de  VERÃO  2026!!", "Torneio de Verão 2026"],
    ["  ***---___  ", ""],
    ["liga\tda\nquadra 1", "Liga da Quadra 1"],
  ])("sanitiza nome de campeonato %s", (raw, expected) => {
    expect(cupLetters(raw)).toMatch(/^[a-záàâãéêíóôõúüç0-9 ]*$/i);
    expect(cupName(raw)).toBe(expected);
  });
  it("mostra as iniciais ou o número", () => {
    expect(initials({ name: "Luís de Sá", num: "11" })).toBe("LS");
    expect(initials({ name: "Cris", num: "" })).toBe("C");
    expect(initials({ name: "", num: "07" })).toBe("07");
  });
});
describe("Backup JSON", () => {
  const data = {
    version: 2,
    rules: defaults,
    live: null,
    cups: [],
    games: [],
    players: [],
    light: false,
    motion: true,
    sound: true,
    voice: true,
    vibrate: true,
    wake: true,
  };
  it("mantém os dados na ida e volta", () =>
    expect(backup.parse(JSON.parse(JSON.stringify(data)))).toEqual(data));
  it("lê o formato antigo sem aplicar um limite individual", () => {
    const parsed = backup.parse({
      ...data,
      version: undefined,
      rules: { ...defaults, extra: undefined, individual: 5 },
    });
    expect(parsed.rules.individual).toBe(true);
    expect(parsed.rules.extra).toBe(2);
  });
  it("recusa outros formatos", () => {
    expect(backup.safeParse({}).success).toBe(false);
    expect(backup.safeParse({ ...data, version: 4 }).success).toBe(false);
  });
});
