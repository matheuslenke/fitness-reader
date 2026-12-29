import type { SupabaseClient } from "@supabase/supabase-js";
import type { AppSnapshot } from "../types/fitness";
import { buildNewAccountSnapshot, ensureAppSnapshot } from "./storage";

type FitnessAppStateRow = {
  profile: unknown;
  series: unknown;
  sessions: unknown;
  template_library: unknown;
  updated_at: string;
};

/** updatedAt identifica a versão do servidor em que as edições locais se baseiam. */
export type RemoteState = { snapshot: AppSnapshot; updatedAt: string };

const COLUMNS = "profile, series, sessions, template_library, updated_at";

/** O que o login informa do usuário; serve ao app e ao servidor MCP. */
export type AccountUser = { id: string; email?: string; user_metadata?: Record<string, unknown> };

export function getUserDisplayName(user: AccountUser): string {
  for (const candidate of [user.user_metadata?.full_name, user.user_metadata?.name]) {
    if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
  }
  return user.email ?? "Atleta";
}

function snapshotToRow(userId: string, snapshot: AppSnapshot) {
  const nextSnapshot = ensureAppSnapshot(snapshot);

  return {
    user_id: userId,
    profile: nextSnapshot.profile,
    series: nextSnapshot.series,
    sessions: nextSnapshot.sessions,
    template_library: nextSnapshot.templateLibrary,
  };
}

function rowToSnapshot(row: FitnessAppStateRow): AppSnapshot {
  return ensureAppSnapshot({
    profile: row.profile,
    series: row.series,
    sessions: row.sessions,
    templateLibrary: row.template_library,
  } as Partial<AppSnapshot>);
}

function rowToState(row: FitnessAppStateRow): RemoteState {
  return { snapshot: rowToSnapshot(row), updatedAt: row.updated_at };
}

async function findAppState(client: SupabaseClient, userId: string): Promise<RemoteState | null> {
  const { data, error } = await client
    .from("fitness_app_state")
    .select(COLUMNS)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw error;
  return data ? rowToState(data as FitnessAppStateRow) : null;
}

/** Lê o estado da conta; no primeiro acesso, cria um vazio. */
export async function readSupabaseAppState(client: SupabaseClient, user: AccountUser): Promise<RemoteState> {
  const saved = await findAppState(client, user.id);
  if (saved) return saved;

  // Nunca sobrescreve: outro aparelho pode ter criado a linha nesse meio tempo.
  const { error } = await client
    .from("fitness_app_state")
    .upsert(snapshotToRow(user.id, buildNewAccountSnapshot(getUserDisplayName(user))), {
      onConflict: "user_id",
      ignoreDuplicates: true,
    });
  if (error) throw error;
  const created = await findAppState(client, user.id);
  if (!created) throw new Error("O estado da conta não foi criado.");
  return created;
}

/** Grava só se a conta ainda estiver na versão baseUpdatedAt; senão, devolve null. */
export async function writeSupabaseAppState(
  client: SupabaseClient,
  userId: string,
  snapshot: AppSnapshot,
  baseUpdatedAt: string,
): Promise<RemoteState | null> {
  const { data, error } = await client
    .from("fitness_app_state")
    .update(snapshotToRow(userId, snapshot))
    .eq("user_id", userId)
    .eq("updated_at", baseUpdatedAt)
    .select(COLUMNS)
    .maybeSingle();

  if (error) throw error;
  return data ? rowToState(data as FitnessAppStateRow) : null;
}
