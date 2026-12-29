import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { after, test } from "node:test";
import { createServer } from "vite";
import { listModelFiles } from "../scripts/models3d-files.mjs";

const server = await createServer({ server: { middlewareMode: true }, appType: "custom" });
after(() => server.close());
const { findModel3D, MODELS_URL, searchExercises } = await server.ssrLoadModule("/src/lib/models3d.ts");
const { defaultTemplateLibrary } = await server.ssrLoadModule("/src/data/exercises.ts");
const { base, models } = JSON.parse(readFileSync("src/data/models3d-catalog.json", "utf8"));
const names = JSON.parse(readFileSync("src/data/exercise-models.json", "utf8"));

test("the same exercise is found however its name is written", () => {
  assert.equal(findModel3D("SUPINO RETO NA BARRA").id, "barbell-bench-press");
  assert.equal(findModel3D("Leg Press 45º").id, findModel3D("LEG PRESS 45").id);
  assert.equal(findModel3D("ENCOLHIMENTO C/HALTERES").id, "dumbbell-shrug");
  assert.equal(findModel3D("Cadeira Extensora (para aquecimento e pré-exaustão)").id, "machine-leg-extension");
  assert.equal(findModel3D("Afundo com Halteres").similar, true);
  assert.equal(findModel3D("Exercício inventado"), null);
});

test("every exercise of the bundled plans has a model, except the known gap", () => {
  const missing = new Set();
  for (const template of defaultTemplateLibrary.templates)
    for (const group of template.groups)
      for (const { name } of group.exercises) if (!findModel3D(name)) missing.add(name);
  assert.deepEqual([...missing], ["ABDOME LATERAL 2 PERNAS"]);
});

test("every model of the catalog has a Portuguese name of its own and is translated", () => {
  assert.equal(base, MODELS_URL);
  assert.deepEqual(names.map(({ id }) => id).sort(), Object.keys(models).sort());
  for (const { id, names: exact } of names) {
    for (const name of exact) {
      const model = findModel3D(name);
      assert.equal(model.id, id, name);
      assert.equal(model.similar, false, name);
    }
    const model = findModel3D(exact[0]);
    models[id].muscles.forEach(({ name }, i) => assert.notEqual(model.muscles[i].label, name));
    models[id].mistakes.forEach(({ label }, i) => assert.notEqual(model.mistakes[i].label, label));
  }
});

test("the models kept in the repository have all their files", () => {
  const kept = execFileSync("git", ["ls-files", `public${base}/clips`], { encoding: "utf8" }).match(/[^/]+(?=-male\.bin)/g);
  assert.ok(kept.length >= 82);
  for (const id of kept) for (const file of listModelFiles(`public${base}`, id)) assert.ok(existsSync(`public${base}/${file}`), file);
});

test("the search ignores accents and plurals and ranks names before muscles", () => {
  const search = (...args) => searchExercises(...args).map(({ name }) => name);
  assert.equal(search("").length, names.length);
  assert.ok(search("agachamento bulgaro halter").includes("Agachamento búlgaro com halteres"));
  assert.deepEqual(search("hammer curl"), search("HAMMER  CURL"));
  assert.ok(search("hammer curl").includes("Rosca martelo com halteres"));
  assert.ok(search("trx remada").length > 0);
  assert.match(search("ombros")[0], /ombro/i);
  assert.ok(search("costas").includes("Barra fixa pegada pronada"));
  assert.ok(search("", "Peito").includes("Supino reto com barra"));
  assert.ok(!search("", "Peito").includes("Cadeira extensora"));
  assert.deepEqual(search("xyzxyz"), []);
});
