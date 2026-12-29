// Atualiza para outra versão do TalktoFit 3D Exercises: o player, o catálogo com todos os exercícios
// e os arquivos dos modelos que já ficam no repositório (os dos planos). O resto vem de fetch-models3d.mjs.
//   git clone https://github.com/cihataykas/talktofit-3d-exercises /algum/lugar
//   node scripts/sync-models3d.mjs /algum/lugar [ids de outros modelos para guardar no repositório]
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { listModelFiles } from "./models3d-files.mjs";

const source = process.argv[2];
if (!source) throw new Error("Informe a pasta do clone de talktofit-3d-exercises.");
const root = join(import.meta.dirname, "..");
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const commit = git("-C", source, "rev-parse", "HEAD");
const base = `/models3d/${commit.slice(0, 10)}`;
const upstream = readJson(join(source, "data/catalog.json"));

const named = new Set(readJson(join(root, "src/data/exercise-models.json")).map(({ id }) => id));
const unnamed = upstream.filter(({ id }) => !named.has(id));
if (unnamed.length > 0) throw new Error(`Dê um nome em português em exercise-models.json para: ${unnamed.map(({ id }) => id).join(", ")}`);
const models = Object.fromEntries(upstream.map(({ id, name, muscles, mistakes }) => [id, { name, muscles, mistakes }]));

const kept = git("-C", root, "ls-files", "public/models3d").split("\n").flatMap((path) => path.match(/clips\/(.+)-male\.bin$/)?.[1] ?? []);
const files = new Set(["equipment/gym3d-LICENSE.txt"]);
for (const id of [...kept, ...process.argv.slice(3)]) {
  if (!models[id]) throw new Error(`O modelo "${id}" não existe no catálogo.`);
  for (const file of listModelFiles(join(source, "data"), id)) files.add(file);
}

// O commit no caminho permite cache eterno: versão nova, endereço novo.
rmSync(join(root, "public/models3d"), { recursive: true, force: true });
const target = join(root, "public", base);
for (const file of files) {
  mkdirSync(dirname(join(target, file)), { recursive: true });
  cpSync(join(source, "data", file), join(target, file));
}
cpSync(join(source, "LICENSE"), join(target, "LICENSE.txt"));
writeFileSync(join(root, "src/data/models3d-catalog.json"), `${JSON.stringify({ base, commit, models }, null, 1)}\n`);

for (const name of ["asset", "index", "paint", "skin"]) {
  const code = readFileSync(join(source, "web/src/player", `${name}.ts`), "utf8");
  writeFileSync(
    join(root, "src/vendor/talktofit-player", `${name}.ts`),
    `// @ts-nocheck: copiado sem mudanças de cihataykas/talktofit-3d-exercises (MIT, ver LICENSE); atualize com scripts/sync-models3d.mjs.\n${code}`,
  );
}
console.log(`${upstream.length} modelos no catálogo, ${files.size} arquivos no repositório, commit ${commit}`);
console.log("Arquivos novos em public/models3d precisam de git add -f.");
