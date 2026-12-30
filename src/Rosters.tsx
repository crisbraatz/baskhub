import {
  DndContext,
  DragOverlay,
  PointerSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
} from "@dnd-kit/core";
import { useState, type ReactNode } from "react";
import { GripVertical, Plus, X } from "lucide-react";
import {
  moveAthlete,
  type Player,
  type Team,
  type Rules,
  type Slot,
} from "./game";
import { Avatar, Modal } from "./ui";
import { label } from "./store";

const collision: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  const row = hits.find(
    (hit) => hit.data?.droppableContainer.data.current?.index !== undefined,
  );
  return row ? [row] : hits;
};
function TeamBox({ team, children }: { team: number; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({
    id: "team-" + team,
    data: { team },
  });
  return (
    <section
      ref={setNodeRef}
      className={"teamBox" + (isOver ? " dropTarget" : "")}
    >
      {children}
    </section>
  );
}
function Person({
  player,
  bench = false,
}: {
  player: Player;
  bench?: boolean;
}) {
  return (
    <>
      <Avatar player={player} />
      <span className="rosterName">
        {label(player)}
        {bench && <small>Banco</small>}
      </span>
    </>
  );
}
function Row({
  player,
  slot,
  bench,
  remove,
  choose,
}: {
  player: Player;
  slot: Slot;
  bench: boolean;
  remove?: () => void;
  choose: () => void;
}) {
  const drag = useDraggable({ id: player.id, data: slot });
  const drop = useDroppable({ id: "row-" + player.id, data: slot });
  return (
    <div
      ref={drop.setNodeRef}
      className={
        "athleteRow" +
        (drag.isDragging ? " moving" : drop.isOver ? " dropTarget" : "")
      }
    >
      <button
        ref={drag.setNodeRef}
        {...drag.listeners}
        {...drag.attributes}
        className="handle"
        aria-label={"Mover " + label(player)}
        onClick={choose}
      >
        <GripVertical />
      </button>
      <Person player={player} bench={bench} />
      {remove && (
        <button aria-label={"Remover " + label(player)} onClick={remove}>
          <X />
        </button>
      )}
    </div>
  );
}
export function Rosters({
  teams,
  count,
  rules,
  random,
  update,
  title,
  add,
}: {
  teams: Team[];
  count: number;
  rules: Rules;
  random: boolean;
  update: (teams: Team[]) => void;
  title: (team: Team, i: number) => ReactNode;
  add: (i: number) => void;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );
  const [drag, setDrag] = useState<Player>();
  const [selected, select] = useState<Slot>();
  const visible = teams.slice(0, count);
  function move(from: Slot, to: Slot) {
    update(moveAthlete(teams, from, to, rules));
    select(undefined);
  }
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collision}
      onDragStart={({ active }) =>
        setDrag(
          visible.flatMap((t) => t.players).find((p) => p.id === active.id),
        )
      }
      onDragCancel={() => setDrag(undefined)}
      onDragEnd={({ active, over }) => {
        setDrag(undefined);
        if (over) move(active.data.current as Slot, over.data.current as Slot);
      }}
    >
      {visible.some((t) => t.players.length > 0) && (
        <small className="dragHint">
          Arraste pela alça para mover. Solte sobre outro atleta para trocar de
          lugar.
        </small>
      )}
      <div className="grid">
        {visible.map((t, i) => (
          <TeamBox team={i} key={i}>
            {title(t, i)}
            <div className={"roster" + (random ? " drawn" : "")}>
              {t.players.map((player, index) => (
                <Row
                  key={player.id}
                  player={player}
                  slot={{ team: i, index }}
                  bench={index >= rules.size}
                  choose={() => select({ team: i, index })}
                  remove={
                    random
                      ? undefined
                      : () =>
                          update(
                            teams.map((team) =>
                              team === t
                                ? {
                                    ...t,
                                    players: t.players.filter(
                                      (p) => p !== player,
                                    ),
                                  }
                                : team,
                            ),
                          )
                  }
                />
              ))}
              {!random && (rules.bench || t.players.length < rules.size) && (
                <button onClick={() => add(i)}>
                  <Plus />
                  Adicionar atleta
                </button>
              )}
              {random && !t.players.length && (
                <small>Sem atletas cadastrados</small>
              )}
            </div>
          </TeamBox>
        ))}
      </div>
      <DragOverlay dropAnimation={null}>
        {drag && (
          <div className="athleteRow floating">
            <GripVertical />
            <Person player={drag} />
          </div>
        )}
      </DragOverlay>
      {selected && (
        <Modal close={() => select(undefined)}>
          <h2>Mover atleta</h2>
          <p>{label(teams[selected.team].players[selected.index!])}</p>
          {visible.map((t, i) => (
            <div key={i} className="roster">
              <h4>{t.name}</h4>
              {selected.team !== i &&
                (rules.bench || t.players.length < rules.size) && (
                  <button onClick={() => move(selected, { team: i })}>
                    Mover para {t.name}
                  </button>
                )}
              {t.players.map(
                (p, index) =>
                  (i !== selected.team || index !== selected.index) && (
                    <button
                      key={p.id}
                      onClick={() => move(selected, { team: i, index })}
                    >
                      Trocar com {label(p)}
                    </button>
                  ),
              )}
            </div>
          ))}
        </Modal>
      )}
    </DndContext>
  );
}
