import { ask } from "./Notice";
import { useEffect, useState } from "react";
import {
  History,
  Save,
  Flag,
  Trash2,
  Check,
  Maximize,
  Menu,
  Pause,
  Play,
  RotateCcw,
  Undo2,
} from "lucide-react";
import { Modal, Avatar } from "./ui";
import {
  db,
  refresh,
  save,
  change,
  go,
  focus,
  label,
  format,
  clock,
} from "./store";
import {
  addCorrection,
  canScore,
  periodCount,
  advanceClock,
  court,
  record,
  scores,
  tick,
  total,
  victory,
  type Play as Event,
} from "./game";
let audio: AudioContext | undefined;
export function unlock() {
  if (window.AudioContext) {
    audio ??= new AudioContext();
    void audio.resume();
  }
}
function beep(long = false) {
  if (!db.sound || !audio) return;
  const osc = audio.createOscillator(),
    gain = audio.createGain();
  osc.frequency.value = long ? 185 : 850;
  osc.type = long ? "sawtooth" : "sine";
  gain.gain.value = 0.14;
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + (long ? 0.8 : 0.13));
}
export function Live() {
  const g = db.live!,
    r = g.rules;
  const [modal, show] = useState(""),
    [side, choose] = useState(0),
    [out, pick] = useState(""),
    [pending, setPending] = useState<Event | null>(null);
  const [a, b] = scores(g);
  const pause = () => {
    tick(g, Date.now());
    g.last = 0;
    save();
  };
  useEffect(() => {
    let lock: WakeLockSentinel | undefined,
      alive = true;
    const wake = async () => {
      if (db.wake && navigator.wakeLock && !document.hidden)
        try {
          const l = await navigator.wakeLock.request("screen");
          if (!alive) void l.release();
          else lock = l;
        } catch {}
    };
    void wake();
    const id = setInterval(() => {
      if (!g.last) return;
      const old = [g.remaining, g.shot, g.timeout];
      tick(g, Date.now());
      if (g.notice) {
        beep(true);
        save();
      } else if (
        [g.remaining, g.shot, g.timeout].some(
          (ms, i) =>
            ms > 0 &&
            Math.ceil(ms / 1000) < Math.ceil(old[i] / 1000) &&
            ms <= (i === 0 ? 10 : 5) * 1000,
        )
      ) {
        beep();
        save();
      }
      refresh();
    }, 100);
    document.addEventListener("visibilitychange", wake);
    return () => {
      alive = false;
      clearInterval(id);
      void lock?.release();
      document.removeEventListener("visibilitychange", wake);
    };
  }, []);
  function reset() {
    g.shot = r.shot * 1000;
    g.notice = "";
    change();
  }
  function play() {
    unlock();
    if (g.last) {
      pause();
      show("Pausa");
    } else {
      g.last = Date.now();
      show("");
    }
    change();
  }
  function add(i: number, kind: Event["kind"], value = 1, player?: string) {
    unlock();
    tick(g, Date.now());
    if (
      g.notice ||
      (kind === "Cesta" && !canScore(g)) ||
      (kind === "Tempo" && periodCount(g, i, "Tempo") >= 1)
    ) {
      change();
      return;
    }
    let e = {
      side: i,
      kind,
      value,
      time: g.elapsed,
      period: g.period,
      player,
      out: kind === "Troca" ? out : undefined,
    };
    g.events.push(e);
    if (db.vibrate) navigator.vibrate?.(35);
    if (kind === "Cesta") {
      g.shot = r.shot * 1000;
      if (db.voice && window.speechSynthesis) {
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(scores(g).join(" a "));
        u.lang = "pt-BR";
        speechSynthesis.speak(u);
      }
      if (victory(g)) {
        g.last = 0;
        beep(true);
      }
      if (r.track && court(g, i).length) {
        choose(i);
        setPending(e);
        show("Quem marcou?");
      }
    }
    if (kind === "Tempo") {
      beep(true);
      g.timeout = r.duration * 1000;
      g.last = Date.now();
    }
    if (kind === "Falta" && r.fouls && periodCount(g, i, "Falta") === 5) {
      g.last = 0;
      g.notice = "5ª falta do time no período";
    }
    change();
  }
  async function undo(index = g.events.length - 1) {
    if (index < 0) return;
    const e = g.events[index];
    if (
      e.kind === "Troca" &&
      g.events
        .slice(index + 1)
        .some((x) => x.kind === "Troca" && x.side === e.side)
    )
      return void ask(
        "Troca bloqueada",
        "Desfaça primeiro as trocas mais recentes deste time.",
      );
    const team = g.teams[e.side];
    const name = (id?: string) => {
      const p = team.players.find((p) => p.id === id);
      return p ? label(p) : "";
    };
    const detail =
      e.kind === "Cesta"
        ? "Cesta +" + e.value
        : e.kind === "Tempo"
          ? "Pedido de tempo"
          : e.kind === "Troca"
            ? "Troca · saiu " + name(e.out) + ", entrou " + name(e.player)
            : "Falta";
    const running = !!g.last;
    if (running) pause();
    const confirmed = await ask(
      "Desfazer lance?",
      [
        team.name,
        detail,
        e.kind !== "Troca" && name(e.player),
        e.manual ? "Sem horário" : clock(e.time),
      ]
        .filter(Boolean)
        .join(" • "),
      "Desfazer lance",
    );
    if (running && !g.notice) g.last = Date.now();
    if (!confirmed) return change();
    if (e.kind === "Tempo") g.timeout = 0;
    g.events.splice(index, 1);
    change();
  }
  function end(winner: number) {
    pause();
    g.winner = winner;
    g.date = Date.now();
    db.games.unshift(g);
    if (g.cup) {
      focus.cup = db.cups.find((c) => c.id === g.cup)!;
      record(focus.cup, g, db.games);
    }
    focus.result = g;
    db.live = null;
    go("Resultado");
  }
  const final = !!(r.minutes && !g.remaining && !g.golden),
    finish = victory(g);
  const panel =
    modal || (finish ? "Fim de jogo" : final ? "Fim do período" : g.notice);
  const ids = court(g, side);
  const close = () => {
    show("");
    pick("");
    setPending(null);
    change();
  };
  const values = r.three ? [1, 2, 3] : [1, 2];
  function plays(manual: boolean) {
    return [...g.events].reverse().map((e, i) => {
      if (!!e.manual !== manual) return null;
      const t = g.teams[e.side];
      return (
        <div className="row playRow" key={g.events.length - 1 - i}>
          <div>
            <small>
              {manual
                ? "Sem horário"
                : (e.period ?? 1) + "º • " + clock(e.time)}{" "}
              · {t.name}
            </small>
            <div>
              {e.kind === "Cesta"
                ? "Cesta +" + e.value
                : e.kind === "Tempo"
                  ? "Pedido de tempo"
                  : e.kind === "Troca"
                    ? (t.players.find((p) => p.id === e.out)?.name || "Troca") +
                      " → " +
                      (t.players.find((p) => p.id === e.player)?.name || "")
                    : e.kind}
            </div>
            {e.kind === "Cesta" && r.track && (
              <select
                aria-label="Autor da cesta"
                value={e.player || ""}
                onChange={(ev) => {
                  e.player = ev.target.value;
                  change();
                }}
              >
                <option value="">Sem autor</option>
                {t.players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {label(p)}
                  </option>
                ))}
              </select>
            )}
          </div>
          <button
            aria-label="Desfazer lance"
            onClick={() => undo(g.events.length - 1 - i)}
          >
            <Undo2 />
          </button>
        </div>
      );
    });
  }
  return (
    <div className="live">
      <div className="tools">
        <button
          aria-label="Menu"
          onClick={() => {
            pause();
            show("Pausa");
          }}
        >
          <Menu />
        </button>
        <b>
          {format(r)} • {r.target ? "Até " + r.target : r.minutes + " min"} •{" "}
          {g.golden ? "Ouro" : g.period + "º"}
        </b>
        <button
          aria-label="Tela cheia"
          onClick={() =>
            document.fullscreenElement
              ? document.exitFullscreen()
              : document.documentElement.requestFullscreen?.()
          }
        >
          <Maximize />
        </button>
      </div>
      <div className="timers">
        <button
          aria-label="Desfazer"
          disabled={!g.events.length}
          onClick={() => undo()}
        >
          <Undo2 />
        </button>
        <button
          aria-label={g.last ? "Pausar" : "Iniciar"}
          className={
            "gameClock" +
            (r.minutes && !g.golden && g.remaining <= 10000 ? " red" : "")
          }
          onClick={play}
        >
          {g.last ? <Pause /> : <Play />}
          {clock(r.minutes && !g.golden ? g.remaining : g.elapsed)}
        </button>
        {!!r.shot && (
          <button
            aria-label="Reiniciar posse"
            className={"shotClock" + (g.shot <= 5000 ? " red" : "")}
            onClick={reset}
          >
            <RotateCcw /> {Math.ceil(g.shot / 1000)}
          </button>
        )}
      </div>
      {g.teams.map((t, i) => (
        <div
          key={i}
          className={"side s" + i}
          style={
            {
              "--team": t.color,
              "--ink":
                parseInt(t.color.slice(1, 3), 16) * 0.3 +
                  parseInt(t.color.slice(3, 5), 16) * 0.59 +
                  parseInt(t.color.slice(5), 16) * 0.11 >
                120
                  ? "black"
                  : "white",
            } as React.CSSProperties
          }
        >
          <h3>{t.name}</h3>
          <strong key={total(g, i)}>{total(g, i)}</strong>
          <div className="buttons">
            {values.map((n) => (
              <button
                key={n}
                disabled={!canScore(g)}
                onClick={() => add(i, "Cesta", n)}
              >
                +{n}
              </button>
            ))}
          </div>
          <div className="extras">
            {!!(r.fouls || r.individual) && (
              <button onClick={() => add(i, "Falta")}>
                Falta {periodCount(g, i, "Falta")}/5
              </button>
            )}
            {!!r.timeouts && (
              <button
                disabled={periodCount(g, i, "Tempo") >= 1}
                onClick={() => add(i, "Tempo")}
              >
                Tempo {periodCount(g, i, "Tempo") ? 0 : 1}
              </button>
            )}
            {r.bench && t.players.length > r.size && (
              <button
                onClick={() => {
                  pause();
                  choose(i);
                  show("Troca");
                }}
              >
                Trocar
              </button>
            )}
          </div>
        </div>
      ))}
      {(panel || !!g.timeout) && (
        <Modal close={close} required={!modal}>
          <h2>{panel || "Pedido de tempo"}</h2>
          {panel === "Pausa" ? (
            <>
              <button className="primary" onClick={play}>
                <Play /> Continuar
              </button>
              <button onClick={() => show("Corrigir")}>
                <History /> Corrigir e ver lances
              </button>
              <button onClick={() => go("Início")}>
                <Save /> Salvar e sair
              </button>
              <button onClick={() => show("Encerrar")}>
                <Flag /> Encerrar agora
              </button>
              <button
                onClick={async () => {
                  if (
                    await ask(
                      "Descartar partida?",
                      "O placar e os lances desta partida serão perdidos.",
                      "Descartar partida",
                    )
                  ) {
                    db.live = null;
                    go("Início");
                  }
                }}
              >
                <Trash2 /> Cancelar partida
              </button>
            </>
          ) : panel === "Corrigir" ? (
            <>
              <h3>
                {g.teams[0].name} {a} × {b} {g.teams[1].name}
              </h3>
              <h4>Lance a lance</h4>
              {!g.events.some((e) => !e.manual) && (
                <small>Nenhum lance registrado.</small>
              )}
              {plays(false)}
              <h4>Adicionar pontos</h4>
              <small>As cestas adicionadas aqui ficam sem horário.</small>
              {g.teams.map((t, i) => (
                <div className="flex correction" key={i}>
                  <b>{t.name}</b>
                  {values.map((n) => (
                    <button
                      key={n}
                      onClick={() => {
                        addCorrection(g, i, n);
                        change();
                      }}
                    >
                      +{n}
                    </button>
                  ))}
                </div>
              ))}
              {plays(true)}
              <button className="primary" onClick={close}>
                <Check />
                Concluir
              </button>
            </>
          ) : panel.startsWith("Quem") || panel === "Troca" ? (
            <>
              {panel === "Troca" && <p>{out ? "Quem entra?" : "Quem sai?"}</p>}
              {g.teams[side].players
                .filter((p) => ids.includes(p.id) !== !!out)
                .map((p) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      if (panel === "Troca" && !out) return pick(p.id);
                      if (pending) pending.player = p.id;
                      else add(side, "Troca", 1, p.id);
                      close();
                    }}
                  >
                    <Avatar player={p} />
                    {label(p)} • {total(g, side, "Cesta", p.id)} pts
                  </button>
                ))}
              {pending && <button onClick={close}>Sem autor</button>}
            </>
          ) : panel === "Fim de jogo" || panel === "Encerrar" ? (
            <>
              <h2>
                {a} × {b}
              </h2>
              {a !== b && (
                <button className="primary" onClick={() => end(a > b ? 0 : 1)}>
                  Confirmar resultado
                </button>
              )}
              {g.teams.map((t, i) => (
                <button
                  key={i}
                  onClick={async () => {
                    if (
                      await ask(
                        "Vitória por W.O.?",
                        "A partida será encerrada com vitória de " +
                          t.name +
                          " por desistência do adversário.",
                        "Confirmar vitória",
                      )
                    )
                      end(i);
                  }}
                >
                  W.O. • {t.name} vence
                </button>
              ))}
              <button onClick={() => show("Corrigir")}>Corrigir</button>
            </>
          ) : final ? (
            <button
              onClick={() => {
                advanceClock(g);
                change();
              }}
            >
              {g.period < r.periods
                ? "Próximo período"
                : r.tie === "Prorrogação"
                  ? "Tempo extra • " + r.extra + " min"
                  : r.lead
                    ? "Continuar até abrir 2 pontos"
                    : "Cesta de ouro"}
            </button>
          ) : g.timeout ? (
            <>
              <h2>{clock(g.timeout)}</h2>
              <button
                onClick={() => {
                  g.timeout = 0;
                  pause();
                  change();
                }}
              >
                Terminar pedido
              </button>
            </>
          ) : (
            <button
              className="primary"
              onClick={() => {
                if (g.notice === "Posse esgotada") reset();
                else {
                  g.notice = "";
                  change();
                }
              }}
            >
              OK
            </button>
          )}
        </Modal>
      )}
    </div>
  );
}
