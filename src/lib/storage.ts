import { defaultTemplateLibrary } from "../data/exercises";
import type {
  AppData,
  AppSnapshot,
  Exercise,
  ExerciseLibrary,
  Metric,
  PlanTemplate,
  ProgressPhoto,
  Series,
  Session,
  SessionExercise,
  SessionSetProgress,
  SessionStatus,
  TemplateLibrary,
} from "../types/fitness";
import { findLoadHistory, getLoadHistories } from "./checkins";
import {
  dateKey,
  generateId,
  getSuggestedRepetitionCount,
  nowIso,
  todayStr,
} from "./utils";

export const DEFAULT_PROFILE_NAME = "Matheus Lenke Coutinho";

export function buildDefaultAppData(): AppData {
  return {
    profile: {
      name: DEFAULT_PROFILE_NAME,
      metrics: [],
      progressPhotos: [],
    },
    series: [],
    sessions: [],
  };
}

export function buildDefaultSnapshot(): AppSnapshot {
  return {
    ...buildDefaultAppData(),
    templateLibrary: defaultTemplateLibrary,
  };
}

/** Conta criada pelo cadastro: começa sem ciclos e sem os planos que vêm no app. */
export function buildNewAccountSnapshot(name: string): AppSnapshot {
  const data = buildDefaultAppData();
  return {
    ...data,
    profile: { ...data.profile, name },
    templateLibrary: { templates: [], bundledPlans: false },
  };
}

export function ensureProfileExtras(data: AppData): AppData {
  const fallback = buildDefaultAppData();
  const profile = data.profile ?? fallback.profile;
  const sessions = Array.isArray(data.sessions) ? data.sessions : [];
  return {
    ...data,
    profile: {
      name: profile.name,
      metrics: Array.isArray(profile.metrics) ? profile.metrics : [],
      progressPhotos: Array.isArray(profile.progressPhotos)
        ? profile.progressPhotos
        : [],
      ...(profile.weeklyGoal != null ? { weeklyGoal: profile.weeklyGoal } : {}),
    },
    sessions,
  };
}

export function ensureAppSnapshot(
  snapshot: Partial<AppSnapshot> | null | undefined,
): AppSnapshot {
  const fallback = buildDefaultSnapshot();
  const data = ensureProfileExtras({
    profile: snapshot?.profile ?? fallback.profile,
    series: Array.isArray(snapshot?.series) ? snapshot.series : fallback.series,
    sessions: Array.isArray(snapshot?.sessions)
      ? snapshot.sessions
      : fallback.sessions,
  });

  return {
    ...data,
    series: normalizeSeriesStatuses(data.series),
    templateLibrary: normalizeTemplateLibrary(snapshot?.templateLibrary),
  };
}

function normalizeTemplateLibrary(
  templateLibrary: TemplateLibrary | null | undefined,
): TemplateLibrary {
  if (
    templateLibrary != null &&
    Array.isArray(templateLibrary.templates)
  ) {
    if (templateLibrary.bundledPlans === false) return templateLibrary;
    const builtInTemplatesById = new Map(
      defaultTemplateLibrary.templates.map((template) => [template.id, template]),
    );
    const templatesWithBuiltInCreationDates = templateLibrary.templates.map(
      (template) => {
        const builtInTemplate = builtInTemplatesById.get(template.id);
        if (template.createdAt || !builtInTemplate?.createdAt) return template;

        return { ...template, createdAt: builtInTemplate.createdAt };
      },
    );
    const existingTemplateIds = new Set(
      templatesWithBuiltInCreationDates.map((template) => template.id),
    );
    const missingBuiltInTemplates = defaultTemplateLibrary.templates.filter(
      (template) => !existingTemplateIds.has(template.id),
    );

    return {
      templates: [
        ...templatesWithBuiltInCreationDates,
        ...missingBuiltInTemplates,
      ],
    };
  }
  return defaultTemplateLibrary;
}

export function getSeriesById(data: AppData, id: string): Series | null {
  return data.series.find((series) => series.id === id) ?? null;
}

function getPreferredActiveSeriesId(series: Series[]): string | null {
  let preferredSeries: Series | null = null;

  for (const candidateSeries of series) {
    if (candidateSeries.status !== "active") {
      continue;
    }

    if (
      preferredSeries == null ||
      candidateSeries.startDate > preferredSeries.startDate ||
      (candidateSeries.startDate === preferredSeries.startDate &&
        candidateSeries.endDate >= preferredSeries.endDate)
    ) {
      preferredSeries = candidateSeries;
    }
  }

  return preferredSeries?.id ?? null;
}

function normalizeSeriesStatuses(series: Series[]): Series[] {
  const preferredActiveSeriesId = getPreferredActiveSeriesId(series);

  if (preferredActiveSeriesId == null) {
    return series;
  }

  let activeSeriesCount = 0;
  for (const currentSeries of series) {
    if (currentSeries.status === "active") {
      activeSeriesCount++;
    }
  }

  if (activeSeriesCount <= 1) {
    return series;
  }

  return series.map((currentSeries) => {
    if (
      currentSeries.status !== "active" ||
      currentSeries.id === preferredActiveSeriesId
    ) {
      return currentSeries;
    }

    return {
      ...currentSeries,
      status: "completed",
    };
  });
}

function resolveCompletionEndDate(
  currentEndDate: string,
  completedOn: string,
): string {
  return currentEndDate < completedOn ? currentEndDate : completedOn;
}

function completeOtherActiveSeries(
  series: Series[],
  nextActiveSeriesId: string,
  completedOn: string = todayStr(),
): Series[] {
  return series.map((currentSeries) => {
    if (
      currentSeries.id === nextActiveSeriesId ||
      currentSeries.status !== "active"
    ) {
      return currentSeries;
    }

    return {
      ...currentSeries,
      status: "completed",
      endDate: resolveCompletionEndDate(currentSeries.endDate, completedOn),
    };
  });
}

export function createSeries(
  snapshot: AppSnapshot,
  payload: {
    name?: string;
    startDate?: string;
    endDate?: string;
    status?: Series["status"];
    templateId?: string;
  },
): AppSnapshot {
  let exercisesByGroup: Record<string, Exercise[]> | undefined;
  let templateId: string | undefined;

  if (payload.templateId) {
    const template = getTemplateById(snapshot.templateLibrary, payload.templateId);
    if (template) {
      templateId = template.id;
      exercisesByGroup = instantiateExercisesFromTemplate(template);
    }
  }

  const series: Series = {
    id: generateId(),
    name: payload.name ?? "Nova série",
    startDate: payload.startDate ?? todayStr(),
    endDate: payload.endDate ?? todayStr(),
    status: payload.status ?? "active",
    exerciseWeights: {},
    metrics: [],
    templateId,
    exercisesByGroup,
  };

  const nextSeries = [...snapshot.series, series];

  return {
    ...snapshot,
    series:
      series.status === "active"
        ? completeOtherActiveSeries(nextSeries, series.id)
        : normalizeSeriesStatuses(nextSeries),
  };
}

export function updateSeries(
  snapshot: AppSnapshot,
  id: string,
  payload: Partial<Series>,
): AppSnapshot {
  const nextSeries = snapshot.series.map((series) =>
    series.id === id ? { ...series, ...payload } : series,
  );

  return {
    ...snapshot,
    series:
      payload.status === "active"
        ? completeOtherActiveSeries(nextSeries, id)
        : normalizeSeriesStatuses(nextSeries),
  };
}

export function applyTemplateToSeries(
  snapshot: AppSnapshot,
  seriesId: string,
  templateId: string,
): AppSnapshot {
  const template = getTemplateById(snapshot.templateLibrary, templateId);
  if (!template) return snapshot;
  const exercisesByGroup = instantiateExercisesFromTemplate(template);
  return updateSeries(snapshot, seriesId, {
    templateId,
    exercisesByGroup,
  });
}

export function deleteSeries(snapshot: AppSnapshot, id: string): AppSnapshot {
  return {
    ...snapshot,
    series: normalizeSeriesStatuses(
      snapshot.series.filter((series) => series.id !== id),
    ),
  };
}

export function addProfileMetric(
  snapshot: AppSnapshot,
  bodyWeight: number,
  bodyFatPercent: number | null,
): AppSnapshot {
  const metric: Metric = {
    date: todayStr(),
    bodyWeight,
    bodyFatPercent,
  };

  return {
    ...snapshot,
    profile: {
      ...snapshot.profile,
      metrics: [metric, ...(snapshot.profile.metrics ?? [])],
    },
  };
}

export function addProgressPhoto(
  snapshot: AppSnapshot,
  photo: Omit<ProgressPhoto, "id">,
): AppSnapshot {
  return {
    ...snapshot,
    profile: {
      ...snapshot.profile,
      progressPhotos: [
        ...(snapshot.profile.progressPhotos ?? []),
        { ...photo, id: generateId() },
      ],
    },
  };
}

export function addExerciseWeightEntry(
  snapshot: AppSnapshot,
  seriesId: string,
  exerciseId: string,
  weight: number,
  date: string = todayStr(),
): AppSnapshot {
  const series = getSeriesById(snapshot, seriesId);
  if (!series) return snapshot;

  const exerciseWeights = { ...(series.exerciseWeights ?? {}) };
  const list = [...(exerciseWeights[exerciseId] ?? [])];
  list.unshift({ date, weight });
  // Um treino finalizado com atraso entra na data em que aconteceu.
  list.sort((a, b) => b.date.localeCompare(a.date));
  exerciseWeights[exerciseId] = list.slice(0, 50);

  return updateSeries(snapshot, seriesId, { exerciseWeights });
}

export function exerciseLibraryToTemplateLibrary(
  library: ExerciseLibrary,
): TemplateLibrary {
  const groups = Array.isArray(library.groups) ? library.groups : [];
  return {
    templates: [
      {
        id: "default",
        name: "Default",
        createdAt: todayStr(),
        groups,
      },
    ],
  };
}

export function replaceAppData(
  snapshot: AppSnapshot,
  data: AppData,
): AppSnapshot {
  const nextData = ensureProfileExtras(data);
  return {
    ...snapshot,
    ...nextData,
    series: normalizeSeriesStatuses(nextData.series),
  };
}

export function replaceTemplateLibrary(
  snapshot: AppSnapshot,
  templateLibrary: TemplateLibrary,
): AppSnapshot {
  const importedAt = todayStr();
  const templateLibraryWithCreationDates: TemplateLibrary = {
    // Vale a escolha da conta, não a do arquivo importado.
    ...(snapshot.templateLibrary.bundledPlans === false ? { bundledPlans: false } : {}),
    templates: templateLibrary.templates.map((template) =>
      template.createdAt ? template : { ...template, createdAt: importedAt },
    ),
  };

  return {
    ...snapshot,
    templateLibrary: normalizeTemplateLibrary(templateLibraryWithCreationDates),
  };
}

export function updatePlanTemplate(
  snapshot: AppSnapshot,
  updatedTemplate: PlanTemplate,
): AppSnapshot {
  const existingTemplate = getTemplateById(
    snapshot.templateLibrary,
    updatedTemplate.id,
  );
  if (existingTemplate == null) return snapshot;

  const videoUrls = new Map(
    updatedTemplate.groups.flatMap((group) =>
      group.exercises.map((exercise) => [exercise.id, exercise.videoUrl]),
    ),
  );

  const series = snapshot.series.map((currentSeries) => {
    if (currentSeries.templateId !== updatedTemplate.id) return currentSeries;

    if (currentSeries.exercisesByGroup == null) {
      return {
        ...currentSeries,
        exercisesByGroup: instantiateExercisesFromTemplate(updatedTemplate),
      };
    }

    const exercisesByGroup = Object.fromEntries(
      Object.entries(currentSeries.exercisesByGroup).map(
        ([group, exercises]) => [
          group,
          exercises.map((exercise) => {
            const videoUrl = videoUrls.get(exercise.id);
            return videoUrl == null ? exercise : { ...exercise, videoUrl };
          }),
        ],
      ),
    );

    return { ...currentSeries, exercisesByGroup };
  });

  return {
    ...snapshot,
    series,
    templateLibrary: {
      ...snapshot.templateLibrary,
      templates: snapshot.templateLibrary.templates.map((template) =>
        template.id === updatedTemplate.id ? updatedTemplate : template,
      ),
    },
  };
}

/** Cria o plano ou troca o de mesmo id. Os ciclos são cópias e não mudam. */
export function savePlanTemplate(snapshot: AppSnapshot, template: PlanTemplate): AppSnapshot {
  const { templates } = snapshot.templateLibrary;
  const exists = templates.some(({ id }) => id === template.id);
  return {
    ...snapshot,
    templateLibrary: {
      ...snapshot.templateLibrary,
      templates: exists
        ? templates.map((current) => (current.id === template.id ? template : current))
        : [...templates, template],
    },
  };
}

export function deletePlanTemplate(snapshot: AppSnapshot, id: string): AppSnapshot {
  return {
    ...snapshot,
    templateLibrary: {
      ...snapshot.templateLibrary,
      templates: snapshot.templateLibrary.templates.filter((template) => template.id !== id),
    },
  };
}

/** Os planos que vêm no app voltariam sozinhos depois de excluídos. */
export function isBundledPlan(snapshot: AppSnapshot, id: string): boolean {
  return (
    snapshot.templateLibrary.bundledPlans !== false &&
    defaultTemplateLibrary.templates.some((template) => template.id === id)
  );
}

/** Troca os exercícios do ciclo sem perder o nome dos que saem e têm histórico. */
export function replaceSeriesExercises(
  snapshot: AppSnapshot,
  seriesId: string,
  exercisesByGroup: Record<string, Exercise[]>,
): AppSnapshot {
  const series = getSeriesById(snapshot, seriesId);
  if (!series) return snapshot;
  const kept = new Set(Object.values(exercisesByGroup).flat().map(({ id }) => id));
  const used = new Set(Object.keys(series.exerciseWeights ?? {}));
  for (const session of snapshot.sessions) {
    if (session.seriesId !== seriesId) continue;
    for (const { exerciseId } of session.exercises) used.add(exerciseId);
  }
  const removedExercises = [
    ...(series.removedExercises ?? []),
    ...Object.values(series.exercisesByGroup ?? {}).flat(),
  ].filter(({ id }) => !kept.has(id) && used.has(id));
  return updateSeries(snapshot, seriesId, { exercisesByGroup, removedExercises });
}

export function getTemplateById(
  templateLibrary: TemplateLibrary,
  id: string,
): PlanTemplate | null {
  return templateLibrary.templates.find((template) => template.id === id) ?? null;
}

function deepCloneExercises(exercises: Exercise[]): Exercise[] {
  return exercises.map((exercise) => ({ ...exercise }));
}

export function instantiateExercisesFromTemplate(
  template: PlanTemplate,
): Record<string, Exercise[]> {
  const exercisesByGroup: Record<string, Exercise[]> = {};
  for (const group of template.groups) {
    exercisesByGroup[group.group] = deepCloneExercises(group.exercises ?? []);
  }
  return exercisesByGroup;
}

export function getSessionById(data: AppData, id: string): Session | null {
  return data.sessions.find((session) => session.id === id) ?? null;
}

function updateSessionInSnapshot(
  snapshot: AppSnapshot,
  sessionId: string,
  patch: Partial<Session>,
): AppSnapshot {
  return {
    ...snapshot,
    sessions: snapshot.sessions.map((session) =>
      session.id === sessionId ? { ...session, ...patch } : session,
    ),
  };
}

function createSessionSetProgress(
  exercise: Exercise,
  previousSets: SessionSetProgress[] | undefined,
  lastWeight: number | null,
): SessionSetProgress[] {
  const setCountMatch = exercise.sets.match(/\d+/);
  const parsedSetCount = setCountMatch ? Number(setCountMatch[0]) : 1;
  const setCount = Math.min(20, Math.max(1, parsedSetCount));
  return Array.from({ length: setCount }, (_, index) => ({
    repetitions: getSuggestedRepetitionCount(exercise.reps, index),
    completed: false,
    weight: previousSets?.[index]?.weight ?? lastWeight,
  }));
}

/** Última vez que o exercício foi feito em uma sessão finalizada do ciclo. */
export function getPreviousSessionExercise(
  data: AppData,
  seriesId: string,
  exerciseId: string,
  before: string,
): { session: Session; exercise: SessionExercise } | null {
  let previous: { session: Session; exercise: SessionExercise } | null = null;
  for (const session of data.sessions) {
    if (session.status !== "finished" || session.seriesId !== seriesId) continue;
    if (session.startedAt >= before) continue;
    if (previous && session.startedAt <= previous.session.startedAt) continue;
    const exercise = session.exercises.find(
      (candidate) =>
        candidate.exerciseId === exerciseId && candidate.status === "completed",
    );
    if (exercise) previous = { session, exercise };
  }
  return previous;
}

export function createSession(
  snapshot: AppSnapshot,
  seriesId: string,
  group: string,
): AppSnapshot {
  const series = getSeriesById(snapshot, seriesId);
  if (!series) return snapshot;

  const exercisesInGroup = series.exercisesByGroup?.[group] ?? [];
  const startedAt = nowIso();
  const loadHistories = getLoadHistories(snapshot);
  const exercises: SessionExercise[] = exercisesInGroup.map((exercise) => {
    const weight =
      series.exerciseWeights?.[exercise.id]?.[0]?.weight ??
      findLoadHistory(loadHistories, exercise.name)?.points.at(-1)?.weight ??
      null;
    const previous = getPreviousSessionExercise(
      snapshot,
      seriesId,
      exercise.id,
      startedAt,
    );
    return {
      exerciseId: exercise.id,
      weight,
      status: "pending",
      setProgress: createSessionSetProgress(
        exercise,
        previous?.exercise.setProgress,
        weight,
      ),
    };
  });

  const session: Session = {
    id: generateId(),
    seriesId,
    group,
    status: "ongoing",
    startedAt,
    finishedAt: null,
    exercises,
  };

  return {
    ...snapshot,
    sessions: [session, ...snapshot.sessions],
  };
}

export function updateSessionStatus(
  snapshot: AppSnapshot,
  sessionId: string,
  status: SessionStatus,
): AppSnapshot {
  const session = getSessionById(snapshot, sessionId);
  if (!session) return snapshot;
  if (session.status === status) return snapshot;

  const finishedAt = status === "ongoing" ? null : nowIso();
  let nextSnapshot = updateSessionInSnapshot(snapshot, sessionId, {
    status,
    finishedAt,
  });

  if (status !== "finished") {
    return nextSnapshot;
  }

  for (const exercise of session.exercises) {
    if (exercise.status === "completed" && exercise.weight != null && exercise.weight > 0) {
      nextSnapshot = addExerciseWeightEntry(
        nextSnapshot,
        session.seriesId,
        exercise.exerciseId,
        exercise.weight,
        dateKey(new Date(session.startedAt)),
      );
    }
  }

  return nextSnapshot;
}

export function updateSessionExercise(
  snapshot: AppSnapshot,
  sessionId: string,
  exerciseId: string,
  payload: {
    weight?: number | null;
    status?: SessionExercise["status"];
    setProgress?: SessionSetProgress[];
  },
): AppSnapshot {
  const session = getSessionById(snapshot, sessionId);
  if (!session) return snapshot;

  const exercises = session.exercises.map((exercise) => {
    if (exercise.exerciseId !== exerciseId) return exercise;
    return {
      ...exercise,
      ...(payload.weight !== undefined ? { weight: payload.weight } : {}),
      ...(payload.status !== undefined ? { status: payload.status } : {}),
      ...(payload.setProgress !== undefined
        ? { setProgress: payload.setProgress }
        : {}),
    };
  });

  return updateSessionInSnapshot(snapshot, sessionId, { exercises });
}

/** Grava as séries e deriva delas a carga e o status do exercício. */
export function updateSessionSets(
  snapshot: AppSnapshot,
  sessionId: string,
  exerciseId: string,
  sets: SessionSetProgress[],
): AppSnapshot {
  const doneSets = sets.filter((set) => set.completed);
  const weights = (doneSets.length > 0 ? doneSets : sets)
    .map((set) => set.weight)
    .filter((weight): weight is number => weight != null);

  return updateSessionExercise(snapshot, sessionId, exerciseId, {
    setProgress: sets,
    weight: weights.length > 0 ? Math.max(...weights) : null,
    status: doneSets.length === sets.length ? "completed" : "pending",
  });
}

/** Horário fixo no meio do dia: o que importa em um check-in manual é a data. */
function dateToIso(date: string): string {
  return date === todayStr() ? nowIso() : new Date(`${date}T12:00:00`).toISOString();
}

export function addManualCheckin(
  snapshot: AppSnapshot,
  payload: { date: string; seriesId: string; group: string },
): AppSnapshot {
  const startedAt = dateToIso(payload.date);
  const session: Session = {
    id: generateId(),
    seriesId: payload.seriesId,
    group: payload.group,
    status: "finished",
    startedAt,
    finishedAt: startedAt,
    exercises: [],
    manual: true,
  };
  return { ...snapshot, sessions: [session, ...snapshot.sessions] };
}

/** Treino já feito, com as cargas de cada série. Os exercícios sem séries ficam como pulados. */
export function addFinishedSession(
  snapshot: AppSnapshot,
  payload: {
    date: string;
    seriesId: string;
    group: string;
    sets: Record<string, { repetitions: number; weight: number | null }[]>;
  },
): AppSnapshot {
  const series = getSeriesById(snapshot, payload.seriesId);
  if (!series) return snapshot;
  const startedAt = dateToIso(payload.date);
  const exercises = (series.exercisesByGroup?.[payload.group] ?? []).map(
    ({ id }): SessionExercise => {
      const sets = payload.sets[id] ?? [];
      const weights = sets.flatMap(({ weight }) => (weight == null ? [] : [weight]));
      return {
        exerciseId: id,
        weight: weights.length > 0 ? Math.max(...weights) : null,
        status: sets.length > 0 ? "completed" : "skipped",
        setProgress: sets.map((set) => ({ ...set, completed: true })),
      };
    },
  );
  const session: Session = {
    id: generateId(),
    seriesId: payload.seriesId,
    group: payload.group,
    status: "finished",
    startedAt,
    finishedAt: startedAt,
    exercises,
  };
  let next: AppSnapshot = { ...snapshot, sessions: [session, ...snapshot.sessions] };
  for (const { exerciseId, weight } of exercises) {
    if (weight != null && weight > 0) {
      next = addExerciseWeightEntry(next, payload.seriesId, exerciseId, weight, payload.date);
    }
  }
  return next;
}

/** Muda o dia do treino mantendo o horário e a duração. */
export function moveSession(
  snapshot: AppSnapshot,
  sessionId: string,
  date: string,
): AppSnapshot {
  const session = getSessionById(snapshot, sessionId);
  if (!session) return snapshot;
  const previousStart = new Date(session.startedAt);
  const [year = 1970, month = 1, day = 1] = date.split("-").map(Number);
  const nextStart = new Date(previousStart);
  nextStart.setFullYear(year, month - 1, day);
  const shift = nextStart.getTime() - previousStart.getTime();

  return updateSessionInSnapshot(snapshot, sessionId, {
    startedAt: nextStart.toISOString(),
    finishedAt: session.finishedAt
      ? new Date(new Date(session.finishedAt).getTime() + shift).toISOString()
      : null,
  });
}

/** Devolve a sessão a um estado anterior (desfazer). */
export function restoreSession(snapshot: AppSnapshot, session: Session): AppSnapshot {
  return updateSessionInSnapshot(snapshot, session.id, session);
}

export function setWeeklyGoal(snapshot: AppSnapshot, weeklyGoal: number): AppSnapshot {
  return { ...snapshot, profile: { ...snapshot.profile, weeklyGoal } };
}
