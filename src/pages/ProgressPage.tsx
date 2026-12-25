import { useState } from "react";
import { countMonthCheckins, findLoadHistory, getLoadHistories, groupSessionsByDay, shiftMonth } from "../lib/checkins";
import { formatDate, formatKg, formatMonth, formatShortDate, todayStr } from "../lib/utils";
import type { AppSnapshot } from "../types/fitness";
import { ExerciseSheet } from "../components/ExerciseSheet";
import { LineChart } from "../components/LineChart";

type ProgressPageProps = {
  snapshot: AppSnapshot;
  onAddMetrics: () => void;
  onAddPhoto: () => void;
};

const COLLAPSED_COUNT = 8;

export function ProgressPage({ snapshot, onAddMetrics, onAddPhoto }: ProgressPageProps) {
  const [selected, setSelected] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const histories = getLoadHistories(snapshot);
  const days = groupSessionsByDay(snapshot.sessions);
  const currentMonth = todayStr().slice(0, 7);
  const months = Array.from({ length: 6 }, (_, index) => {
    const key = shiftMonth(currentMonth, index - 5);
    return { key, count: countMonthCheckins(days, key) };
  });
  const maxCount = Math.max(1, ...months.map((month) => month.count));
  const metrics = [...snapshot.profile.metrics].reverse();
  const latest = metrics.at(-1);
  const photos = [...(snapshot.profile.progressPhotos ?? [])].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <main className="page">
      <section>
        <div className="section-title"><h2>Dias treinados por mês</h2></div>
        <ol className="bars">
          {months.map(({ key, count }) => (
            <li key={key} aria-label={`${formatMonth(key)}: ${count}`}>
              <strong aria-hidden>{count}</strong>
              <span className="bars__bar" style={{ height: `${(count / maxCount) * 96}px` }} aria-hidden />
              <span aria-hidden>{formatMonth(key).slice(0, 3)}</span>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <div className="section-title"><h2>Cargas</h2></div>
        {histories.length === 0 && <p className="muted">Preencha os kg durante o treino e a evolução aparece aqui.</p>}
        <ul className="list">
          {(showAll ? histories : histories.slice(0, COLLAPSED_COUNT)).map((history) => {
            const last = history.points.at(-1)!;
            const change = Math.round((last.weight - history.points[0]!.weight) * 100) / 100;
            return (
              <li key={history.name} className="session-row">
                <button type="button" className="session-row__main" onClick={() => setSelected(history.name)}>
                  <span>
                    <strong>{history.name}</strong>
                    <span className="muted">
                      {formatShortDate(last.date)}
                      {change !== 0 && ` · ${change > 0 ? "+" : "−"}${formatKg(Math.abs(change))} desde ${formatShortDate(history.points[0]!.date)}`}
                    </span>
                  </span>
                  <span className="session-row__value">{formatKg(last.weight)}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {histories.length > COLLAPSED_COUNT && (
          <button type="button" className="btn btn--quiet btn--block" onClick={() => setShowAll(!showAll)}>
            {showAll ? "Mostrar menos" : `Ver todos os ${histories.length} exercícios`}
          </button>
        )}
      </section>

      <section>
        <div className="section-title">
          <h2>Peso corporal</h2>
          <button type="button" className="link" onClick={onAddMetrics}>Registrar</button>
        </div>
        {latest ? (
          <>
            <LineChart points={metrics.map((metric) => ({ date: metric.date, value: metric.bodyWeight }))} unit="kg" label="Peso corporal" />
            {latest.bodyFatPercent != null && <p className="muted">Gordura corporal: {String(latest.bodyFatPercent).replace(".", ",")}%</p>}
          </>
        ) : (
          <p className="muted">Nenhum peso registrado ainda.</p>
        )}
      </section>

      <section>
        <div className="section-title">
          <h2>Fotos</h2>
          <button type="button" className="link" onClick={onAddPhoto}>Adicionar</button>
        </div>
        {photos.length === 0 && <p className="muted">Uma foto por mês já mostra bem a diferença.</p>}
        <div className="photos">
          {photos.map((photo) => (
            <figure key={photo.id}>
              <img src={photo.src} alt={photo.note || `Progresso em ${formatDate(photo.date)}`} loading="lazy" />
              <figcaption>{formatDate(photo.date)}{photo.note && ` · ${photo.note}`}</figcaption>
            </figure>
          ))}
        </div>
      </section>
      {selected && <ExerciseSheet name={selected} history={findLoadHistory(histories, selected)} onClose={() => setSelected(null)} />}
    </main>
  );
}
