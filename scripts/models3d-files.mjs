import { readFileSync } from "node:fs";
import { join } from "node:path";

/** Tudo o que o player baixa para mostrar um exercício, a partir da pasta de dados. */
export function listModelFiles(data, id) {
  const files = ["skins/male.jpg", "skins/female.jpg"];
  for (const sex of ["male", "female"]) {
    const path = `clips/${id}-${sex}.bin`;
    const clip = readFileSync(join(data, path));
    const { rig, prop, stationary, pieces = [], rigid = [] } = JSON.parse(clip.subarray(8, clip.readUInt32LE(4)).toString("utf8"));
    const equipment = [prop, stationary, ...pieces.map(([name]) => name), ...rigid].filter(Boolean);
    files.push(path);
    for (const name of [`rigs/${rig}`, ...equipment.map((item) => `equipment/${item}`)]) files.push(`${name}.json`, `${name}.bin`);
  }
  return files;
}
