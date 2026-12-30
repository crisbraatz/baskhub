import { ArrowLeft, Check, Upload, Trash2 } from "lucide-react";
import { useSyncExternalStore } from "react";
import { Modal } from "./ui";

type Notice = {
  title: string;
  message: string;
  action?: string;
  resolve: (ok: boolean) => void;
};
let current: Notice | null = null;
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
function publish(value: Notice | null) {
  current = value;
  listeners.forEach((update) => update());
}
export function ask(title: string, message: string, action?: string) {
  return new Promise<boolean>((resolve) => {
    if (current) return resolve(false);
    publish({ title, message, action, resolve });
  });
}
export function NoticeHost() {
  const notice = useSyncExternalStore(subscribe, () => current);
  if (!notice) return null;
  const Icon =
    notice.action === "Importar histórico"
      ? Upload
      : notice.action === "Zerar histórico" ||
          notice.action === "Excluir campeonato"
        ? Trash2
        : Check;
  function answer(ok: boolean) {
    publish(null);
    notice?.resolve(ok);
  }
  return (
    <Modal close={() => answer(false)}>
      <h2>{notice.title}</h2>
      <p>{notice.message}</p>
      <div className="answers">
        {notice.action && (
          <button autoFocus onClick={() => answer(false)}>
            <ArrowLeft />
            {notice.action === "Desfazer lance" ? "Cancelar" : "Voltar"}
          </button>
        )}
        <button className="primary" onClick={() => answer(true)}>
          <Icon />
          {notice.action || "Entendi"}
        </button>
      </div>
    </Modal>
  );
}
