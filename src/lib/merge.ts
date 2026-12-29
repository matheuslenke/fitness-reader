import type { AppSnapshot } from "../types/fitness";
import { ensureAppSnapshot } from "./storage";

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Igualdade de JSON: a ordem das chaves não conta (o jsonb do Postgres a muda). */
export function sameJson(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, index) => sameJson(item, b[index]));
  }
  if (!isObject(a) || !isObject(b)) return false;
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((key) => sameJson(a[key], b[key]));
}

class MergeConflict extends Error {}

const hasIds = (value: unknown): value is (Json & { id: string })[] =>
  Array.isArray(value) && value.every((item) => isObject(item) && typeof item.id === "string");

function merge(base: unknown, mine: unknown, theirs: unknown): unknown {
  if (sameJson(mine, base) || sameJson(mine, theirs)) return theirs;
  if (sameJson(theirs, base)) return mine;
  if (isObject(mine) && isObject(theirs)) {
    const from = isObject(base) ? base : {};
    const merged: Json = {};
    for (const key of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
      const value = merge(from[key], mine[key], theirs[key]);
      if (value !== undefined) merged[key] = value;
    }
    return merged;
  }
  if (hasIds(mine) && hasIds(theirs) && (base === undefined || hasIds(base))) {
    const find = (list: { id: string }[] | undefined, id: string) => list?.find((item) => item.id === id);
    const ids = new Set([...mine, ...theirs].map(({ id }) => id));
    return [...ids]
      .map((id) => merge(find(base, id), find(mine, id), find(theirs, id)))
      .filter((item) => item !== undefined);
  }
  throw new MergeConflict();
}

/**
 * Junta o que mudou neste aparelho com o que mudou na conta (outro aparelho ou a IA)
 * desde a versão em comum. null: os dois lados mudaram a mesma coisa.
 */
export function mergeSnapshots(base: AppSnapshot, mine: AppSnapshot, theirs: AppSnapshot): AppSnapshot | null {
  try {
    return ensureAppSnapshot(merge(base, mine, theirs) as AppSnapshot);
  } catch (error) {
    if (error instanceof MergeConflict) return null;
    throw error;
  }
}
