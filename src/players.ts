import type { Player } from "./game";
export const attributes = {
  Altura: ["Baixo", "Médio", "Grande", "Gigante"],
  Peso: ["Leve", "Médio", "Forte", "Pesado"],
  Posição: ["Armador", "Ala-armador", "Ala", "Ala-pivô", "Pivô", "Versátil"],
  Nível: ["Iniciante", "Casual", "Intermediário", "Avançado", "Destaque"],
};
export const ranges = [
  ["Até 1,69 m", "1,70 a 1,79 m", "1,80 a 1,99 m", "2 m ou mais"],
  ["Até 64 kg", "65 a 79 kg", "80 a 94 kg", "95 kg ou mais"],
];
export function cupLetters(value: string) {
  return value
    .normalize("NFC")
    .replace(/\s/g, " ")
    .replace(/[^a-záàâãéêíóôõúüç0-9 ]/gi, "");
}
export function letters(value: string) {
  return cupLetters(value).replace(/[0-9]/g, "");
}
export function displayName(value: string) {
  return capitalize(letters(value));
}
export function cupName(value: string) {
  return capitalize(cupLetters(value));
}
function capitalize(value: string) {
  return value
    .trim()
    .toLocaleLowerCase("pt-BR")
    .split(/ +/)
    .map((w, i) =>
      i && ["de", "da", "do", "das", "dos", "e"].includes(w)
        ? w
        : w.charAt(0).toLocaleUpperCase("pt-BR") + w.slice(1),
    )
    .join(" ");
}
export function initials(p: Pick<Player, "name" | "num">) {
  const names = p.name.trim().split(/\s+/);
  return p.name.trim()
    ? (
        names[0][0] + (names.length > 1 ? names[names.length - 1][0] : "")
      ).toLocaleUpperCase("pt-BR")
    : p.num;
}

export const skills = [
  "Arremesso",
  "Finalização",
  "Rebote",
  "Assistência",
  "Roubo",
  "Toco",
  "Defesa",
  "Ataque",
  "Drible",
];
export function normalized(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLocaleLowerCase("pt-BR")
    .trim()
    .replace(/\s+/g, " ");
}
export function playerError(p: Player, roster: Player[]) {
  const name = normalized(displayName(p.name));
  if (!name.includes(" ")) return "Informe nome e sobrenome.";
  if (p.num && !/^\d{1,2}$/.test(p.num))
    return "Use até dois dígitos no número da camisa.";
  const others = roster.filter((other) => other.id !== p.id);
  if (
    others.some(
      (other) => normalized(other.name) === name && (!p.num || !other.num),
    )
  )
    return "Para repetir o nome, informe camisas diferentes nos dois cadastros.";
  if (
    p.num &&
    others.some((other) => other.num && Number(other.num) === Number(p.num))
  )
    return "Esse número de camisa já está em uso.";
  return "";
}
export function supportedSkills(list: string[]) {
  return [
    ...new Set(
      list
        .map((s) => (s === "Passe" ? "Assistência" : s))
        .filter((s) => skills.includes(s)),
    ),
  ].slice(0, 3);
}
