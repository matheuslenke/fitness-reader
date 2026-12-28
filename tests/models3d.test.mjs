import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { after, test } from "node:test";
import { createServer } from "vite";

const server = await createServer({ server: { middlewareMode: true }, appType: "custom" });
after(() => server.close());
const { findModel3D, MODELS_URL } = await server.ssrLoadModule("/src/lib/models3d.ts");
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

test("every model has its files and is fully translated", () => {
  assert.equal(base, MODELS_URL);
  for (const { id, names: exact = [], similar = [] } of names) {
    const readHeader = (sex) => {
      const clip = readFileSync(`public${base}/clips/${id}-${sex}.bin`);
      return JSON.parse(clip.subarray(8, clip.readUInt32LE(4)).toString());
    };
    for (const sex of ["male", "female"]) {
      const { rig, prop, stationary, pieces = [], rigid = [] } = readHeader(sex);
      const equipment = [prop, stationary, ...pieces.map(([name]) => name), ...rigid].filter(Boolean);
      for (const path of [`rigs/${rig}`, ...equipment.map((name) => `equipment/${name}`)])
        for (const type of ["json", "bin"]) assert.ok(existsSync(`public${base}/${path}.${type}`), path);
    }
    const model = findModel3D([...exact, ...similar][0]);
    assert.equal(model.id, id);
    models[id].muscles.forEach(({ name }, i) => assert.notEqual(model.muscles[i].label, name));
    models[id].mistakes.forEach(({ label }, i) => assert.notEqual(model.mistakes[i].label, label));
  }
});
