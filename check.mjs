import { readFile } from "node:fs/promises";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import sharp from "sharp";
const b = await chromium.launch(),
  p = await b.newPage({ viewport: { width: 390, height: 844 } });
p.setDefaultTimeout(4000);
const errors = [];
p.on("dialog", async (d) => {
  errors.push(d.message());
  await d.dismiss();
});
p.on("pageerror", (err) => errors.push(err));
const click = async (s) => p.getByText(s, { exact: true }).first().click();
const button = async (name) =>
  p.getByRole("button", { name, exact: true }).first().click();
const data = () =>
  p.evaluate(() => JSON.parse(localStorage.getItem("baskhub.v1")));
async function checkRosters(b) {
  const p = await b.newPage({
    viewport: { width: 375, height: 812 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(3000);
  const btn = (name) => p.getByRole("button", { name, exact: true }).first();
  const click = (name) => btn(name).click();
  const toggle = (name) => p.getByLabel(name).click();
  await p.goto("http://localhost:4173/baskhub/");
  await p.getByText("Jogo rápido", { exact: true }).click();
  await toggle("Registrar quem pontuou");
  assert(await btn("Iniciar jogo").isEnabled());
  await toggle("Sortear atletas");
  await click("1×1");
  assert.equal(await p.getByLabel("Sortear atletas").count(), 0);
  assert(await btn("Iniciar jogo").isEnabled());
  await click("3×3");
  await toggle("Sortear atletas");
  for (const name of ["Caio Santos", "Luís Silva"]) {
    await click("Adicionar atleta");
    await p.getByPlaceholder("Nome e sobrenome").fill(name);
    await click("Salvar atleta");
  }
  await click("Sortear");
  const teams = p.locator(".teamBox");
  const names = () => teams.locator(".rosterName").allTextContents();
  await teams.last().scrollIntoViewIfNeeded();
  const order = await names();
  assert.equal(order.length, 2);
  const client = await p.context().newCDPSession(p);
  const drag = async (origin, destination) => {
    const a = await origin.boundingBox(),
      z = await destination.boundingBox();
    for (let j = 0; j <= 12; j++) {
      const k = j / 12;
      await client.send("Input.dispatchTouchEvent", {
        type: j ? "touchMove" : "touchStart",
        touchPoints: [
          {
            x: (a.x + a.width / 2) * (1 - k) + (z.x + z.width / 2) * k,
            y: (a.y + a.height / 2) * (1 - k) + (z.y + z.height / 2) * k,
          },
        ],
      });
    }
    await client.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await p.waitForTimeout(120);
  };
  await drag(
    teams.first().locator(".handle"),
    teams.last().locator(".athleteRow"),
  );
  assert.deepEqual(await names(), [order[1], order[0]]);
  await drag(teams.last().locator(".handle"), teams.first().locator("h3"));
  assert.equal(await teams.first().locator(".athleteRow").count(), 2);
  await click("Iniciar jogo");
  await click("Iniciar");
  await p.locator(".s1 .buttons button").first().click();
  assert.equal(await p.locator("dialog").count(), 0);
  await p.locator(".s0 .buttons button").first().click();
  await btn("Sem autor").waitFor();
  for (const name of order)
    assert((await p.locator("dialog").innerText()).includes(name));
  await click("Sem autor");
  assert.equal(await p.locator(".s0 strong").innerText(), "1");
  await p.close();
}

async function checkChampionships(b) {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(4000);
  const btn = (name) => p.getByRole("button", { name, exact: true }).first();
  const click = (name) => btn(name).click();
  await p.goto("http://localhost:4173/baskhub/");
  await p.getByText("Campeonato", { exact: true }).click();
  await p
    .getByPlaceholder("Nome do campeonato")
    .fill("  copa 3x3   dos amigos!@# ");
  assert.equal(
    await p.getByPlaceholder("Nome do campeonato").inputValue(),
    "  copa 3x3   dos amigos ",
  );
  // Mata-mata only allows even team counts
  assert.equal(await p.getByLabel("Times", { exact: true }).textContent(), "4");
  await p.getByRole("button", { name: "Aumentar times" }).click();
  assert.equal(await p.getByLabel("Times", { exact: true }).textContent(), "6");
  // Classificação + playoffs allows odd team counts and even qualifiers < teams
  await click("Classificação + playoffs");
  await p.getByRole("button", { name: "Diminuir times" }).click();
  assert.equal(await p.getByLabel("Times", { exact: true }).textContent(), "5");
  assert.equal(
    await p.getByLabel("Classificados", { exact: true }).textContent(),
    "2",
  );
  await p.getByRole("button", { name: "Aumentar classificados" }).click();
  assert.equal(
    await p.getByLabel("Classificados", { exact: true }).textContent(),
    "4",
  );
  assert(
    await p
      .getByRole("button", { name: "Aumentar classificados" })
      .isDisabled(),
  );
  // Add an athlete to Time A so we can check players inside Tabela card
  await p.getByRole("button", { name: "Adicionar atleta" }).first().click();
  await p.getByPlaceholder("Nome e sobrenome").fill("Ana Silva");
  await click("Salvar atleta");
  await click("Criar campeonato");
  await p.getByRole("heading", { name: "Copa 3x3 dos Amigos" }).waitFor();
  // No "Times" tab, and no "Cestinhas" tab when player tracking is off
  assert.equal(await btn("Times").count(), 0);
  assert.equal(await btn("Cestinhas").count(), 0);
  // Shows classification rounds + empty playoffs projection
  await p.getByRole("heading", { name: "Rodada 5" }).waitFor();
  await p
    .getByText(/Folga ·/)
    .first()
    .waitFor();
  await p.getByRole("heading", { name: "Playoffs" }).waitFor();
  await p.getByRole("heading", { name: "Rodada 1 · Semifinais" }).waitFor();
  await p.getByRole("heading", { name: "Rodada 2 · Final" }).waitFor();
  // Chaves tab shows empty playoffs bracket without repeating classification
  await click("Chaves");
  assert.equal(
    await p.getByRole("heading", { name: "Classificação" }).count(),
    0,
  );
  await p.getByRole("heading", { name: "Rodada 1 · Semifinais" }).waitFor();
  await p.getByRole("heading", { name: "Rodada 2 · Final" }).waitFor();
  // Tabela shows legend with icons and athletes inside team card
  await click("Tabela");
  await p.locator(".tableLegend").getByText("Vitórias").waitFor();
  await p.locator(".tableStats").first().locator("svg").nth(3).waitFor();
  await p.locator(".tablePlayers").getByText("Ana Silva").waitFor();
  // Play one match, then delete championship and verify finished game remains & new cup is allowed
  await click("Jogos");
  await click("Jogar");
  await click("Iniciar");
  await p.getByText("+2", { exact: true }).first().click();
  await click("Menu");
  await click("Encerrar agora");
  await click("Confirmar resultado");
  await click("Voltar ao campeonato");
  await click("Excluir campeonato");
  await p
    .getByRole("dialog")
    .getByRole("button", { name: "Excluir campeonato" })
    .click();
  await btn("Novo campeonato").waitFor();
  // Creating a championship with player scoring enabled shows Cestinhas tab
  await click("Novo campeonato");
  await p.getByLabel("Registrar quem pontuou").click();
  await click("Criar campeonato");
  await btn("Cestinhas").waitFor();
  await click("Excluir campeonato");
  await p
    .getByRole("dialog")
    .getByRole("button", { name: "Excluir campeonato" })
    .click();
  await btn("Novo campeonato").waitFor();
  const state = await p.evaluate(() =>
    JSON.parse(localStorage.getItem("baskhub.v1")),
  );
  assert.equal(state.cups.length, 0);
  assert.equal(state.games.length, 1);
  assert.equal(state.games[0].cup, "");
  await p.close();
}

try {
  await checkRosters(b);
  await checkChampionships(b);
  await p.goto("http://localhost:4173/baskhub/");
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await p.reload();
  await p.context().setOffline(true);
  await p.reload();
  assert.equal(await p.locator(".actions button").count(), 2);
  assert.deepEqual(await p.locator("footer button").allTextContents(), [
    "Jogos",
    "Campeonatos",
    "Atletas",
  ]);
  await button("Jogos");
  assert.equal(await p.locator(".hero").count(), 0);
  await button("Campeonatos");
  await p.getByText("Cadastre seu primeiro campeonato.").waitFor();
  await button("Início");
  await button("Ativar tema claro");
  await button("Ativar tema escuro");
  await click("Jogo rápido");
  await p.getByLabel("Meta de pontos").fill("17");
  await button("Configurações");
  assert.equal(await p.getByLabel("Anunciar placar").isChecked(), true);
  await button("Fechar");
  assert.equal(await p.getByLabel("Meta de pontos").inputValue(), "17");
  assert(await p.getByLabel("Controle de posse").isChecked());
  await button("Minutos");
  assert.equal(await p.getByLabel("Meta de pontos").count(), 0);
  await click("Múltiplos períodos");
  await button("4");
  await button("Meta de pontos");
  assert.equal(await p.getByLabel("Múltiplos períodos").count(), 0);
  await button("Ambos");
  assert(!(await p.getByLabel("Múltiplos períodos").isChecked()));
  await button("2×2");
  assert.equal(await p.getByLabel("Permitir banco de reservas").count(), 0);
  await button("3×3");
  await button("Tempo extra");
  await p.getByLabel("Minutos de tempo extra").fill("4");
  await button("Voltar");
  await button("Atletas");
  await button("Novo atleta");
  await p.getByPlaceholder("Nome e sobrenome").fill("  jOÃO  da silva 123!");
  await click("Atributos opcionais");
  await click("Destaque");
  await p.getByRole("button", { name: /^Grande/ }).click();
  await p.getByRole("button", { name: /^Leve/ }).click();
  await button("Salvar atleta");
  assert.equal((await data()).players[0].name, "João da Silva");
  assert.equal(await p.locator(".playerCard .avatar").innerText(), "JS");
  await button("Editar");
  await p.getByPlaceholder("Nº").fill("10");
  await button("Salvar atleta");
  await button("Novo atleta");
  await p.getByPlaceholder("Nome e sobrenome").fill("joao da silva");
  assert.equal(await p.getByText("Salvar atleta").isDisabled(), true);
  await p.getByPlaceholder("Nº").fill("23");
  assert.equal(await p.getByText("Salvar atleta").isEnabled(), true);
  await p.getByPlaceholder("Nome e sobrenome").fill("Lucas Reis");
  await p.getByPlaceholder("Nº").fill("10");
  assert.equal(await p.getByText("Salvar atleta").isDisabled(), true);
  await button("Fechar");
  await button("Filtros");
  assert.equal(
    await p
      .getByRole("button", { name: "Decrescente" })
      .getAttribute("aria-pressed"),
    "true",
  );
  await button("Iniciante");
  await button("Aplicar filtros");
  await p.getByText("Nenhum atleta encontrado.").waitFor();
  await button("Filtros");
  await button("Limpar filtros");
  await button("Aplicar filtros");
  await button("Configurações");
  await click("Exportar, importar ou zerar");
  const exported = p.waitForEvent("download");
  await button("Exportar histórico");
  const file = await exported;
  const json = await readFile(await file.path(), "utf8");
  assert.deepEqual(JSON.parse(json), await data());
  await p.getByLabel("Importar histórico").setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  });
  await p.getByRole("alert").waitFor();
  assert.deepEqual(await data(), JSON.parse(json));
  await button("Fechar");
  await button("Desativar");
  await p.getByRole("dialog").getByText("Voltar").click();
  assert.equal((await data()).players.length, 1);
  await button("Desativar");
  await button("Desativar atleta");
  assert.equal((await data()).players[0].inactive, true);
  await button("Configurações");
  await click("Exportar, importar ou zerar");
  await p.getByLabel("Importar histórico").setInputFiles({
    name: "baskhub.json",
    mimeType: "application/json",
    buffer: Buffer.from(json),
  });
  await p.locator(".answers button").first().click();
  assert.equal((await data()).players[0].inactive, true);
  const transfer = await p.evaluateHandle((raw) => {
    const dt = new DataTransfer();
    dt.items.add(new File([raw], "baskhub.json", { type: "application/json" }));
    return dt;
  }, json);
  await p.locator(".drop").dispatchEvent("drop", { dataTransfer: transfer });
  await p.locator(".answers .primary").click();
  await p.locator(".actions").waitFor();
  assert.deepEqual(await data(), JSON.parse(json));
  await click("Jogo rápido");
  await button("Sem camisa");
  await click("Iniciar jogo");
  assert(await p.getByText("+2", { exact: true }).first().isDisabled());
  await button("Iniciar");
  await click("+2");
  await button("Desfazer");
  await button("Cancelar");
  assert.equal((await data()).live.events.length, 1);
  await button("Desfazer");
  await button("Desfazer lance");
  assert.equal((await data()).live.events.length, 0);
  await button("Menu");
  await button("Encerrar agora");
  assert.equal(await p.getByText("Confirmar resultado").count(), 0);
  await button("Corrigir");
  assert.equal(await p.locator("dialog input").count(), 0);
  await p.locator(".correction button").first().click();
  assert.equal((await data()).live.events[0].manual, true);
  await button("Concluir");
  await button("Iniciar");
  await p.waitForTimeout(350);
  await p.reload();
  await p.getByText("Continuar partida").click();
  await p.setViewportSize({ width: 844, height: 390 });
  await button("Pausar");
  let { live } = await data();
  assert(live.elapsed >= 300);
  assert.equal(live.events.length, 1);
  assert.equal(live.teams[1].name, "Sem camisa");
  await click("Encerrar agora");
  await click("Confirmar resultado");
  for (const [ratio, width] of [
    ["9:16", 1080],
    ["16:9", 1920],
  ]) {
    await click(ratio);
    const pending = p.waitForEvent("download");
    await click("Baixar PNG");
    await button("Fechar");
    const file = await pending;
    const meta = await sharp(await file.path()).metadata();
    assert.equal(meta.width, width);
    assert.equal(meta.height, 3000 - width);
  }
  await p.setViewportSize({ width: 360, height: 740 });
  await click("Voltar");
  await click("Campeonato");
  await click("Criar campeonato");
  await button("Campeonatos");
  assert.equal(await p.getByText("Novo campeonato").count(), 0);
  await p.getByPlaceholder("Buscar campeonato").fill("outro");
  await p.getByText("Nenhum campeonato encontrado.").waitFor();
  await button("Início");
  await click("Campeonato");
  assert.equal((await data()).cups.length, 1);
  for (let i = 0; i < 3; i++) {
    await button("Jogar");
    await button("Iniciar");
    await click("+2");
    await button("Menu");
    await click("Encerrar agora");
    await click("Confirmar resultado");
    await click("Voltar ao campeonato");
  }
  const finishedCup = (await data()).cups[0];
  assert.equal(finishedCup.champ, finishedCup.series[0].a);
  await click("Voltar");
  await button("Início");
  await click("Jogo rápido");
  await click("1×1");
  await click("Registrar quem pontuou");
  for (let i = 0; i < 2; i++) {
    await p.getByText("Adicionar atleta", { exact: true }).first().click();
    await p
      .getByPlaceholder("Nome e sobrenome")
      .fill(i ? "José Sá" : "Cris Silva");
    await click("Salvar atleta");
  }
  await click("Iniciar jogo");
  await button("Iniciar");
  await click("+1");
  await p.getByRole("button", { name: /Cris Silva •/ }).click();
  const state = await data();
  assert.equal(state.live.events[0].player, state.live.teams[0].players[0].id);
  await button("Menu");
  await button("Encerrar agora");
  await button("Confirmar resultado");
  await button("Atletas");
  await p.getByPlaceholder("Buscar atleta").fill("Cris");
  await button("Desativar");
  await button("Desativar atleta");
  await button("Jogos");
  await p.locator("main button.row").first().click();
  await p.getByText(/Cris Silva • 1 pts/).waitFor();
  await button("Revanche");
  await p.getByText("Escalação indisponível").waitFor();
  await button("Entendi");
  await button("Início");
  await click("Jogo rápido");
  await button("Adicionar atleta");
  assert.equal(
    await p
      .locator("dialog")
      .getByText(/Cris Silva/)
      .count(),
    0,
  );
  await button("Fechar");
  await button("Atletas");
  await button("Filtros");
  await click("Mostrar desativados");
  await button("Aplicar filtros");
  await button("Reativar");
  await button("Jogos");
  await p.locator("main button.row").first().click();
  await button("Revanche");
  await button("Menu");
  await button("Salvar e sair");
  await button("Configurações");
  await click("Exportar, importar ou zerar");
  await button("Zerar histórico");
  await p.locator(".answers button").first().click();
  assert.equal((await data()).cups.length, 1);
  await button("Zerar histórico");
  await p.locator(".answers .primary").click();
  await p.locator(".actions").waitFor();
  const reset = await data();
  assert.equal(reset.games.length + reset.cups.length, 0);
  assert.equal(reset.live, null);
  assert.deepEqual(
    reset.players.map((x) => x.id),
    state.players.map((x) => x.id),
  );
  const samples = Array.from({ length: 6 }, (_, i) => ({
    ...state.games[0],
    id: "partida" + i,
  }));
  await p.evaluate((games) => {
    const db = JSON.parse(localStorage.getItem("baskhub.v1"));
    localStorage.setItem("baskhub.v1", JSON.stringify({ ...db, games }));
  }, samples);
  await p.reload();
  await p.locator(".actions").waitFor();
  assert.equal(await p.locator("main .row").count(), 5);
  await button("Jogos");
  assert.equal(await p.locator("main .row").count(), 6);
  await button("Início");
  assert.equal(await p.locator("main .row").count(), 5);
  await button("Configurações");
  await click("Exportar, importar ou zerar");
  await button("Zerar histórico");
  await click("Apagar também os atletas");
  await p.locator(".answers .primary").click();
  await p.locator("dialog").first().waitFor({ state: "detached" });
  assert.equal((await data()).players.length, 0);
  assert.deepEqual(errors, []);
  console.log("Offline, retomada, placar, exportação, mata-mata e autoria OK");
} finally {
  await b.close();
}
