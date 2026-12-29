// Baixa todos os modelos 3D do catálogo (uns 300 MB), que não cabem no repositório.
//   node scripts/fetch-models3d.mjs [pasta]   (padrão: public; o Dockerfile usa outra)
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { listModelFiles } from "./models3d-files.mjs";

const root = join(import.meta.dirname, "..");
const { base, commit, models } = JSON.parse(readFileSync(join(root, "src/data/models3d-catalog.json"), "utf8"));
const target = join(process.argv[2] ?? join(root, "public"), base);
const clone = mkdtempSync(join(tmpdir(), "models3d-"));
const git = (...args) => execFileSync("git", ["-C", clone, ...args], { stdio: ["ignore", "ignore", "inherit"] });

try {
  git("init", "--quiet", "--initial-branch=main");
  git("remote", "add", "origin", "https://github.com/cihataykas/talktofit-3d-exercises.git");
  git("sparse-checkout", "set", "--cone", "data");
  // Buscar pelo commit fixa o conteúdo: o Git confere o hash.
  git("fetch", "--quiet", "--depth", "1", "--filter=blob:none", "origin", commit);
  git("checkout", "--quiet", commit);
  cpSync(join(clone, "data"), target, { recursive: true });
  cpSync(join(clone, "LICENSE"), join(target, "LICENSE.txt"));
} finally {
  rmSync(clone, { recursive: true, force: true });
}

const files = Object.keys(models).flatMap((id) => listModelFiles(target, id));
const missing = [...new Set(files)].filter((file) => !existsSync(join(target, file)));
if (missing.length > 0) throw new Error(`Faltam arquivos dos modelos 3D: ${missing.slice(0, 5).join(", ")}`);
console.log(`${Object.keys(models).length} modelos em ${target}`);
