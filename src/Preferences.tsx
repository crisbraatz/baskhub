import { clearHistory } from "./records";
import { playerError } from "./players";
import { ask } from "./Notice";
import { useState } from "react";
import {
  ArrowLeft,
  History,
  Trash2,
  Upload,
  Download,
  Smartphone,
  Volume2,
  AudioLines,
  Sun,
  Vibrate,
  Sparkles,
} from "lucide-react";
import { Modal, Toggle } from "./ui";
import { change, db, install, key, promptInstall } from "./store";

function exportData() {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(db, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "baskhub.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function count(n: number, noun: string) {
  return n + " " + noun + (n === 1 ? "" : "s");
}
function Backup({ back }: { back: () => void }) {
  const [downloaded, mark] = useState(false),
    [reset, showReset] = useState(false),
    [removePlayers, includePlayers] = useState(false),
    [dragging, drag] = useState(false),
    [error, warn] = useState("");
  async function importFile(files: FileList | null) {
    drag(false);
    mark(false);
    if (!files?.length) return;
    if (files.length !== 1 || !files[0].name.toLowerCase().endsWith(".json"))
      return warn("Escolha um único arquivo de histórico do BaskHub.");
    warn("");
    try {
      const file = files[0];
      const { backup } = await import("./backup");
      const data = backup.parse(JSON.parse(await file.text()));
      if (data.cups.filter((c) => c.champ < 0).length > 1)
        return warn(
          "Este arquivo contém mais de um campeonato em andamento. O histórico atual foi mantido.",
        );
      const ids = new Set(data.players.map((p) => p.id));
      if (
        ids.size !== data.players.length ||
        data.players.some((p) => playerError(p, data.players))
      )
        return warn(
          "Confira o cadastro dos atletas no arquivo. Nome e sobrenome são obrigatórios, e nomes iguais exigem camisas diferentes. Use números únicos de até dois dígitos.",
        );
      if (
        !(await ask(
          "Substituir histórico?",
          `Importar ${count(data.players.length, "atleta")}, ${count(data.games.length, "jogo")} e ${count(data.cups.length, "campeonato")}? Os dados atuais, incluindo a partida em andamento, serão substituídos.`,
          "Importar histórico",
        ))
      )
        return;
      try {
        localStorage.setItem(key, JSON.stringify(data));
      } catch {
        return warn("Não há espaço para salvar este arquivo.");
      }
      location.reload();
    } catch {
      warn(
        "Arquivo inválido. Escolha um histórico exportado pelo BaskHub. Seus dados foram mantidos.",
      );
    }
  }
  return (
    <>
      <h2>Histórico</h2>
      <button onClick={back}>
        <ArrowLeft />
        Configurações
      </button>
      <p>
        O arquivo inclui atletas, jogos, campeonatos, preferências e a partida
        em andamento.
      </p>
      <button
        className="primary"
        onClick={() => {
          exportData();
          warn("");
          mark(true);
        }}
      >
        <Download />
        Exportar histórico
      </button>
      {downloaded && <p role="status">Download do histórico iniciado.</p>}
      <h4>Importar histórico</h4>
      <label
        className={"drop " + (dragging ? "over" : "")}
        onDragOver={(e) => {
          e.preventDefault();
          drag(true);
        }}
        onDragLeave={() => drag(false)}
        onDrop={(e) => {
          e.preventDefault();
          void importFile(e.dataTransfer.files);
        }}
      >
        <Upload />
        Arraste seu histórico aqui
        <small>ou toque para escolher</small>
        <input
          type="file"
          accept=".json,application/json"
          aria-label="Importar histórico"
          onChange={(e) => {
            void importFile(e.target.files);
            e.target.value = "";
          }}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <button
        className="danger"
        disabled={
          !db.live && !db.games.length && !db.cups.length && !db.players.length
        }
        onClick={() => {
          includePlayers(false);
          showReset(true);
        }}
      >
        <Trash2 />
        Zerar histórico
      </button>
      {reset && (
        <Modal close={() => showReset(false)}>
          <h2>Zerar histórico?</h2>
          <p>
            Todos os jogos e campeonatos serão apagados, inclusive os que estão
            em andamento.
          </p>
          {!!db.players.length && (
            <div className="resetOption">
              <Toggle
                title="Apagar também os atletas"
                value={removePlayers}
                on={() => includePlayers(!removePlayers)}
              />
              <small>
                {removePlayers
                  ? "Todos os cadastros serão apagados, inclusive os desativados."
                  : "Os cadastros serão mantidos com as estatísticas zeradas."}
              </small>
            </div>
          )}
          <p className="caption">
            Esta ação não pode ser desfeita. Suas preferências serão mantidas.
          </p>
          <div className="answers">
            <button onClick={() => showReset(false)}>
              <ArrowLeft />
              Voltar
            </button>
            <button
              className="primary"
              disabled={
                !db.live &&
                !db.games.length &&
                !db.cups.length &&
                !removePlayers
              }
              onClick={() => {
                try {
                  localStorage.setItem(
                    key,
                    JSON.stringify(clearHistory(db, removePlayers)),
                  );
                } catch {
                  showReset(false);
                  return warn(
                    "Não foi possível zerar o histórico. Os dados foram mantidos.",
                  );
                }
                location.reload();
              }}
            >
              <Trash2 />
              Zerar histórico
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
export function Preferences({ close }: { close: () => void }) {
  const [backup, show] = useState(false),
    [help, guide] = useState(false);
  const installed =
    matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone;
  return (
    <Modal close={close}>
      {backup ? (
        <Backup back={() => show(false)} />
      ) : (
        <>
          <h2>Configurações</h2>
          {(["sound", "voice", "wake", "vibrate", "motion"] as const).map(
            (k, i) => {
              const Icon = [Volume2, AudioLines, Sun, Vibrate, Sparkles][i];
              return (
                <Toggle
                  key={k}
                  title={
                    <span className="person">
                      <Icon />
                      {
                        [
                          "Efeitos sonoros",
                          "Anunciar placar",
                          "Manter tela ligada",
                          "Vibração",
                          "Animações",
                        ][i]
                      }
                    </span>
                  }
                  value={db[k]}
                  on={() => {
                    db[k] = !db[k];
                    change();
                  }}
                />
              );
            },
          )}
          <button className="historyEntry" onClick={() => show(true)}>
            <History />
            <span>
              Gerenciar histórico<small>Exportar, importar ou zerar</small>
            </span>
          </button>
          <button
            className="primary"
            disabled={!!installed}
            onClick={() => (install ? void promptInstall() : guide(!help))}
          >
            <Smartphone />
            {installed ? "BaskHub instalado" : "Instalar BaskHub"}
          </button>
          {help && (
            <p>
              No menu do navegador, escolha “Instalar aplicativo”. No iPhone,
              abra o Safari, toque em Compartilhar e escolha “Adicionar à Tela
              de Início”.
            </p>
          )}
        </>
      )}
    </Modal>
  );
}
