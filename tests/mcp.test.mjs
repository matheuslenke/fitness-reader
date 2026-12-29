import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createServer } from "vite";

process.env.TZ = "America/Sao_Paulo";
const server = await createServer({ server: { middlewareMode: true }, appType: "custom" });
after(() => server.close());

const { TOOLS } = await server.ssrLoadModule("/mcp/tools.ts");
const storage = await server.ssrLoadModule("/src/lib/storage.ts");
const { mergeSnapshots } = await server.ssrLoadModule("/src/lib/merge.ts");

function openAccount(initial = storage.buildNewAccountSnapshot("Ana")) {
  const account = {
    // O banco guarda JSON: o que não sobrevive a ele não pode passar no teste.
    snapshot: structuredClone(initial),
    read: async () => storage.ensureAppSnapshot(account.snapshot),
    change: async (update) => {
      const { snapshot, result } = update(await account.read());
      account.snapshot = JSON.parse(JSON.stringify(snapshot));
      return result;
    },
  };
  const call = (name, args = {}) => TOOLS.find((tool) => tool.name === name).run(account, args);
  return { account, call };
}

const exercise = (nome, extra = {}) => ({ nome, series: 3, repeticoes: "10-12", ...extra });
const workout = (letra, ...exercicios) => ({ letra, exercicios });

test("a new account starts without the bundled plans and stays that way", () => {
  const snapshot = storage.ensureAppSnapshot(JSON.parse(JSON.stringify(storage.buildNewAccountSnapshot("Ana"))));
  assert.equal(snapshot.profile.name, "Ana");
  assert.deepEqual(snapshot.templateLibrary, { templates: [], bundledPlans: false });
  const imported = storage.replaceTemplateLibrary(snapshot, { templates: [{ id: "p", name: "P", groups: [] }] });
  assert.deepEqual(storage.ensureAppSnapshot(imported).templateLibrary.templates.map(({ id }) => id), ["p"]);
});

test("the AI registers a plan, starts the cycle and the app suggests its first workout", async () => {
  const { account, call } = openAccount();
  const result = await call("criar_plano", {
    nome: "AB",
    iniciar_ciclo: true,
    semanas: 4,
    treinos: [
      workout("A", exercise("Supino reto com barra", { sequencia: "1" }), exercise("Crucifixo reto", { sequencia: "1" }), exercise("Inventado")),
      workout("B", exercise("Leg press 45", { series: "4" })),
    ],
  });
  assert.deepEqual(result.sem_animacao_nem_video, ["Inventado"]);
  const [cycle] = account.snapshot.series;
  assert.equal(cycle.status, "active");
  const [first, second, third] = cycle.exercisesByGroup.A;
  assert.ok(first.sequenceId && first.sequenceId === second.sequenceId);
  assert.equal(first.sequenceType, "bi-set");
  assert.equal(third.sequenceId, null);
  assert.equal((await call("ver_resumo")).proximo_treino, "A");
});

test("editing a plan keeps ids and omitted fields, and only reaches the cycle when asked", async () => {
  const { account, call } = openAccount();
  const { plano } = await call("criar_plano", {
    nome: "A", iniciar_ciclo: true, treinos: [workout("A", exercise("Supino", { descanso: "90 seg" }), exercise("Rosca"))],
  });
  const [supino, rosca] = account.snapshot.templateLibrary.templates[0].groups[0].exercises;
  const edit = { plano_id: plano.id, treinos: [workout("A", exercise("Rosca", { id: supino.id }), exercise("Rosca", { series: 5 }))] };
  await call("editar_plano", edit);
  const edited = account.snapshot.templateLibrary.templates[0].groups[0].exercises;
  assert.deepEqual(edited.map(({ id }) => id), [supino.id, rosca.id]);
  assert.equal(edited[0].rest, "90 seg");
  assert.equal(account.snapshot.series[0].exercisesByGroup.A[0].name, "Supino");
  await call("editar_plano", { ...edit, aplicar_no_ciclo_ativo: true });
  assert.equal(account.snapshot.series[0].exercisesByGroup.A[1].sets, "5");
});

test("a logged workout counts as a check-in and its loads outlive the exercise", async () => {
  const { account, call } = openAccount();
  await call("criar_plano", { nome: "A", iniciar_ciclo: true, treinos: [workout("A", exercise("Supino"), exercise("Rosca"))] });
  const logged = await call("registrar_treino", {
    treino: "A",
    exercicios: [{ exercicio: "supino", series: [{ repeticoes: 10, carga_kg: 40 }, { repeticoes: 8, carga_kg: 45 }] }],
  });
  assert.deepEqual(logged.exercicios.map(({ situacao }) => situacao), ["feito", "pulado"]);
  await call("editar_ciclo", { treinos: [workout("A", exercise("Crucifixo reto"))] });
  assert.deepEqual((await call("historico_de_cargas")).map(({ exercicio, cargas }) => [exercicio, cargas[0].carga_kg]), [["Supino", 45]]);
  assert.equal((await call("listar_treinos")).treinos[0].exercicios[0].nome, "Supino");
  assert.equal((await call("ver_resumo")).dias_treinados_na_semana, 1);
  assert.equal(account.snapshot.series[0].exercisesByGroup.A.length, 1);
});

test("bad requests are refused without changing the account", async () => {
  const { account, call } = openAccount();
  await call("criar_plano", { nome: "A", iniciar_ciclo: true, treinos: [workout("A", exercise("Supino"))] });
  const before = structuredClone(account.snapshot);
  const plan = (treinos) => call("criar_plano", { nome: "X", treinos });
  await assert.rejects(plan([workout("A", exercise("Supino", { video_url: "javascript:alert(1)" }))]), /YouTube/);
  await assert.rejects(plan([{ ...workout("A", exercise("Supino")), aquecimento: [{ nome: "x", prescricao: "1", video_url: "javascript:alert(1)" }] }]), /YouTube/);
  await assert.rejects(plan([workout("A", exercise("Supino")), workout("A", exercise("Rosca"))]), /repetidas/);
  await assert.rejects(call("registrar_treino", { data: "2999-01-01", treino: "A" }), /futuro/);
  await assert.rejects(call("registrar_treino", { treino: "Z" }), /não tem o treino Z/);
  await assert.rejects(call("ver_plano", { plano_id: "outro" }), /Não há plano/);
  await assert.rejects(call("editar_ciclo", { remover_treinos: ["A"] }), /pelo menos um treino/);
  assert.deepEqual(account.snapshot, before);
});

test("plans that ship with the app cannot be deleted, since they would come back", async () => {
  const { call } = openAccount(storage.buildDefaultSnapshot());
  await assert.rejects(call("excluir_plano", { plano_id: "default" }), /vem no app/);
});

test("changes from the app and from the AI are merged unless both touch the same thing", async () => {
  const { account, call } = openAccount();
  await call("criar_plano", { nome: "A", iniciar_ciclo: true, treinos: [workout("A", exercise("Supino")), workout("B", exercise("Leg press 45"))] });
  const base = await account.read();
  const cycleId = base.series[0].id;
  const started = storage.createSession(base, cycleId, "A");
  const mine = storage.addExerciseWeightEntry(started, cycleId, base.series[0].exercisesByGroup.A[0].id, 50);
  await call("editar_ciclo", { nome: "Novo nome", treinos: [workout("B", exercise("Agachamento hack"))] });
  await call("criar_plano", { nome: "Outro", treinos: [workout("A", exercise("Rosca"))] });
  const merged = mergeSnapshots(base, mine, await account.read());
  assert.equal(merged.sessions.length, 1);
  assert.equal(merged.templateLibrary.templates.length, 2);
  assert.equal(merged.series[0].name, "Novo nome");
  assert.equal(merged.series[0].exercisesByGroup.B[0].name, "Agachamento hack");
  assert.equal(Object.values(merged.series[0].exerciseWeights)[0][0].weight, 50);

  const renamed = storage.updateSeries(base, cycleId, { name: "Meu nome" });
  assert.equal(mergeSnapshots(base, renamed, await account.read()), null);
  assert.equal(mergeSnapshots(base, storage.deleteSeries(base, cycleId), await account.read()), null);
});
