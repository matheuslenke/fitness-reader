import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { addDays, countMonthCheckins, findLoadHistory, getLoadHistories, groupSessionsByDay, shiftMonth } from "../lib/checkins";
import { getTrainedMuscles, getWorkoutMuscles, rankMuscles } from "../lib/muscles";
import { formatDate, formatKg, formatMonth, formatShortDate, todayStr } from "../lib/utils";
import type { AppSnapshot } from "../types/fitness";
import { EmptyNote } from "../components/art";
import { BodyMap, MuscleIcon } from "../components/BodyMap";
import { Block, Icon, Page } from "../components/ui";
import { ExerciseSheet } from "../components/ExerciseSheet";
import { LineChart, Sparkline } from "../components/LineChart";

type ProgressPageProps = {
  snapshot: AppSnapshot;
  onAddMetrics: () => void;
  onAddPhoto: () => void;
};

const COLLAPSED_COUNT = 8;
const MUSCLE_DAYS = 30;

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

  const muscles = getTrainedMuscles(snapshot, addDays(todayStr(), -MUSCLE_DAYS));
  const topMuscles = rankMuscles(muscles).slice(0, 6);

  return (
    <Page>
      <Block className="card">
        <div className="section-title"><h2>Dias treinados por mês</h2></div>
        <ol className="bars">
          {months.map(({ key, count }, index) => (
            <li key={key} className={key === currentMonth ? "is-current" : ""} aria-label={`${formatMonth(key)}: ${count}`}>
              <strong aria-hidden>{count}</strong>
              <motion.span className="bars__bar" style={{ height: `${(count / maxCount) * 110}px` }} initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ type: "spring", stiffness: 170, damping: 20, delay: 0.1 + index * 0.05 }} aria-hidden />
              <span aria-hidden>{formatMonth(key).slice(0, 3)}</span>
            </li>
          ))}
        </ol>
      </Block>

      <Block className="card">
        <div className="section-title"><h2>Músculos em {MUSCLE_DAYS} dias</h2></div>
        {topMuscles.length === 0 ? (
          <EmptyNote icon="today">Acompanhe um treino pelo app e o corpo acende onde você trabalhou.</EmptyNote>
        ) : (
          <>
            <div className="muscles">
              <figure><BodyMap side="front" load={muscles} /><figcaption>Frente</figcaption></figure>
              <figure><BodyMap side="back" load={muscles} /><figcaption>Costas</figcaption></figure>
              <ol>
                {topMuscles.map(({ muscle, sets }, index) => (
                  <li key={muscle}>
                    <span>{muscle}</span><strong>{Math.round(sets)}</strong>
                    <span className="meter meter--heat" aria-hidden>
                      <motion.span initial={{ scaleX: 0 }} animate={{ scaleX: sets / topMuscles[0]!.sets }} transition={{ duration: 0.5, delay: 0.15 + index * 0.05, ease: "easeOut" }} />
                    </span>
                  </li>
                ))}
              </ol>
            </div>
            <p className="muted">Séries feitas. Quando o músculo só ajuda no movimento, conta uma parte.</p>
          </>
        )}
      </Block>

      <Block className="card">
        <div className="section-title"><h2>Cargas</h2></div>
        {histories.length === 0 && <EmptyNote icon="progress">Preencha os kg durante o treino e a evolução aparece aqui.</EmptyNote>}
        <ul className="list">
          {(showAll ? histories : histories.slice(0, COLLAPSED_COUNT)).map((history) => {
            const last = history.points.at(-1)!;
            const change = Math.round((last.weight - history.points[0]!.weight) * 100) / 100;
            return (
              <li key={history.name} className="session-row">
                <button type="button" className="session-row__main" onClick={() => setSelected(history.name)}>
                  <MuscleIcon load={getWorkoutMuscles([{ name: history.name, sets: "1" }])} />
                  <span>
                    <strong>{history.name}</strong>
                    <span className="muted">
                      {change !== 0
                        ? `${change > 0 ? "+" : "−"}${formatKg(Math.abs(change))} desde ${formatShortDate(history.points[0]!.date)}`
                        : formatShortDate(last.date)}
                    </span>
                  </span>
                  <Sparkline values={history.points.map((point) => point.weight)} />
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
      </Block>

      <Block className="card">
        <div className="section-title">
          <h2>Peso corporal</h2>
          <button type="button" className="link" onClick={onAddMetrics}><Icon name="plus" size={18} /> Registrar</button>
        </div>
        {latest ? (
          <>
            <LineChart points={metrics.map((metric) => ({ date: metric.date, value: metric.bodyWeight }))} unit="kg" label="Peso corporal" />
            {latest.bodyFatPercent != null && <p className="muted">Gordura corporal: {String(latest.bodyFatPercent).replace(".", ",")}%</p>}
          </>
        ) : (
          <EmptyNote icon="scale">Nenhum peso registrado ainda.</EmptyNote>
        )}
      </Block>

      <Block className="card">
        <div className="section-title">
          <h2>Fotos</h2>
          <button type="button" className="link" onClick={onAddPhoto}><Icon name="plus" size={18} /> Adicionar</button>
        </div>
        {photos.length === 0 && <EmptyNote icon="camera">Uma foto por mês já mostra bem a diferença.</EmptyNote>}
        <div className="photos">
          {photos.map((photo) => (
            <figure key={photo.id}>
              <img src={photo.src} alt={photo.note || `Progresso em ${formatDate(photo.date)}`} loading="lazy" />
              <figcaption>{formatDate(photo.date)}{photo.note && ` · ${photo.note}`}</figcaption>
            </figure>
          ))}
        </div>
      </Block>
      <AnimatePresence>
        {selected && <ExerciseSheet key={selected} name={selected} history={findLoadHistory(histories, selected)} onClose={() => setSelected(null)} />}
      </AnimatePresence>
    </Page>
  );
}
