import { useDeferredValue, useMemo, useState } from "react";
import { MUSCLE_LABELS, searchExercises } from "../lib/models3d";
import { navigate } from "../lib/router";
import { plural } from "../lib/utils";
import { EmptyNote } from "../components/art";
import { MuscleIcon } from "../components/BodyMap";
import type { ExecutionTarget } from "../components/ExecutionSheet";
import { Icon, Page, PageHeader } from "../components/ui";

const PAGE_SIZE = 40;

/** Busca em todos os exercícios com modelo 3D, estejam ou não na série. */
export function ExercisesPage({ onShowExecution }: { onShowExecution: (exercise: ExecutionTarget) => void }) {
  const [query, setQuery] = useState("");
  const [muscle, setMuscle] = useState<string | null>(null);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const deferredQuery = useDeferredValue(query);
  const found = useMemo(() => searchExercises(deferredQuery, muscle), [deferredQuery, muscle]);

  const restart = () => {
    setLimit(PAGE_SIZE);
    window.scrollTo(0, 0);
  };
  const changeQuery = (next: string) => {
    setQuery(next);
    restart();
  };

  return (
    <div>
      <PageHeader title="Exercícios em 3D" onBack={() => window.history.length > 1 ? window.history.back() : navigate({ page: "today" })} />
      <Page>
        <div className="search" role="search">
          <div className="search__field">
            <Icon name="search" size={20} />
            <input
              type="search"
              enterKeyHint="search"
              autoComplete="off"
              autoCorrect="off"
              placeholder="Nome ou músculo"
              aria-label="Buscar exercício por nome ou músculo"
              value={query}
              onChange={(event) => changeQuery(event.target.value)}
              onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }}
            />
            {query && <button type="button" className="icon-btn" aria-label="Limpar busca" onClick={() => changeQuery("")}><Icon name="close" size={18} /></button>}
          </div>
          <div className="search__muscles" role="group" aria-label="Filtrar por músculo">
            {MUSCLE_LABELS.map((label) => (
              <button key={label} type="button" className="chip" aria-pressed={muscle === label} onClick={() => { setMuscle(muscle === label ? null : label); restart(); }}>
                {label}
              </button>
            ))}
          </div>
        </div>

        <p className="muted" role="status">{plural(found.length, "exercício", "exercícios")}{found.length > 0 && ". Toque em um para ver em 3D."}</p>
        {found.length === 0 ? (
          <EmptyNote icon="search">{muscle ? "Nada encontrado. Tente uma palavra só ou tire o filtro de músculo." : "Nada encontrado. Tente uma palavra só."}</EmptyNote>
        ) : (
          <ul className="list">
            {found.slice(0, limit).map((exercise) => (
              <li key={exercise.name} className="session-row">
                <button type="button" className="session-row__main" onClick={() => onShowExecution(exercise)}>
                  <MuscleIcon load={new Map(exercise.muscles.map(({ label, share }) => [label, share]))} />
                  <span>
                    <strong>{exercise.name}</strong>
                    <span className="muted">{exercise.muscles.slice(0, 3).map(({ label }) => label).join(", ")}</span>
                  </span>
                  <Icon name="play" size={18} />
                </button>
              </li>
            ))}
          </ul>
        )}
        {found.length > limit && <button type="button" className="btn btn--secondary btn--block" onClick={() => setLimit(limit + PAGE_SIZE)}>Mostrar mais</button>}
      </Page>
    </div>
  );
}
