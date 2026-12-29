import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { getSessionDay, isForgotten, parseRestSeconds, countDoneExercises, getDurationMinutes } from "../lib/checkins";
import { getWorkoutMuscles } from "../lib/muscles";
import { getPreviousSessionExercise, getSeriesById } from "../lib/storage";
import { navigate } from "../lib/router";
import {
  formatKg, formatLongDate, formatShortDate, getSuggestedRepetitionCount,
  MAX_REPETITION_COUNT, parseDecimal, plural, todayStr,
} from "../lib/utils";
import type { AppSnapshot, Exercise, Session, SessionExercise, SessionSetProgress } from "../types/fitness";
import { MuscleIcon } from "../components/BodyMap";
import { RestBar, unlockSound } from "../components/RestBar";
import type { Rest } from "../components/RestBar";
import { hasExecution } from "../components/ExecutionSheet";
import { InlineModel3D } from "../components/Model3D";
import { WorkoutPreparation } from "../components/WorkoutPreparation";
import { CheckButton, Icon, Page, PageHeader, Sheet } from "../components/ui";

type SessionPageProps = {
  snapshot: AppSnapshot;
  session: Session;
  onChangeSets: (exerciseId: string, sets: SessionSetProgress[]) => void;
  onToggleSkip: (exerciseId: string, skipped: boolean) => void;
  onFinish: (session: Session) => void;
  onDiscard: (session: Session) => void;
  onMove: (session: Session, date: string) => void;
  onShowExecution: (exercise: Exercise) => void;
  /** A execução em tela cheia está aberta por cima do treino. */
  executionOpen: boolean;
  /** Fica fora da tela para o descanso continuar enquanto outra é aberta. */
  rest: Rest | null;
  onChangeRest: (rest: Rest | null) => void;
};

const SEQUENCE_LABEL = { "bi-set": "Bi-set", "tri-set": "Tri-set", circuit: "Circuito" } as const;

function getSets(exercise: Exercise, item: SessionExercise): SessionSetProgress[] {
  const planned = Math.min(20, Math.max(1, Number(exercise.sets.match(/\d+/)?.[0] ?? 1)));
  const saved = item.setProgress ?? [];
  return Array.from({ length: Math.max(planned, saved.length) }, (_, index) => {
    const set = saved[index];
    return {
      repetitions: set?.repetitions ?? getSuggestedRepetitionCount(exercise.reps, index),
      completed: set?.completed ?? false,
      weight: set?.weight ?? (set && "weight" in set ? null : item.weight),
    };
  });
}

function describeSets(item: SessionExercise): string {
  const sets = (item.setProgress ?? []).filter((set) => set.completed);
  if (sets.length === 0) return item.weight ? formatKg(item.weight) : "sem carga anotada";
  const weights = sets.map((set) => set.weight ?? item.weight);
  const reps = sets.map((set) => set.repetitions).join(", ");
  if (weights.every((weight) => weight == null)) return `${reps} reps`;
  if (new Set(weights).size === 1) return `${formatKg(weights[0]!)} × ${reps}`;
  return sets.map((set, index) => `${String(weights[index] ?? "–").replace(".", ",")}×${set.repetitions}`).join(", ");
}

/** Impede a tela de apagar entre uma série e outra. */
function useWakeLock(enabled: boolean) {
  useEffect(() => {
    if (!enabled || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let active = true;
    const request = () => {
      if (document.visibilityState !== "visible") return;
      navigator.wakeLock
        .request("screen")
        .then((sentinel) => {
          if (active) lock = sentinel;
          else void sentinel.release();
        })
        .catch(() => undefined);
    };
    request();
    document.addEventListener("visibilitychange", request);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", request);
      void lock?.release();
    };
  }, [enabled]);
}

function SetRow({
  index, set, readOnly, onChange, onToggle,
}: {
  index: number;
  set: SessionSetProgress;
  readOnly: boolean;
  onChange: (patch: Partial<SessionSetProgress>) => void;
  onToggle: () => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? (set.weight != null ? String(set.weight).replace(".", ",") : "");
  const invalid = draft != null && parseDecimal(draft) === undefined;
  const number = index + 1;

  return (
    <li className={`set ${set.completed ? "is-done" : ""}`}>
      <span className="set__number" aria-hidden>{number}</span>
      <label className="set__weight">
        <input
          inputMode="decimal"
          placeholder="–"
          aria-label={`Carga da série ${number}, em kg`}
          aria-invalid={invalid}
          value={shown}
          readOnly={readOnly}
          onFocus={(event) => event.target.select()}
          onChange={(event) => {
            setDraft(event.target.value);
            const weight = parseDecimal(event.target.value);
            if (weight !== undefined) onChange({ weight });
          }}
          onBlur={() => setDraft(null)}
        />
        <span aria-hidden>kg</span>
      </label>
      <div className="set__reps">
        <button type="button" disabled={readOnly || set.repetitions === 0} aria-label={`Menos uma repetição na série ${number}`} onClick={() => onChange({ repetitions: set.repetitions - 1 })}>−</button>
        <span><strong>{set.repetitions}</strong> reps</span>
        <button type="button" disabled={readOnly || set.repetitions >= MAX_REPETITION_COUNT} aria-label={`Mais uma repetição na série ${number}`} onClick={() => onChange({ repetitions: set.repetitions + 1 })}>+</button>
      </div>
      <CheckButton pressed={set.completed} disabled={readOnly} label={`Série ${number} feita`} onClick={onToggle} />
    </li>
  );
}

export function SessionPage({
  snapshot, session, onChangeSets, onToggleSkip, onFinish, onDiscard, onMove, onShowExecution, executionOpen, rest, onChangeRest,
}: SessionPageProps) {
  const series = getSeriesById(snapshot, session.seriesId);
  const byId = new Map(
    [...(series?.removedExercises ?? []), ...(series?.exercisesByGroup?.[session.group] ?? [])].map((exercise) => [exercise.id, exercise]),
  );
  const items = session.exercises.flatMap((item) => {
    const exercise = byId.get(item.exerciseId);
    return exercise ? [{ exercise, item, sets: getSets(exercise, item) }] : [];
  });
  const readOnly = session.status !== "ongoing";
  const forgotten = isForgotten(session);
  const day = getSessionDay(session);
  const [openId, setOpenId] = useState<string | null>(
    () => (readOnly ? null : (items.find(({ item }) => item.status === "pending")?.exercise.id ?? null)),
  );
  const [confirming, setConfirming] = useState(false);
  useWakeLock(!readOnly);

  const doneCount = countDoneExercises(session);
  const pending = items.filter(({ item }) => item.status === "pending");
  const duration = getDurationMinutes(session);
  const preparation = snapshot.templateLibrary.templates
    .find((template) => template.id === series?.templateId)
    ?.groups.find((group) => group.group === session.group)?.preparation;

  /** Próximo exercício em aberto depois do atual, dando a volta na lista. */
  const openNext = (exerciseId: string) => {
    const index = items.findIndex(({ exercise }) => exercise.id === exerciseId);
    const next = [...items.slice(index + 1), ...items.slice(0, index)].find(({ item }) => item.status === "pending");
    setOpenId(next?.exercise.id ?? null);
    if (next) {
      window.setTimeout(() => {
        const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        document.getElementById(`exercise-${next.exercise.id}`)?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
      }, 60);
    }
  };

  const startRest = (index: number) => {
    const current = items[index]!.exercise;
    const following = items[index + 1]?.exercise;
    // Em bi-set o descanso vem só depois do último exercício do bloco.
    if (current.sequenceId && current.sequenceId === following?.sequenceId) return;
    const seconds = parseRestSeconds(current.rest);
    if (seconds > 0) onChangeRest({ endsAt: Date.now() + seconds * 1000, total: seconds });
  };

  const toggleSet = (itemIndex: number, setIndex: number) => {
    const { exercise, sets } = items[itemIndex]!;
    const next = sets.map((set, index) => (index === setIndex ? { ...set, completed: !set.completed } : set));
    onChangeSets(exercise.id, next);
    if (!next[setIndex]!.completed) return;
    unlockSound();
    startRest(itemIndex);
    if (next.every((set) => set.completed)) openNext(exercise.id);
  };

  const changeSet = (itemIndex: number, setIndex: number, patch: Partial<SessionSetProgress>) => {
    const { exercise, sets } = items[itemIndex]!;
    const previousWeight = sets[setIndex]!.weight;
    onChangeSets(
      exercise.id,
      sets.map((set, index) => {
        if (index === setIndex) return { ...set, ...patch };
        // A carga vale para as próximas séries até você mudar uma delas.
        const follows = "weight" in patch && index > setIndex && !set.completed && set.weight === previousWeight;
        return follows ? { ...set, weight: patch.weight } : set;
      }),
    );
  };

  const toggleExercise = (itemIndex: number) => {
    const { exercise, item, sets } = items[itemIndex]!;
    const completed = item.status !== "completed";
    onChangeSets(exercise.id, sets.map((set) => ({ ...set, completed })));
    if (completed) openNext(exercise.id);
    else setOpenId(exercise.id);
  };

  return (
    <div className="session">
      <PageHeader
        eyebrow={readOnly || forgotten ? formatLongDate(day) : (series?.name ?? "Treino")}
        title={`Treino ${session.group}`}
        onBack={() => navigate(readOnly ? { page: "calendar", day } : { page: "today" })}
        action={<button type="button" className="icon-btn" aria-label="Buscar exercícios" onClick={() => navigate({ page: "exercises" })}><Icon name="search" /></button>}
      />
      <Page>
        {readOnly ? (
          <p className="muted">
            {doneCount} de {plural(items.length, "exercício feito", "exercícios feitos")}
            {duration ? ` em ${duration} min` : ""}
          </p>
        ) : (
          <WorkoutPreparation preparation={preparation} />
        )}
        {items.length === 0 && (
          <p className="muted">Os exercícios deste treino não existem mais no ciclo. O check-in continua valendo.</p>
        )}

        <ol className="exercises">
          {items.map(({ exercise, item, sets }, itemIndex) => {
            const isOpen = openId === exercise.id;
            const doneSets = sets.filter((set) => set.completed).length;
            const previous = getPreviousSessionExercise(snapshot, session.seriesId, exercise.id, session.startedAt);
            const joined = exercise.sequenceId != null && exercise.sequenceId === items[itemIndex + 1]?.exercise.sequenceId;
            const details = [
              exercise.rpe && `RPE ${exercise.rpe}`,
              exercise.cadence && `cadência ${exercise.cadence}`,
              exercise.rest && `descanso ${exercise.rest}`,
              exercise.load && `carga ${exercise.load.toLocaleLowerCase("pt-BR")}`,
            ].filter(Boolean).join(" · ");
            return (
              <li key={exercise.id} id={`exercise-${exercise.id}`} className={`exercise is-${item.status} ${isOpen ? "is-open" : ""} ${joined ? "is-joined" : ""}`}>
                <div className="exercise__head">
                  <button type="button" className="exercise__toggle" aria-expanded={isOpen} onClick={() => setOpenId(isOpen ? null : exercise.id)}>
                    <MuscleIcon load={getWorkoutMuscles([exercise])} />
                    <span>
                      <span className="exercise__name">{exercise.name}</span>
                      <span className="muted">
                        {exercise.sequenceType ? `${SEQUENCE_LABEL[exercise.sequenceType]} · ` : ""}
                        {item.status === "skipped"
                          ? "Pulado"
                          : item.status === "completed" || readOnly
                            ? item.status === "completed" ? describeSets(item) : "Não feito"
                            : doneSets > 0 ? `${doneSets} de ${sets.length} séries` : `${exercise.sets} × ${exercise.reps}`}
                      </span>
                    </span>
                  </button>
                  <CheckButton round pressed={item.status === "completed"} disabled={readOnly} label={`${exercise.name} feito`} onClick={() => toggleExercise(itemIndex)} />
                </div>
                {isOpen && (
                  <motion.div className="exercise__body" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}>
                    {!readOnly && <InlineModel3D name={exercise.name} paused={executionOpen} />}
                    {details && <p className="muted">{details}</p>}
                    <p className="exercise__last">
                      Última vez: <strong>{previous ? `${describeSets(previous.exercise)} (${formatShortDate(getSessionDay(previous.session))})` : "sem registro neste ciclo"}</strong>
                    </p>
                    <ol className="sets">
                      {sets.map((set, setIndex) => (
                        <SetRow
                          key={setIndex}
                          index={setIndex}
                          set={set}
                          readOnly={readOnly}
                          onChange={(patch) => changeSet(itemIndex, setIndex, patch)}
                          onToggle={() => toggleSet(itemIndex, setIndex)}
                        />
                      ))}
                    </ol>
                    <div className="btn-row">
                      {hasExecution(exercise) && (
                        <button type="button" className="btn btn--quiet" onClick={() => onShowExecution(exercise)}><Icon name="play" size={18} /> Ver execução</button>
                      )}
                      {!readOnly && (
                        <button
                          type="button"
                          className="btn btn--quiet"
                          onClick={() => {
                            const skip = item.status !== "skipped";
                            onToggleSkip(exercise.id, skip);
                            if (skip) openNext(exercise.id);
                          }}
                        >
                          <Icon name="skip" size={18} /> {item.status === "skipped" ? "Voltar a fazer" : "Pular exercício"}
                        </button>
                      )}
                    </div>
                  </motion.div>
                )}
              </li>
            );
          })}
        </ol>

        <div className="session__manage">
          <label className="field">
            <span>Data do treino</span>
            <input
              type="date"
              value={day}
              max={todayStr()}
              onChange={(event) => {
                if (event.target.value && event.target.value <= todayStr()) onMove(session, event.target.value);
              }}
            />
          </label>
          <button type="button" className="btn btn--danger" onClick={() => onDiscard(session)}>
            <Icon name="trash" size={18} />
            {readOnly ? "Remover do calendário" : "Descartar treino"}
          </button>
        </div>
      </Page>

      {!readOnly && (
        <footer className="session__bar">
          <AnimatePresence>
            {rest && (
              <motion.div key="rest" className="rest-wrap" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }}>
                <RestBar rest={rest} onChange={onChangeRest} />
              </motion.div>
            )}
          </AnimatePresence>
          <div className="session__finish">
            <div>
              <strong>{doneCount} de {plural(items.length, "exercício", "exercícios")}</strong>
              <span className="meter" aria-hidden><span style={{ transform: `scaleX(${items.length ? doneCount / items.length : 0})` }} /></span>
            </div>
            <button
              type="button"
              className={`btn ${pending.length === 0 ? "btn--primary" : "btn--secondary"}`}
              onClick={() => (pending.length > 0 ? setConfirming(true) : onFinish(session))}
            >
              Finalizar treino
            </button>
          </div>
        </footer>
      )}

      <AnimatePresence>
        {confirming && <Sheet key="confirm" onClose={() => setConfirming(false)} title="Finalizar assim mesmo?">
          <p>
            {pending.length === 1 ? "Falta 1 exercício" : `Faltam ${pending.length} exercícios`}: {pending.slice(0, 3).map(({ exercise }) => exercise.name).join(", ")}
            {pending.length > 3 && ` e mais ${pending.length - 3}`}.
          </p>
          <p className="muted">O dia conta como treinado do mesmo jeito.</p>
          <button type="button" className="btn btn--primary btn--block" onClick={() => onFinish(session)}>Finalizar treino</button>
          <button type="button" className="btn btn--quiet btn--block" onClick={() => setConfirming(false)}>Continuar treinando</button>
        </Sheet>}
      </AnimatePresence>
    </div>
  );
}
