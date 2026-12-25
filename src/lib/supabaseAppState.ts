import type { User } from "@supabase/supabase-js";
import type { AppSnapshot } from "../types/fitness";
import { buildDefaultSnapshot, ensureAppSnapshot } from "./storage";
import { requireSupabase } from "./supabase";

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

function getUserDisplayName(user: User): string {
  const metadata = user.user_metadata as Record<string, unknown>;
  const fullName = metadata.full_name;
  const name = metadata.name;

  if (typeof fullName === "string" && fullName.trim()) {
    return fullName.trim();
  }

  if (typeof name === "string" && name.trim()) {
    return name.trim();
  }

  return user.email ?? "Atleta";
}

function buildDefaultSnapshotForUser(user: User): AppSnapshot {
  const snapshot = buildDefaultSnapshot();

  return {
    ...snapshot,
    profile: {
      ...snapshot.profile,
      name: getUserDisplayName(user),
    },
  };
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

export async function readSupabaseAppState(user: User): Promise<RemoteState> {
  const { data, error } = await requireSupabase()
    .from("fitness_app_state")
    .select(COLUMNS)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) throw error;
  if (data) return rowToState(data as FitnessAppStateRow);
  return await writeSupabaseAppState(user.id, buildDefaultSnapshotForUser(user));
}

export async function writeSupabaseAppState(
  userId: string,
  snapshot: AppSnapshot,
): Promise<RemoteState> {
  const { data, error } = await requireSupabase()
    .from("fitness_app_state")
    .upsert(snapshotToRow(userId, snapshot), { onConflict: "user_id" })
    .select(COLUMNS)
    .single();

  if (error) throw error;
  return rowToState(data as FitnessAppStateRow);
}
