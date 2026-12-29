import { useState } from "react";
import { AnimatePresence } from "motion/react";
import { findLoadHistory, getLoadHistories, getSeriesGroups } from "../lib/checkins";
import { getWorkoutMuscles, rankMuscles } from "../lib/muscles";
import { navigate } from "../lib/router";
import { formatKg, plural } from "../lib/utils";
import type { AppSnapshot, Exercise, Series } from "../types/fitness";
import { BodyMap, MuscleIcon } from "../components/BodyMap";
import { ExerciseSheet } from "../components/ExerciseSheet";
import { hasExecution } from "../components/ExecutionSheet";
import { WorkoutPreparation } from "../components/WorkoutPreparation";
import { Block, GroupPicker, Icon, Page, PageHeader } from "../components/ui";

type WorkoutPageProps = {
  snapshot: AppSnapshot;
  series: Series;
  group: string;
  onStart: (seriesId: string, group: string) => void;
  onAddLoad: (seriesId: string, exerciseId: string, weight: number) => void;
  onShowExecution: (exercise: Exercise) => void;
};

export function WorkoutPage({ snapshot, series, group, onStart, onAddLoad, onShowExecution }: WorkoutPageProps) {
  const [selected, setSelected] = useState<Exercise | null>(null);
  const histories = getLoadHistories(snapshot);
  const exercises = series.exercisesByGroup?.[group] ?? [];
  const plan = snapshot.templateLibrary.templates
    .find((template) => template.id === series.templateId)
    ?.groups.find((item) => item.group === group);
  const muscles = getWorkoutMuscles(exercises, plan?.focus);

  return (
    <div>
      <PageHeader eyebrow={series.name} title={`Treino ${group}`} onBack={() => window.history.length > 1 ? window.history.back() : navigate({ page: "plans" })} />
      <Page>
        <GroupPicker
          groups={getSeriesGroups(series)}
          value={group}
          onChange={(next) => navigate({ page: "workout", seriesId: series.id, group: next }, { replace: true })}
        />
        <Block className="workout-hero" label="Músculos do treino">
          <div>
            <h2>{plan?.focus ?? `Treino ${group}`}</h2>
            <ul className="tags">
              {rankMuscles(muscles).slice(0, 5).map(({ muscle }) => <li key={muscle}>{muscle}</li>)}
            </ul>
          </div>
          <BodyMap side="front" load={muscles} />
          <BodyMap side="back" load={muscles} />
        </Block>
        <WorkoutPreparation preparation={plan?.preparation} />
        <p className="muted">{plural(exercises.length, "exercício", "exercícios")}. Toque em um para ver a evolução da carga.</p>
        <ul className="list">
          {exercises.map((exercise) => {
            const last = findLoadHistory(histories, exercise.name)?.points.at(-1);
            return (
              <li key={exercise.id} className="session-row">
                <button type="button" className="session-row__main" onClick={() => setSelected(exercise)}>
                  <MuscleIcon load={getWorkoutMuscles([exercise])} />
                  <span>
                    <strong>{exercise.name}</strong>
                    <span className="muted">{exercise.sets} × {exercise.reps}{exercise.rest && <> · <span className="nowrap">descanso {exercise.rest}</span></>}</span>
                  </span>
                  <span className="session-row__value">{last ? formatKg(last.weight) : "–"}</span>
                </button>
                {hasExecution(exercise) && (
                  <button type="button" className="icon-btn icon-btn--quiet" aria-label={`Ver execução de ${exercise.name}`} onClick={() => onShowExecution(exercise)}>
                    <Icon name="play" size={18} />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        {series.status === "active" && (
          <button type="button" className="btn btn--primary btn--block btn--big" onClick={() => onStart(series.id, group)}><Icon name="play" size={20} /> Começar treino {group}</button>
        )}
      </Page>
      <AnimatePresence>
        {selected && (
          <ExerciseSheet
            key={selected.id}
            name={selected.name}
            history={findLoadHistory(histories, selected.name)}
            onClose={() => setSelected(null)}
            onAddLoad={(weight) => onAddLoad(series.id, selected.id, weight)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
