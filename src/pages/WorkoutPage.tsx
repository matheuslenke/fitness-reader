import { useState } from "react";
import { findLoadHistory, getLoadHistories, getSeriesGroups } from "../lib/checkins";
import { navigate } from "../lib/router";
import { formatKg, plural } from "../lib/utils";
import type { AppSnapshot, Exercise, Series } from "../types/fitness";
import { ExerciseSheet } from "../components/ExerciseSheet";
import { hasExecution } from "../components/ExecutionSheet";
import { WorkoutPreparation } from "../components/WorkoutPreparation";
import { GroupPicker, Icon, PageHeader } from "../components/ui";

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
  const preparation = snapshot.templateLibrary.templates
    .find((template) => template.id === series.templateId)
    ?.groups.find((item) => item.group === group)?.preparation;

  return (
    <div>
      <PageHeader eyebrow={series.name} title={`Treino ${group}`} onBack={() => window.history.length > 1 ? window.history.back() : navigate({ page: "plans" })} />
      <main className="page">
        <GroupPicker
          groups={getSeriesGroups(series)}
          value={group}
          onChange={(next) => navigate({ page: "workout", seriesId: series.id, group: next }, { replace: true })}
        />
        <WorkoutPreparation preparation={preparation} />
        <p className="muted">{plural(exercises.length, "exercício", "exercícios")}. Toque em um para ver a evolução da carga.</p>
        <ul className="list">
          {exercises.map((exercise) => {
            const last = findLoadHistory(histories, exercise.name)?.points.at(-1);
            return (
              <li key={exercise.id} className="session-row">
                <button type="button" className="session-row__main" onClick={() => setSelected(exercise)}>
                  <span>
                    <strong>{exercise.name}</strong>
                    <span className="muted">{exercise.sets} × {exercise.reps}{exercise.rest ? ` · descanso ${exercise.rest}` : ""}</span>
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
          <button type="button" className="btn btn--primary btn--block btn--big" onClick={() => onStart(series.id, group)}>Começar treino {group}</button>
        )}
      </main>
      {selected && (
        <ExerciseSheet
          name={selected.name}
          history={findLoadHistory(histories, selected.name)}
          onClose={() => setSelected(null)}
          onAddLoad={(weight) => onAddLoad(series.id, selected.id, weight)}
        />
      )}
    </div>
  );
}
