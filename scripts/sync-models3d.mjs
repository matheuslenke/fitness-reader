// Copia do TalktoFit 3D Exercises só o que os exercícios de src/data/exercise-models.json usam.
//   git clone https://github.com/cihataykas/talktofit-3d-exercises /algum/lugar
//   node scripts/sync-models3d.mjs /algum/lugar
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const source = process.argv[2];
if (!source) throw new Error("Informe a pasta do clone de talktofit-3d-exercises.");
const root = join(import.meta.dirname, "..");
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));

const commit = execFileSync("git", ["-C", source, "rev-parse", "--short=10", "HEAD"], { encoding: "utf8" }).trim();
const upstream = new Map(readJson(join(source, "data/catalog.json")).map((item) => [item.id, item]));
const files = new Set(["skins/male.jpg", "skins/female.jpg", "equipment/gym3d-LICENSE.txt"]);
const models = {};

for (const { id } of readJson(join(root, "src/data/exercise-models.json"))) {
  const item = upstream.get(id);
  if (!item) throw new Error(`O modelo "${id}" não existe no catálogo.`);
  models[id] = { name: item.name, muscles: item.muscles, mistakes: item.mistakes };
  for (const sex of ["male", "female"]) {
    const path = `clips/${id}-${sex}.bin`;
    const clip = readFileSync(join(source, "data", path));
    const header = JSON.parse(clip.subarray(8, clip.readUInt32LE(4)).toString("utf8"));
    const equipment = [header.prop, header.stationary, ...(header.pieces ?? []).map(([name]) => name), ...(header.rigid ?? [])];
    files.add(path);
    for (const name of [`rigs/${header.rig}`, ...equipment.filter(Boolean).map((name) => `equipment/${name}`)]) {
      files.add(`${name}.json`).add(`${name}.bin`);
    }
  }
}

// O commit no caminho permite cache eterno: versão nova, endereço novo.
rmSync(join(root, "public/models3d"), { recursive: true, force: true });
const target = join(root, "public/models3d", commit);
for (const file of files) {
  mkdirSync(dirname(join(target, file)), { recursive: true });
  cpSync(join(source, "data", file), join(target, file));
}
cpSync(join(source, "LICENSE"), join(target, "LICENSE.txt"));
writeFileSync(join(root, "src/data/models3d-catalog.json"), `${JSON.stringify({ base: `/models3d/${commit}`, models }, null, 1)}\n`);

for (const name of ["asset", "index", "paint", "skin"]) {
  const code = readFileSync(join(source, "web/src/player", `${name}.ts`), "utf8");
  writeFileSync(
    join(root, "src/vendor/talktofit-player", `${name}.ts`),
    `// @ts-nocheck: copiado sem mudanças de cihataykas/talktofit-3d-exercises (MIT, ver LICENSE); atualize com scripts/sync-models3d.mjs.\n${code}`,
  );
}
console.log(`${Object.keys(models).length} modelos, ${files.size} arquivos, commit ${commit}`);
