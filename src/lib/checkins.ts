import type { AppSnapshot, Exercise, Series, Session } from "../types/fitness";
import { dateKey } from "./utils";

/** Acima disso, a sessão foi esquecida aberta: a duração não significa nada. */
const FORGOTTEN_AFTER_MS = 6 * 60 * 60 * 1000;

export type SessionsByDay = Map<string, Session[]>;

export function parseKey(key: string): Date {
  const [year = 1970, month = 1, day = 1] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function addDays(key: string, days: number): string {
  const date = parseKey(key);
  date.setDate(date.getDate() + days);
  return dateKey(date);
}

/** O dia do treino é o dia em que ele começou, no fuso do aparelho. */
export function getSessionDay(session: Session): string {
  return dateKey(new Date(session.startedAt));
}

export function groupSessionsByDay(sessions: Session[]): SessionsByDay {
  const days: SessionsByDay = new Map();
  for (const session of sessions) {
    if (session.status === "canceled") continue;
    const key = getSessionDay(session);
    days.set(key, [...(days.get(key) ?? []), session]);
  }
  return days;
}

/** Check-in = treino finalizado. Um treino só em aberto ainda não conta. */
export function hasCheckin(days: SessionsByDay, key: string): boolean {
  return (days.get(key) ?? []).some((session) => session.status === "finished");
}

/** Semanas começam na segunda-feira. */
export function getWeekKeys(key: string): string[] {
  const monday = addDays(key, -((parseKey(key).getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
}

/** Semanas completas que cobrem o mês; inclui dias dos meses vizinhos. */
export function getMonthWeeks(monthKey: string): string[][] {
  const weeks: string[][] = [];
  let week = getWeekKeys(`${monthKey}-01`);
  while (weeks.length === 0 || week[0]!.startsWith(monthKey)) {
    weeks.push(week);
    week = getWeekKeys(addDays(week[0]!, 7));
  }
  return weeks;
}

export function shiftMonth(monthKey: string, months: number): string {
  const date = parseKey(`${monthKey}-01`);
  date.setMonth(date.getMonth() + months);
  return dateKey(date).slice(0, 7);
}

export function countCheckinDays(days: SessionsByDay, keys: string[]): number {
  return keys.filter((key) => hasCheckin(days, key)).length;
}

export function countMonthCheckins(days: SessionsByDay, monthKey: string): number {
  return countCheckinDays(
    days,
    [...days.keys()].filter((key) => key.startsWith(monthKey)),
  );
}

/** Semanas seguidas com ao menos um treino. A semana atual vazia não quebra a sequência. */
export function getWeekStreak(days: SessionsByDay, today: string): number {
  let cursor = today;
  let streak = 0;
  if (countCheckinDays(days, getWeekKeys(cursor)) === 0) cursor = addDays(cursor, -7);
  while (countCheckinDays(days, getWeekKeys(cursor)) > 0) {
    streak++;
    cursor = addDays(cursor, -7);
  }
  return streak;
}

export function getSeriesGroups(series: Series | null): string[] {
  return Object.keys(series?.exercisesByGroup ?? {});
}

/** Próximo treino da rotação: o que vem depois do último do ciclo, mesmo se ficou aberto. */
export function getNextGroup(series: Series, sessions: Session[]): string | null {
  const groups = getSeriesGroups(series);
  let last: Session | null = null;
  for (const session of sessions) {
    if (session.seriesId !== series.id || session.status === "canceled") continue;
    if (!groups.includes(session.group)) continue;
    if (last == null || session.startedAt > last.startedAt) last = session;
  }
  if (last == null) return groups[0] ?? null;
  return groups[(groups.indexOf(last.group) + 1) % groups.length] ?? null;
}

export function getWeeklyGoal(snapshot: AppSnapshot, series: Series | null): number {
  const fallback = getSeriesGroups(series).length || 3;
  return Math.min(7, Math.max(1, snapshot.profile.weeklyGoal ?? fallback));
}

export function isForgotten(session: Session, now = Date.now()): boolean {
  return (
    session.status === "ongoing" &&
    now - new Date(session.startedAt).getTime() > FORGOTTEN_AFTER_MS
  );
}

export function getDurationMinutes(session: Session): number | null {
  if (session.manual || !session.finishedAt) return null;
  const elapsed =
    new Date(session.finishedAt).getTime() - new Date(session.startedAt).getTime();
  if (elapsed < 60_000 || elapsed > FORGOTTEN_AFTER_MS) return null;
  return Math.round(elapsed / 60_000);
}

export function countDoneExercises(session: Session): number {
  return session.exercises.filter((exercise) => exercise.status === "completed").length;
}

/** "90 seg" → 90; "1 min" → 60. Sem número, não há descanso a cronometrar. */
export function parseRestSeconds(rest: string | null | undefined): number {
  const match = rest?.match(/\d+([.,]\d+)?/);
  if (!match) return 0;
  const value = Number(match[0].replace(",", "."));
  const isMinutes = /\d\s*(min|m\b|')/i.test(rest!) && !/seg|s\b/i.test(rest!);
  return Math.min(600, Math.round(isMinutes ? value * 60 : value));
}

export type LoadHistory = {
  name: string;
  /** Do mais antigo para o mais recente; um valor por dia (o maior). */
  points: { date: string; weight: number }[];
};

function normalizeName(name: string): string {
  return name.trim().toLocaleLowerCase("pt-BR");
}

/** Junta as cargas de todos os ciclos pelo nome do exercício, já que os ids mudam. */
export function getLoadHistories(snapshot: AppSnapshot): LoadHistory[] {
  const names = new Map<string, string>();
  const register = (exercises: Exercise[]) => {
    for (const exercise of exercises) names.set(exercise.id, exercise.name);
  };
  for (const template of snapshot.templateLibrary.templates) {
    for (const group of template.groups) register(group.exercises);
  }
  for (const series of snapshot.series) {
    register(series.removedExercises ?? []);
    Object.values(series.exercisesByGroup ?? {}).forEach(register);
  }

  const histories = new Map<string, { name: string; days: Map<string, number> }>();
  for (const series of snapshot.series) {
    for (const [exerciseId, entries] of Object.entries(series.exerciseWeights ?? {})) {
      const name = names.get(exerciseId);
      if (!name) continue;
      const history = histories.get(normalizeName(name)) ?? { name, days: new Map() };
      for (const { date, weight } of entries) {
        if (weight > 0) history.days.set(date, Math.max(weight, history.days.get(date) ?? 0));
      }
      if (history.days.size > 0) histories.set(normalizeName(name), history);
    }
  }

  return [...histories.values()]
    .map(({ name, days }) => ({
      name,
      points: [...days]
        .map(([date, weight]) => ({ date, weight }))
        .sort((a, b) => a.date.localeCompare(b.date)),
    }))
    .sort((a, b) => b.points.at(-1)!.date.localeCompare(a.points.at(-1)!.date) || a.name.localeCompare(b.name));
}

export function findLoadHistory(histories: LoadHistory[], name: string): LoadHistory | null {
  return histories.find((history) => normalizeName(history.name) === normalizeName(name)) ?? null;
}

/** Séries feitas e o peso total levantado (carga × repetições). */
export function getSessionTotals(session: Session): { sets: number; volume: number } {
  let sets = 0;
  let volume = 0;
  for (const { weight, setProgress } of session.exercises) {
    for (const set of setProgress ?? []) {
      if (!set.completed) continue;
      sets++;
      volume += (set.weight ?? weight ?? 0) * set.repetitions;
    }
  }
  return { sets, volume: Math.round(volume) };
}
