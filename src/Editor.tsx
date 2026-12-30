import { useState } from "react";
import { Plus, Star, Ruler, Scale, MapPin } from "lucide-react";
import { uid, type Player } from "./game";
import { db, label, change } from "./store";
import { Avatar, Modal } from "./ui";
import {
  attributes,
  letters,
  displayName,
  ranges,
  skills,
  playerError,
  supportedSkills,
} from "./players";
export function Stars({ level }: { level: string }) {
  return (
    <span className="stars" aria-hidden>
      {attributes.Nível.slice(0, attributes.Nível.indexOf(level) + 1).map(
        (n) => (
          <Star key={n} fill="currentColor" />
        ),
      )}
    </span>
  );
}
export function tags(
  items: string[],
  chosen: string[],
  on: (a: string[]) => void,
  max = 99,
) {
  return (
    <div className="flex">
      {items.map((a) => (
        <button
          key={a}
          aria-pressed={chosen.includes(a)}
          disabled={chosen.length >= max && !chosen.includes(a)}
          onClick={() =>
            on(
              chosen.includes(a)
                ? chosen.filter((v) => v !== a)
                : [...chosen, a],
            )
          }
        >
          {a}
        </button>
      ))}
    </div>
  );
}
export function Editor({
  close,
  add,
  used,
  edit,
}: {
  close: () => void;
  add: (p: Player) => void;
  used?: Player[];
  edit?: Player;
}) {
  const [p, set] = useState<Player>(
    edit
      ? {
          ...edit,
          good: supportedSkills(edit.good),
          bad: supportedSkills(edit.bad),
        }
      : {
          name: "",
          num: "",
          id: uid(),
          attrs: ["", "", "", ""],
          good: [],
          bad: [],
        },
  );
  const error = playerError(p, db.players);
  return (
    <Modal close={close}>
      <h2>{edit ? "Editar atleta" : "Adicionar atleta"}</h2>
      <div className="identity">
        <Avatar player={p} />
        <input
          placeholder="Nome e sobrenome"
          maxLength={60}
          value={p.name}
          onChange={(e) => set({ ...p, name: letters(e.target.value) })}
        />

        <input
          placeholder="Nº"
          inputMode="numeric"
          maxLength={2}
          value={p.num}
          onChange={(e) =>
            set({ ...p, num: e.target.value.replace(/\D/g, "").slice(0, 2) })
          }
        />
      </div>
      <small>Nome e sobrenome obrigatórios. Camisa opcional, de 0 a 99.</small>
      {error && (p.name || p.num) && <p role="alert">{error}</p>}
      <details>
        <summary>Atributos opcionais</summary>
        {Object.entries(attributes).map(([k, v], i) => {
          const Icon = [Ruler, Scale, MapPin, Star][i];
          return (
            <div key={k}>
              <h4 className="person">
                <Icon />
                {k}
              </h4>
              <div className={"options " + (i >= 2 ? "compact" : "")}>
                {v.map((a, index) => (
                  <button
                    key={a}
                    aria-pressed={p.attrs[i] === a}
                    onClick={() =>
                      set({
                        ...p,
                        attrs: p.attrs.map((b, j) =>
                          i === j ? (b === a ? "" : a) : b,
                        ),
                      })
                    }
                  >
                    {i === 3 && <Stars level={a} />}
                    {a}
                    {i < 2 && <small>{ranges[i][index]}</small>}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
        <h4>Qualidades • até 3</h4>
        {tags(
          skills.filter((a) => !p.bad.includes(a)),
          p.good,
          (good) => set({ ...p, good }),
          3,
        )}
        <h4>Dificuldades • até 3</h4>
        {tags(
          skills.filter((a) => !p.good.includes(a)),
          p.bad,
          (bad) => set({ ...p, bad }),
          3,
        )}
      </details>
      <button
        className="primary"
        disabled={!!error}
        onClick={() => {
          const saved = { ...p, name: displayName(p.name) };
          db.players = [saved, ...db.players.filter((x) => x.id !== p.id)];
          add(saved);
          close();
          change();
        }}
      >
        Salvar atleta
      </button>
      {used &&
        db.players
          .filter((x) => !x.inactive && !used.some((y) => x.id === y.id))
          .map((x) => (
            <button
              className="row"
              key={x.id}
              onClick={() => {
                add(x);
                close();
              }}
            >
              <Avatar player={x} />
              {label(x)}
              <Plus />
            </button>
          ))}
    </Modal>
  );
}
