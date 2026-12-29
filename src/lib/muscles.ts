import type { AppSnapshot, Exercise, ExerciseGroup } from "../types/fitness";
import { getSessionDay } from "./checkins";
import { findModel3D } from "./models3d";

/** Séries por músculo, com os nomes em português de models3d.ts. */
export type MuscleLoad = Map<string, number>;

/** Para exercícios sem modelo 3D, vale o foco escrito no plano. */
const FOCUS: [RegExp, string[]][] = [
  [/peit/, ["Peito"]],
  [/costa|dorsa/, ["Dorsais", "Meio das costas"]],
  [/ombr|deltoid/, ["Ombro anterior", "Ombro lateral", "Ombro posterior"]],
  [/trapez/, ["Trapézio"]],
  [/bicep|braco/, ["Bíceps"]],
  [/tricep|braco/, ["Tríceps"]],
  [/quadricep|perna|inferior/, ["Quadríceps"]],
  [/posterior|perna|inferior/, ["Posterior de coxa"]],
  [/glut|perna|inferior/, ["Glúteos"]],
  [/panturr/, ["Panturrilha"]],
  [/abdom|core/, ["Abdômen"]],
];

function add(load: MuscleLoad, muscle: string, sets: number): void {
  load.set(muscle, (load.get(muscle) ?? 0) + sets);
}

function addExercise(load: MuscleLoad, name: string, sets: number): void {
  // Um músculo que só ajuda no movimento conta uma parte da série.
  for (const { label, share } of findModel3D(name)?.muscles ?? []) add(load, label, sets * share);
}

export function getWorkoutMuscles(exercises: Pick<Exercise, "name" | "sets">[], focus?: ExerciseGroup["focus"]): MuscleLoad {
  const load: MuscleLoad = new Map();
  for (const { name, sets } of exercises) addExercise(load, name, Number(sets.match(/\d+/)?.[0] ?? 1));
  if (load.size === 0 && focus) {
    const text = focus.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    for (const [pattern, muscles] of FOCUS) if (pattern.test(text)) muscles.forEach((muscle) => add(load, muscle, 1));
  }
  return load;
}

/** Séries feitas por músculo, do dia `since` em diante. */
export function getTrainedMuscles(snapshot: AppSnapshot, since: string): MuscleLoad {
  const names = new Map<string, string>();
  for (const series of snapshot.series) {
    for (const { id, name } of [...(series.removedExercises ?? []), ...Object.values(series.exercisesByGroup ?? {}).flat()]) names.set(id, name);
  }
  const load: MuscleLoad = new Map();
  for (const session of snapshot.sessions) {
    if (session.status !== "finished" || getSessionDay(session) < since) continue;
    for (const { exerciseId, status, setProgress } of session.exercises) {
      const done = setProgress?.filter((set) => set.completed).length ?? (status === "completed" ? 1 : 0);
      const name = names.get(exerciseId);
      if (name && done > 0) addExercise(load, name, done);
    }
  }
  return load;
}

/** Do mais ao menos trabalhado. */
export function rankMuscles(load: MuscleLoad): { muscle: string; sets: number }[] {
  return [...load].map(([muscle, sets]) => ({ muscle, sets })).sort((a, b) => b.sets - a.sets);
}
