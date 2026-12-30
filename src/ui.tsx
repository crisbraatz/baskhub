import { initials } from "./players";
import type { Player } from "./game";
import { useRef, useEffect } from "react";
import type { ReactNode } from "react";
import { X } from "lucide-react";
export function Choice<T extends string | number>({
  items,
  value,
  on,
}: {
  items: T[];
  value: T;
  on: (v: T) => void;
}) {
  return (
    <div className="flex">
      {items.map((s) => (
        <button key={s} aria-pressed={s === value} onClick={() => on(s)}>
          {s}
        </button>
      ))}
    </div>
  );
}
export function Num({
  title,
  value,
  on,
  min = 0,
  max = 99,
}: {
  title: string;
  value: number;
  on: (v: number) => void;
  min?: number;
  max?: number;
}) {
  return (
    <label>
      {title}
      <input
        type="number"
        min={min}
        max={max}
        value={value || ""}
        placeholder="0"
        onChange={(e) =>
          on(Math.max(min, Math.min(max, Math.floor(+e.target.value))))
        }
      />
    </label>
  );
}
export function Toggle({
  title,
  value,
  on,
}: {
  title: ReactNode;
  value: boolean;
  on: () => void;
}) {
  return (
    <label>
      {title}
      <input type="checkbox" checked={value} onChange={on} />
    </label>
  );
}
export function Modal({
  close,
  children,
  required = false,
}: {
  close: () => void;
  children: ReactNode;
  required?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      className="shade"
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        if (!required) close();
      }}
    >
      <section>
        {!required && (
          <button className="close" aria-label="Fechar" onClick={close}>
            <X />
          </button>
        )}
        {children}
      </section>
    </dialog>
  );
}
export function Title({ text }: { text: string }) {
  return <h1>{text}</h1>;
}
export function Avatar({ player }: { player: Player }) {
  return (
    <span className="avatar" aria-hidden="true">
      {initials(player) || "–"}
    </span>
  );
}
