import { ChevronRight, Play } from "lucide-react";
import { scores, modes, type Cup, type Game } from "./game";
import { rounds, type Fixture } from "./rounds";
import { focus, db, go } from "./store";
import { launch } from "./Setup";

export function Calendar({
  cup: c,
  games,
  bracket,
}: {
  cup: Cup;
  games: Game[];
  bracket: boolean;
}) {
  const { league, knockout, determined } = rounds(c);
  function match({ index, a, b, bye }: Fixture) {
    const s = index >= 0 ? c.series[index] : undefined;
    const results =
      index >= 0 ? games.filter((g) => g.series === index).reverse() : [];
    const current =
      index >= 0 && db.live?.cup === c.id && db.live.series === index;
    const best = s?.best ?? c.best;
    const score =
      best === 1 && results.length
        ? scores(results[0])
        : best > 1
          ? s?.wins
          : undefined;
    const open = (g: Game) => {
      focus.result = g;
      go("Resultado");
    };
    return (
      <section className="fixture">
        {bye ? (
          <small>Avanço direto</small>
        ) : (
          best > 1 && <small>Melhor de {best}</small>
        )}
        <div className="fixtureTeams">
          {[a, b].map((id, i) =>
            bye && i === 1 ? null : (
              <div
                key={i}
                className={
                  "fixtureTeam" +
                  (id != null && s?.winner === id ? " current" : "")
                }
              >
                {id != null ? (
                  <>
                    <span style={{ background: c.teams[id].color }} />
                    {c.teams[id].name}
                  </>
                ) : (
                  <small>A definir</small>
                )}
                <b>{score?.[i]}</b>
              </div>
            ),
          )}
        </div>
        {best > 1 && !bye && (
          <div className="seriesGames">
            {Array.from({ length: best }, (_, i) => {
              const g = results[i];
              if (g)
                return (
                  <button key={i} onClick={() => open(g)}>
                    Jogo {i + 1}
                    <b>{scores(g).join(" × ")}</b>
                    <ChevronRight />
                  </button>
                );
              if (s && s.winner >= 0) return null;
              const optional =
                i >=
                results.length +
                  Math.ceil(best / 2) -
                  Math.max(...(s?.wins ?? [0, 0]));
              return (
                <small key={i}>
                  Jogo {i + 1} · {optional ? "Se necessário" : "A disputar"}
                </small>
              );
            })}
          </div>
        )}
        {best === 1 && results.length > 0 && (
          <button className="seeResult" onClick={() => open(results[0])}>
            Ver partida
            <ChevronRight />
          </button>
        )}
        {s && s.winner < 0 && c.champ < 0 && (
          <button
            className="primary"
            onClick={() =>
              current
                ? go("Partida")
                : launch([c.teams[s.a], c.teams[s.b]], c.rules, c.id, index)
            }
          >
            <Play />
            {current ? "Continuar partida" : "Jogar"}
          </button>
        )}
      </section>
    );
  }
  function renderRounds(list: typeof league, tree: boolean) {
    if (!list.length) return null;
    return (
      <div className={tree ? "bracket" : "rounds"}>
        {list.map((round) => (
          <div key={round.name}>
            <h3>{round.name}</h3>
            <div className={tree ? "bracketMatches" : "roundMatches"}>
              {round.matches.map((fixture, i) => (
                <div key={i}>{match(fixture)}</div>
              ))}
            </div>
            {round.idle != null && round.idle >= 0 && (
              <small className="roundIdle">
                Folga · {c.teams[round.idle].name}
              </small>
            )}
          </div>
        ))}
      </div>
    );
  }
  return (
    <>
      {!bracket && league.length > 0 && (
        <>
          {c.mode === modes[3] && <h2 className="stageTitle">Classificação</h2>}
          {renderRounds(league, false)}
        </>
      )}
      {c.mode === modes[3] && (
        <>
          {!bracket && <h2 className="stageTitle">Playoffs</h2>}
          {!determined && (
            <p className="caption">
              Os confrontos serão definidos ao fim da classificação.
            </p>
          )}
        </>
      )}
      {renderRounds(knockout, bracket)}
    </>
  );
}
