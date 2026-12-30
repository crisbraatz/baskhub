import { Rosters } from "./Rosters";
import { activeCup } from "./records";
import { ask } from "./Notice";
import { useState } from "react";
import { ArrowUpRight, Minus, Plus, Shuffle, X } from "lucide-react";
import { Editor, tags } from "./Editor";
import { cupName, cupLetters, attributes } from "./players";
import { Avatar, Choice, Num, Toggle, Title } from "./ui";
import { db, focus, format, label, go } from "./store";
import { unlock } from "./Live";
import {
  draw,
  modes,
  normalizeRules,
  schedule,
  teamCounts,
  qualifiedCounts,
  start,
  team,
  teamName,
  uid,
  type Cup,
  type Rules,
  type Team,
  type Player,
} from "./game";
let mode = "Jogo rápido";
function resumeCup() {
  const current = activeCup(db.cups);
  if (!current) return false;
  focus.cup = current;
  go("Campeonato");
  return true;
}
export function setup(s: string) {
  if (s === "Campeonato" && resumeCup()) return;
  mode = s;
  go("Configurar");
}
export function launch(teams: Team[], rules: Rules, c = "", series = -1) {
  if (db.live) {
    void ask(
      "Partida em andamento",
      "Retome a partida em Jogos e finalize ou cancele antes de começar outra.",
    );
    return;
  }
  const available = new Set(
    db.players.filter((p) => !p.inactive).map((p) => p.id),
  );
  const missing = teams
    .flatMap((t) => t.players)
    .filter((p) => !available.has(p.id));
  if (missing.length) {
    void ask(
      "Escalação indisponível",
      "Para jogar com " +
        missing.map((p) => p.name).join(", ") +
        ", reative o cadastro em Atletas → Filtros → Mostrar desativados.",
    );
    return;
  }
  unlock();
  db.live = start(structuredClone(teams), normalizeRules(rules), c, series);
  db.rules = { ...db.live.rules };
  go("Partida");
}
function Count({
  title,
  options,
  value,
  on,
}: {
  title: string;
  options: number[];
  value: number;
  on: (n: number) => void;
}) {
  const i = options.indexOf(value);
  return (
    <div className="countField">
      <span>{title}</span>
      <button
        aria-label={"Diminuir " + title.toLowerCase()}
        disabled={i <= 0}
        onClick={() => on(options[i - 1])}
      >
        <Minus />
      </button>
      <output aria-label={title}>{value}</output>
      <button
        aria-label={"Aumentar " + title.toLowerCase()}
        disabled={i >= options.length - 1}
        onClick={() => on(options[i + 1])}
      >
        <Plus />
      </button>
    </div>
  );
}
export function Setup() {
  const quick = mode === "Jogo rápido";
  const [r, set] = useState(() => normalizeRules(db.rules)),
    [name, title] = useState(""),
    [type, kind] = useState(modes[0]),
    [count, num] = useState(quick ? 2 : 4),
    [style, rename] = useState(quick ? "Cor" : "Letra"),
    [teams, update] = useState(() =>
      Array.from({ length: 16 }, (_, i) => team(i, style)),
    ),
    [best, length] = useState(3),
    [qualify, cut] = useState(2);
  const [roll, reroll] = useState(0),
    [random, auto] = useState(false),
    [pool, fill] = useState<Player[]>([]),
    [criteria, select] = useState<string[]>([]),
    [editor, open] = useState(-2),
    [ready, done] = useState(false);
  const active = teams
    .slice(0, count)
    .map((t) => (random && !pool.length ? { ...t, players: [] } : t));
  const needsDraw = random && pool.length > 0 && !ready;
  function switchDraw() {
    auto(!random);
    if (!random) fill(active.flatMap((t) => t.players));
    else if (!ready)
      update(
        teams.map((t, i) => ({
          ...t,
          players: pool.filter((_, j) => j % count === i),
        })),
      );
    done(false);
  }
  function resize(n: number) {
    if (count === n) return;
    num(n);
    done(false);
    const nextQualifiers = qualifiedCounts(n);
    if (nextQualifiers.length && !nextQualifiers.includes(qualify))
      cut(nextQualifiers.at(-1)!);
    if (style === "Camisa") names("Letra");
  }
  const qualifiers = qualifiedCounts(count);
  const qualified = qualifiers.includes(qualify)
    ? qualify
    : (qualifiers.at(-1) ?? 0);
  function patch(i: number, data: Partial<Team>) {
    update(teams.map((t, j) => (i === j ? { ...t, ...data } : t)));
  }
  function names(s: string) {
    rename(s);
    update(
      teams.map((t, i) => ({
        ...t,
        name: teamName(s === "Sem camisa" ? "Camisa" : s, i),
      })),
    );
  }
  const used = random ? pool : active.flatMap((t) => t.players);
  const limit = r.minutes ? (r.target ? "Ambos" : "Minutos") : "Meta de pontos";
  const valid =
    !needsDraw &&
    active.every(
      (t) => t.name.trim() && (r.bench || t.players.length <= r.size),
    ) &&
    new Set(active.map((t) => t.name.trim())).size === count;
  function submit() {
    if (quick) return launch(active, r);
    if (resumeCup()) return;
    const cup: Cup = {
      id: uid(),
      name: cupName(name) || mode + " " + (db.cups.length + 1),
      mode: type,
      teams: active,
      rules: r,
      best: [modes[1], modes[3]].includes(type) ? best : 1,
      qualify: qualified,
      series: [],
      champ: -1,
      queue: [],
      limit: 0,
      streak: 0,
      king: -1,
    };
    schedule(cup, true);
    focus.cup = cup;
    db.cups.unshift(cup);
    go("Campeonato");
  }
  const field = (k: keyof Rules, text: string, max = 99, min = 0) => (
    <Num
      title={text}
      value={Number(r[k])}
      on={(n) => set({ ...r, [k]: n })}
      max={max}
      min={min}
    />
  );
  const toggle = (k: keyof Rules, text: string) => (
    <Toggle title={text} value={!!r[k]} on={() => set({ ...r, [k]: !r[k] })} />
  );
  return (
    <>
      <Title text={mode} />
      {!quick && (
        <section>
          <input
            placeholder="Nome do campeonato"
            value={name}
            maxLength={40}
            onChange={(e) => title(cupLetters(e.target.value))}
            onBlur={() => title(cupName(name))}
          />
          <Choice
            items={modes.slice(0, 4)}
            value={type}
            on={(m) => {
              kind(m);
              resize(teamCounts(m).find((n) => n >= count) ?? 16);
              if (m === modes[1] && best === 1) length(3);
            }}
          />
          <Count
            title="Times"
            value={count}
            options={teamCounts(type)}
            on={resize}
          />
          {type === modes[3] && (
            <Count
              title="Classificados"
              value={qualified}
              options={qualifiers}
              on={cut}
            />
          )}
          {[modes[1], modes[3]].includes(type) && (
            <>
              <h4>Melhor de</h4>
              <Choice
                items={type === modes[1] ? [3, 5, 7] : [1, 3, 5, 7]}
                value={best}
                on={length}
              />
            </>
          )}
        </section>
      )}
      {quick && (
        <button className="primary" disabled={!valid} onClick={submit}>
          Jogar agora • {format(r)} {r.target ? "até " + r.target : ""}
          <ArrowUpRight />
        </button>
      )}
      <section>
        <h2>Formato</h2>
        <Choice
          items={[1, 2, 3, 4, 5].map((n) => n + "×" + n)}
          value={format(r)}
          on={(v) => {
            done(false);
            const size = +v[0];
            if (size === 1 && random) switchDraw();
            set({
              ...r,
              size,
              three: size > 3,
              target: [0, 11, 15, 21, 21, 0][size],
              minutes: size === 3 ? 10 : size === 5 ? 20 : 0,
              periods: 1,
              bench: [3, 5].includes(size) && r.bench,
            });
          }}
        />
        <h4>Pontos por cesta</h4>
        <Choice
          items={["1 e 2", "1, 2 e 3"]}
          value={r.three ? "1, 2 e 3" : "1 e 2"}
          on={(v) => set({ ...r, three: v.includes("3") })}
        />
        <h4>Jogar por</h4>
        <Choice
          items={["Meta de pontos", "Minutos", "Ambos"]}
          value={limit}
          on={(v) =>
            set({
              ...r,
              target: v === "Minutos" ? 0 : r.target || 21,
              minutes: v === "Meta de pontos" ? 0 : r.minutes || 10,
              periods: v === "Meta de pontos" ? 1 : r.periods,
            })
          }
        />
        {!!r.target && field("target", "Meta de pontos", 999, 1)}
        {!!r.minutes &&
          field(
            "minutes",
            r.periods > 1 ? "Minutos por período" : "Minutos de jogo",
            180,
            1,
          )}
        <Toggle
          title="Controle de posse · 24 s"
          value={!!r.shot}
          on={() => set({ ...r, shot: r.shot ? 0 : 24 })}
        />
        {!!r.minutes && (
          <>
            <Toggle
              title="Múltiplos períodos"
              value={r.periods > 1}
              on={() => set({ ...r, periods: r.periods > 1 ? 1 : 2 })}
            />
            {r.periods > 1 && (
              <Choice
                items={[2, 4]}
                value={r.periods}
                on={(periods) => set({ ...r, periods })}
              />
            )}
          </>
        )}
        {toggle("track", "Registrar quem pontuou")}
        {r.track && (
          <small>
            Cadastre apenas os atletas que conhecer. Você pode registrar cestas
            sem autor.
          </small>
        )}
        <Toggle
          title="Registrar faltas · 5 por time por período"
          value={!!r.fouls}
          on={() => set({ ...r, fouls: r.fouls ? 0 : 5 })}
        />
        <Toggle
          title="Pedidos de tempo · 1 por time por período"
          value={!!r.timeouts}
          on={() => set({ ...r, timeouts: r.timeouts ? 0 : 1 })}
        />
        <h4>Desempate</h4>
        {!!r.minutes && (
          <>
            <Choice
              items={["Cesta de ouro", "Tempo extra"]}
              value={r.tie === "Prorrogação" ? "Tempo extra" : r.tie}
              on={(v) =>
                set({ ...r, tie: v === "Tempo extra" ? "Prorrogação" : v })
              }
            />
            {r.tie === "Prorrogação" &&
              field("extra", "Minutos de tempo extra", 30, 1)}
          </>
        )}
        {toggle("lead", "Vencer por 2")}
        {r.lead && (
          <small>
            O jogo continua até um time abrir pelo menos dois pontos de
            vantagem.
          </small>
        )}
      </section>
      <section>
        <h2>Times</h2>
        <Choice
          items={
            quick
              ? ["Cor", "Número", "Sem camisa"]
              : ["Letra", "Número", "Cor", ...(count === 2 ? ["Camisa"] : [])]
          }
          value={style}
          on={names}
        />
        {[3, 5].includes(r.size) &&
          toggle("bench", "Permitir banco de reservas")}
        {r.size !== 1 && (
          <Toggle title="Sortear atletas" value={random} on={switchDraw} />
        )}
        {random && (
          <>
            <h4>
              {pool.length} {pool.length === 1 ? "atleta" : "atletas"} para
              sortear
            </h4>
            <div className="roster">
              {pool.map((p) => (
                <div className="athleteRow" key={p.id}>
                  <Avatar player={p} />
                  <span className="rosterName">{label(p)}</span>
                  <button
                    aria-label={"Remover " + label(p)}
                    onClick={() => {
                      fill(pool.filter((a) => a !== p));
                      done(false);
                    }}
                  >
                    <X />
                  </button>
                </div>
              ))}
              {(r.bench || pool.length < count * r.size) && (
                <button onClick={() => open(-1)}>
                  <Plus />
                  Adicionar atleta
                </button>
              )}
            </div>
            {!r.bench && pool.length > count * r.size && (
              <small>Remova os atletas excedentes para sortear.</small>
            )}
            <h4>Equilibrar por</h4>
            <small>Sem seleção, o sorteio é totalmente aleatório.</small>
            {tags([...Object.keys(attributes), "Técnica"], criteria, (next) => {
              select(next);
              done(false);
            })}
            <button
              className="primary"
              disabled={
                !pool.length || (!r.bench && pool.length > count * r.size)
              }
              onClick={() => {
                let groups = draw(pool, count, criteria);
                update(
                  teams.map((t, i) => ({ ...t, players: groups[i] || [] })),
                );
                reroll(roll + 1);
                done(true);
              }}
            >
              <Shuffle />
              {ready ? "Sortear novamente" : "Sortear"}
            </button>
          </>
        )}
      </section>
      {(!random || ready) && (
        <>
          <Rosters
            key={roll}
            teams={teams}
            count={count}
            rules={r}
            random={random}
            update={update}
            add={open}
            title={(t, i) =>
              quick ? (
                <h3 className="teamLabel">
                  <span style={{ background: t.color }} />
                  {t.name}
                </h3>
              ) : (
                <div className="flex">
                  <input
                    type="color"
                    aria-label="Cor"
                    value={t.color}
                    onChange={(e) => patch(i, { color: e.target.value })}
                  />
                  <input
                    value={t.name}
                    maxLength={24}
                    onChange={(e) => patch(i, { name: e.target.value })}
                  />
                </div>
              )
            }
          />
          {random && (
            <button className="manualTeams" onClick={switchDraw}>
              Ajustar times manualmente
            </button>
          )}
        </>
      )}
      {!needsDraw && (
        <>
          {!valid && (
            <p>
              {quick
                ? "Confira a quantidade de atletas de cada time."
                : "Confira os nomes dos times e a quantidade de atletas."}
            </p>
          )}
          <button className="primary" disabled={!valid} onClick={submit}>
            {quick ? "Iniciar jogo" : "Criar campeonato"}
            <ArrowUpRight />
          </button>
        </>
      )}
      {editor !== -2 && (
        <Editor
          used={used}
          close={() => open(-2)}
          add={(p) => {
            if (editor < 0) {
              fill([...pool, p]);
              done(false);
            } else patch(editor, { players: [...teams[editor].players, p] });
          }}
        />
      )}
    </>
  );
}
