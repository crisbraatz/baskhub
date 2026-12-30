import { Calendar } from "./Calendar";
import {
  activeCup,
  deleteCup,
  playerList,
  initialFilters,
  orderOptions,
  type Order,
} from "./records";
import { normalized, attributes, supportedSkills } from "./players";
import { ask, NoticeHost } from "./Notice";
import { useState, useReducer } from "react";
import { createRoot } from "react-dom/client";
import {
  Sun,
  Trash2,
  Moon,
  Timer,
  SlidersHorizontal,
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  Trophy,
  Users,
  History,
  Settings,
  ArrowUpRight,
  Zap,
  Pencil,
  UserRoundX,
  UserRoundCheck,
  ShieldCheck,
  ChevronLeft,
  Plus,
  Play,
  Download,
  ChevronRight,
  CircleCheck,
  CircleX,
  Diff,
  Target,
} from "lucide-react";
import { Preferences } from "./Preferences";
import { Editor, Stars } from "./Editor";
import { Live } from "./Live";
import { Setup, setup, launch } from "./Setup";
import { Avatar, Choice, Modal, Title, Toggle } from "./ui";
import {
  db,
  subscribe,
  storageError,
  page,
  focus,
  go,
  label,
  format,
  clock,
  change,
} from "./store";
import { scores, table, total, modes, type Player, type Game } from "./game";
import "@fontsource/barlow-condensed/latin-800-italic.css";
import "@fontsource/barlow-condensed/latin-800.css";
import "@fontsource/inter/latin-500.css";
import "./theme.css";
import { poster } from "./poster";
const tabs = ["Jogos", "Campeonatos", "Atletas"];
function App() {
  const [, update] = useReducer((x) => x + 1, 0);
  subscribe(update);
  const [settings, showSettings] = useState(false);
  const live = page === "Partida";
  const nav = tabs.map((s, i) => {
    const Icon = [Timer, Trophy, Users][i];
    return (
      <button
        key={s}
        className={page === s ? "current" : ""}
        onClick={() => go(s)}
      >
        <Icon />
        {s}
      </button>
    );
  });
  return (
    <div className={(db.light ? "light " : "") + (db.motion ? "" : "still")}>
      <NoticeHost />
      {storageError && (
        <div role="alert">
          Sem espaço para salvar. Exporte o histórico nas configurações.
        </div>
      )}
      {live ? (
        <Live />
      ) : (
        <>
          <header>
            <div>
              <button
                className="brand"
                aria-label="Início"
                onClick={() => go("Início")}
              >
                <img src="./flame.png" alt="" />
                BASK<span>HUB</span>
              </button>
              <nav>{nav}</nav>
              <div className="quickTools">
                <button
                  aria-label={
                    db.light ? "Ativar tema escuro" : "Ativar tema claro"
                  }
                  onClick={() => {
                    db.light = !db.light;
                    change();
                  }}
                >
                  {db.light ? <Moon /> : <Sun />}
                </button>
                <button
                  aria-label="Configurações"
                  onClick={() => showSettings(true)}
                >
                  <Settings />
                </button>
              </div>
            </div>
          </header>
          {settings && <Preferences close={() => showSettings(false)} />}
          <main key={page}>
            {page !== "Início" && !tabs.includes(page) && (
              <button
                className="back"
                onClick={() =>
                  go(
                    page === "Campeonato"
                      ? "Campeonatos"
                      : page === "Resultado" && focus.result.cup
                        ? "Campeonato"
                        : "Início",
                  )
                }
              >
                <ChevronLeft />
                Voltar
              </button>
            )}
            {page === "Início" ? (
              <Home />
            ) : page === "Campeonatos" ? (
              <Championships />
            ) : page === "Atletas" ? (
              <Players />
            ) : page === "Jogos" ? (
              <Games />
            ) : page === "Campeonato" ? (
              <Competition />
            ) : page === "Resultado" ? (
              <Summary />
            ) : (
              <Setup />
            )}
          </main>
          <footer>{nav}</footer>
        </>
      )}
    </div>
  );
}
function Championships() {
  const [query, set] = useState("");
  const current = activeCup(db.cups);
  const results = db.cups.filter((c) =>
    normalized(c.name).includes(normalized(query)),
  );
  return (
    <>
      <Title text="Campeonatos" />
      <input
        placeholder="Buscar campeonato"
        value={query}
        onChange={(e) => set(e.target.value)}
      />
      {current ? (
        <p className="cupHint">
          <Trophy /> Conclua ou exclua {current.name} antes de iniciar outro
          campeonato.
        </p>
      ) : (
        <button className="primary" onClick={() => setup("Campeonato")}>
          <Plus />
          Novo campeonato
        </button>
      )}
      {!results.length && (
        <div className="blank">
          <Trophy />
          {query
            ? "Nenhum campeonato encontrado."
            : "Cadastre seu primeiro campeonato."}
        </div>
      )}
      {results.map((c) => (
        <button
          className="row"
          key={c.id}
          onClick={() => {
            focus.cup = c;
            go("Campeonato");
          }}
        >
          {c.name}
          <small>
            {c.champ < 0
              ? "Em andamento • " + c.mode
              : "Campeão • " + c.teams[c.champ].name}
          </small>
          <ChevronRight />
        </button>
      ))}
    </>
  );
}
function Home() {
  const current = activeCup(db.cups);
  return (
    <>
      {db.live && (
        <button className="row resume" onClick={() => go("Partida")}>
          <Play />
          Continuar partida <b>{scores(db.live).join(" × ")}</b>
        </button>
      )}
      <section className="hero">
        <div className="art">
          <i />
          <i />
          <i />
          <img src="./ball.png" />
        </div>
        <h1>
          Sua quadra.
          <br />
          <em>Suas regras.</em>
        </h1>
      </section>
      <div className="heading">
        <h2>Bora jogar?</h2>
        <span className="lines" />
      </div>
      <div className="actions">
        {["Jogo rápido", "Campeonato"].map((s, i) => {
          let Icon = [Zap, Trophy][i];
          return (
            <button key={s} onClick={() => setup(s)}>
              <Icon className="actionIcon" />
              <div>
                <h3>{s}</h3>
                <small>
                  {i === 0
                    ? "Configure e jogue"
                    : current
                      ? "Continuar campeonato"
                      : "Monte sua tabela"}
                </small>
              </div>
              <ArrowUpRight />
            </button>
          );
        })}
      </div>
      <Games home />
      <aside className="localInfo">
        <ShieldCheck />
        <div>
          <b>Grátis, sem conta e sem anúncios</b>
          <p>
            Após o primeiro acesso, você pode jogar sem internet. O BaskHub não
            coleta seus dados. Atletas e partidas ficam neste navegador.
          </p>
        </div>
      </aside>
      <p className="credit">
        Desenvolvido por{" "}
        <a
          href="https://github.com/crisbraatz"
          target="_blank"
          rel="noopener noreferrer"
        >
          crisbraatz
        </a>
      </p>
    </>
  );
}
function Games({ home = false }) {
  const [filter, set] = useState("Todos");
  return (
    <>
      <div className="heading">
        <h2>Últimas partidas</h2>
        {home && (
          <button onClick={() => go("Jogos")}>
            Ver tudo <ChevronRight />
          </button>
        )}
      </div>
      {!home && (
        <Choice
          items={["Todos", "1×1", "2×2", "3×3", "4×4", "5×5"]}
          value={filter}
          on={set}
        />
      )}
      {db.live && !home && (
        <button className="row" onClick={() => go("Partida")}>
          Retomar partida <Play />
        </button>
      )}
      <List
        games={db.games
          .filter((g) => filter === "Todos" || format(g.rules) === filter)
          .slice(0, home ? 5 : undefined)}
      />
    </>
  );
}
function List({ games }: { games: Game[] }) {
  return (
    <>
      {games.length ? (
        games.map((g) => (
          <button
            key={g.id}
            className="row"
            onClick={() => {
              focus.result = g;
              focus.cup = db.cups.find((c) => c.id === g.cup)!;
              go("Resultado");
            }}
          >
            <small>
              {format(g.rules)} • {new Date(g.date).toLocaleDateString("pt-BR")}
            </small>
            {g.teams[0].name} <b>{scores(g).join(" × ")}</b> {g.teams[1].name}
            <ChevronRight />
          </button>
        ))
      ) : (
        <div className="blank">
          <History />
          As partidas finalizadas aparecerão aqui.
        </div>
      )}
    </>
  );
}
function Players() {
  const [editing, set] = useState<Player | null | undefined>(),
    [filters, update] = useState(initialFilters),
    [draft, expand] = useState<typeof initialFilters | null>(null);
  const results = playerList(db.players, db.games, db.cups, filters);
  const patch = (values: Partial<typeof filters>) =>
    update({ ...filters, ...values });
  const revise = (values: Partial<typeof initialFilters>) =>
    expand(draft ? { ...draft, ...values } : null);
  const filtered = !!(
    filters.inactive ||
    filters.level ||
    filters.position ||
    filters.search
  );
  return (
    <>
      <Title text="Atletas" />
      <div className="searchTools">
        <input
          placeholder="Buscar atleta"
          value={filters.search}
          onChange={(e) => patch({ search: e.target.value })}
        />
        <button
          aria-expanded={!!draft}
          aria-label="Filtros"
          onClick={() => expand(filters)}
        >
          <SlidersHorizontal />
          Filtros
        </button>
      </div>
      {draft && (
        <Modal close={() => expand(null)}>
          <h2>Filtros</h2>
          <div className="filters">
            <h4>Ordenar por</h4>
            <div className="flex">
              {(Object.keys(orderOptions) as Order[]).map((order) => (
                <button
                  key={order}
                  aria-pressed={draft.order === order}
                  onClick={() => revise({ order })}
                >
                  {orderOptions[order]}
                </button>
              ))}
            </div>
            <div className="flex">
              {[false, true].map((ascending) => (
                <button
                  key={String(ascending)}
                  aria-pressed={draft.ascending === ascending}
                  onClick={() => revise({ ascending })}
                >
                  {ascending ? <ArrowUpNarrowWide /> : <ArrowDownWideNarrow />}
                  {ascending ? "Crescente" : "Decrescente"}
                </button>
              ))}
            </div>
            <h4>Posição</h4>
            <div className="flex">
              {attributes.Posição.map((position) => (
                <button
                  key={position}
                  aria-pressed={draft.position === position}
                  onClick={() =>
                    revise({
                      position: position === draft.position ? "" : position,
                    })
                  }
                >
                  {position}
                </button>
              ))}
            </div>
            <h4>Nível</h4>
            <div className="flex">
              {attributes.Nível.map((level) => (
                <button
                  className="levelFilter"
                  key={level}
                  aria-pressed={draft.level === level}
                  onClick={() =>
                    revise({ level: level === draft.level ? "" : level })
                  }
                >
                  <Stars level={level} />
                  {level}
                </button>
              ))}
            </div>

            <Toggle
              title="Mostrar desativados"
              value={draft.inactive}
              on={() => revise({ inactive: !draft.inactive })}
            />
            <div className="answers">
              <button onClick={() => expand({ ...initialFilters })}>
                Limpar filtros
              </button>
              <button
                className="primary"
                onClick={() => {
                  update(draft);
                  expand(null);
                }}
              >
                Aplicar filtros
              </button>
            </div>
          </div>
        </Modal>
      )}
      {(filters.inactive ||
        filters.level ||
        filters.position ||
        filters.order !== "rate" ||
        filters.ascending) && (
        <p className="caption">
          {[
            filters.inactive ? "Desativados" : "",
            filters.position,
            filters.level,
            orderOptions[filters.order] + (filters.ascending ? " ↑" : " ↓"),
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}
      <button className="primary" onClick={() => set(null)}>
        <Plus />
        Novo atleta
      </button>
      <div className="grid athletes">
        {results.map((record) => (
          <PlayerCard
            key={record.p.id}
            record={record}
            edit={() => set(record.p)}
          />
        ))}
      </div>
      {!results.length && (
        <div className="blank">
          <Users />
          {filtered
            ? "Nenhum atleta encontrado."
            : "Cadastre seu primeiro atleta."}
        </div>
      )}
      {editing !== undefined && (
        <Editor
          edit={editing ?? undefined}
          close={() => set(undefined)}
          add={() => update(initialFilters)}
        />
      )}
    </>
  );
}
function PlayerCard({
  record,
  edit,
}: {
  record: ReturnType<typeof playerList>[number];
  edit: () => void;
}) {
  const {
    p: selected,
    side,
    matches: games,
    points,
    wins,
    rate,
    titles,
    average,
  } = record;
  async function deactivate() {
    if (
      !(await ask(
        "Desativar atleta?",
        label(selected) +
          " ficará fora de novas escalações. Os jogos anteriores serão preservados. Para reativar, abra Filtros e marque Mostrar desativados.",
        "Desativar atleta",
      ))
    )
      return;
    db.players = db.players.map((p) =>
      p.id === selected.id ? { ...p, inactive: true } : p,
    );
    change();
  }
  const [height, weight, position, level] = selected.attrs;
  return (
    <section className="playerCard">
      <div className="playerHead">
        <Avatar player={selected} />
        <div>
          <h3>{label(selected)}</h3>
          {selected.inactive && <small>Desativado{level && " · "}</small>}
          {level && (
            <small>
              <Stars level={level} /> {level}
            </small>
          )}
        </div>
      </div>
      <div className="badges">
        {[
          position,
          height && "Altura · " + height,
          weight && "Peso · " + weight,
        ]
          .filter(Boolean)
          .map((text) => (
            <span key={text}>{text}</span>
          ))}
      </div>
      {[
        {
          title: "Qualidades",
          list: supportedSkills(selected.good),
          kind: "good",
        },
        {
          title: "Dificuldades",
          list: supportedSkills(selected.bad),
          kind: "bad",
        },
      ].map(
        ({ title, list, kind }) =>
          list.length > 0 && (
            <div key={title} className={"badges " + kind}>
              <small>{title}</small>
              {list.map((s) => (
                <span key={s}>{s}</span>
              ))}
            </div>
          ),
      )}
      <div className="stats">
        {[
          [games.length, "Jogos"],
          [wins, "Vitórias"],
          [Math.round(rate * 100) + "%", "Aprov."],
          [titles, "Títulos"],
          [points, "Pontos"],
          [
            average.toLocaleString("pt-BR", {
              minimumFractionDigits: 1,
              maximumFractionDigits: 1,
            }),
            "Média",
          ],
        ].map(([value, title]) => (
          <div key={title}>
            <b>{value}</b>
            <small>{title}</small>
          </div>
        ))}
      </div>
      {games.length > 0 && (
        <details>
          <summary>Partidas disputadas ({games.length})</summary>
          {games.map((g) => (
            <p key={g.id}>
              {new Date(g.date).toLocaleDateString("pt-BR")} • {g.teams[0].name}{" "}
              {scores(g).join(" × ")} {g.teams[1].name}
              {g.rules.track
                ? " • " + total(g, side(g), "Cesta", selected.id) + " pts"
                : ""}
            </p>
          ))}
        </details>
      )}
      <div className="flex">
        <button onClick={edit}>
          <Pencil />
          Editar
        </button>
        {selected.inactive ? (
          <button
            className="restore"
            onClick={() => {
              db.players = db.players.map((p) =>
                p.id === selected.id ? { ...p, inactive: false } : p,
              );
              change();
            }}
          >
            <UserRoundCheck />
            Reativar
          </button>
        ) : (
          <button onClick={deactivate}>
            <UserRoundX />
            Desativar
          </button>
        )}
      </div>
    </section>
  );
}
function leaders(games: Game[]) {
  let points = new Map<string, { name: string; n: number }>();
  for (const g of games)
    for (const [i, t] of g.teams.entries())
      for (const p of t.players) {
        const n = total(g, i, "Cesta", p.id);
        if (n)
          points.set(p.id, {
            name: label(p),
            n: n + (points.get(p.id)?.n || 0),
          });
      }
  return [...points.values()].sort((a, b) => b.n - a.n);
}
function Ranking({ games, empty }: { games: Game[]; empty?: string }) {
  const list = leaders(games);
  if (!list.length && empty)
    return (
      <div className="blank">
        <Target />
        {empty}
      </div>
    );
  return (
    <>
      {list.map((x, i) => (
        <div key={i} className="row">
          {i + 1}º {x.name}
          <b>{x.n} pts</b>
        </div>
      ))}
    </>
  );
}
const tableLegend = [
  { key: "w", label: "Vitórias", Icon: CircleCheck },
  { key: "l", label: "Derrotas", Icon: CircleX },
  { key: "diff", label: "Saldo", Icon: Diff },
  { key: "pts", label: "Pontos", Icon: Target },
] as const;
function Competition() {
  const c = focus.cup,
    games = db.games.filter((g) => g.cup === c.id),
    rows = table(c, games);
  const [tab, set] = useState("Jogos");
  return (
    <>
      <Title text={c.name} />
      <p>
        {format(c.rules)} • {c.mode} • {c.teams.length} times
      </p>
      {c.champ >= 0 && (
        <section className="win">
          <Confetti />
          <Trophy />
          <h2>Campeão • {c.teams[c.champ].name}</h2>
          <p>{c.teams[c.champ].players.map(label).join(" • ")}</p>
          <Export
            title={c.name}
            lines={[
              "Campeão",
              c.teams[c.champ].name,
              ...rows.map((x) => x.t.name + "  " + x.w + "V • " + x.l + "D"),
            ]}
          />
        </section>
      )}
      <Choice
        items={[
          "Jogos",
          "Tabela",
          ...([modes[2], modes[4]].includes(c.mode) ? [] : ["Chaves"]),
          ...(c.rules.track ? ["Cestinhas"] : []),
        ]}
        value={tab}
        on={set}
      />
      {tab === "Tabela" ? (
        <>
          <div className="tableLegend" aria-hidden>
            {tableLegend.map(({ key, label: text, Icon }) => (
              <span key={key}>
                <Icon />
                {text}
              </span>
            ))}
          </div>
          {rows.map((x, i) => (
            <div className="row" key={i}>
              <h3 className="tableTeam">
                <span style={{ background: x.t.color }} />
                {i + 1}. {x.t.name}
              </h3>
              <div className="tableStats">
                {tableLegend.map(({ key, label: text, Icon }) => {
                  const value =
                    key === "diff" && x[key] > 0 ? "+" + x[key] : x[key];
                  return (
                    <span
                      key={key}
                      title={text}
                      aria-label={text + ": " + value}
                    >
                      <Icon />
                      <b>{value}</b>
                    </span>
                  );
                })}
              </div>
              {!!x.t.players.length && (
                <div className="tablePlayers">
                  {x.t.players.map((p) => (
                    <span key={p.id}>
                      <Avatar player={p} />
                      {label(p)}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </>
      ) : tab === "Cestinhas" && c.rules.track ? (
        <Ranking games={games} empty="Nenhum ponto registrado ainda." />
      ) : (
        <>
          <Calendar cup={c} games={games} bracket={tab === "Chaves"} />
          {c.mode === modes[4] && c.champ < 0 && games.length > 0 && (
            <button
              onClick={async () => {
                if (db.live?.cup === c.id)
                  return void ask(
                    "Partida em andamento",
                    "Finalize a partida antes de encerrar a sessão.",
                  );
                if (
                  await ask(
                    "Encerrar sessão?",
                    rows[0].t.name + " será declarado campeão.",
                    "Encerrar sessão",
                  )
                ) {
                  c.champ = rows[0].id;
                  change();
                }
              }}
            >
              Encerrar sessão
            </button>
          )}
        </>
      )}
      <button
        className="danger deleteCup"
        onClick={async () => {
          const live = db.live?.cup === c.id;
          if (
            !(await ask(
              "Excluir campeonato?",
              c.name +
                " será excluído." +
                (live
                  ? " A partida em andamento deste campeonato será descartada."
                  : "") +
                (c.champ >= 0
                  ? " O título sairá das estatísticas dos atletas."
                  : "") +
                " As partidas concluídas permanecerão em Jogos. Essa ação não pode ser desfeita.",
              "Excluir campeonato",
            ))
          )
            return;
          deleteCup(db, c.id);
          go("Campeonatos");
        }}
      >
        <Trash2 />
        Excluir campeonato
      </button>
    </>
  );
}
function Export({ title, lines }: { title: string; lines: string[] }) {
  const [downloaded, mark] = useState(false),
    [style, set] = useState("Street"),
    [preview, show] = useState(""),
    [details, toggle] = useState(true);
  return (
    <section>
      <h3>Salvar imagem</h3>
      {lines.length > 4 && (
        <Toggle
          title="Incluir estatísticas"
          value={details}
          on={() => toggle(!details)}
        />
      )}
      <Choice items={["Street", "Clean", "Arena"]} value={style} on={set} />
      <div className="flex">
        {["9:16", "16:9"].map((v, i) => (
          <button
            key={v}
            onClick={async () =>
              show(
                await poster(
                  title,
                  details
                    ? lines
                    : lines.slice(0, lines[1].includes("×") ? 4 : 2),
                  !i,
                  style,
                ),
              )
            }
          >
            <Download />
            {v}
          </button>
        ))}
      </div>
      {preview && (
        <Modal
          close={() => {
            mark(false);
            show("");
          }}
        >
          <h2>Prévia</h2>
          <img
            style={{ width: "100%", maxHeight: "60dvh", objectFit: "contain" }}
            src={preview}
          />
          <a
            className="primary download"
            onClick={() => mark(true)}
            download="BaskHub.png"
            href={preview}
          >
            Baixar PNG
          </a>
          {downloaded && <p role="status">Download da imagem iniciado.</p>}
        </Modal>
      )}
    </section>
  );
}
function Confetti() {
  return (
    <div className="confetti" aria-hidden>
      {Array.from({ length: 32 }, (_, i) => (
        <i
          key={i}
          style={{
            left: ((i * 71) % 100) + "%",
            animationDelay: (i % 9) * 100 + "ms",
          }}
        />
      ))}
    </div>
  );
}
function Summary() {
  const g = focus.result,
    t = g.teams,
    w = t[g.winner]?.name || "Empate";
  return (
    <>
      <section className="win">
        <Confetti />
        <Trophy />
        <Title text={g.winner < 0 ? w : "Vitória • " + w} />
        <h3>
          {t[0].name}　{t[1].name}
        </h3>
        <h1>{scores(g).join(" × ")}</h1>
        <p>
          {format(g.rules)} • {clock(g.elapsed)} •{" "}
          {new Date(g.date).toLocaleDateString("pt-BR")}
        </p>
      </section>
      {g.cup ? (
        <button className="primary" onClick={() => go("Campeonato")}>
          Voltar ao campeonato
        </button>
      ) : (
        <button className="primary" onClick={() => launch(t, g.rules)}>
          Revanche
        </button>
      )}
      <Ranking games={[g]} />
      <Export
        title={
          format(g.rules) + " • " + new Date(g.date).toLocaleDateString("pt-BR")
        }
        lines={[
          w,
          scores(g).join(" × "),
          ...t.map((x) => x.name),
          ...leaders([g])
            .map((x) => x.name + " • " + x.n + " pts")
            .slice(0, 10),
        ]}
      />
      {t.map((x, i) => (
        <section key={i}>
          <h3>{x.name}</h3>
          <p>
            {total(g, i, "Falta")} faltas • {total(g, i, "Tempo")} pedidos de
            tempo
          </p>
          {x.players.map((p) => (
            <p key={p.id}>
              <Avatar player={p} /> {label(p)} • {total(g, i, "Cesta", p.id)}{" "}
              pts
              {g.rules.individual &&
                " • " + total(g, i, "Falta", p.id) + " faltas"}
            </p>
          ))}
        </section>
      ))}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
