import {
  countCheckinDays, countDoneExercises, countMonthCheckins, getNextGroup, getSeriesGroups,
  getSessionDay, getWeeklyGoal, getWeekKeys, getWeekStreak, groupSessionsByDay, hasCheckin, isForgotten,
} from "../lib/checkins";
import { navigate } from "../lib/router";
import { formatLongDate, formatMonth, formatShortDate, plural, todayStr } from "../lib/utils";
import type { AppSnapshot, Series, Session } from "../types/fitness";
import { GroupPicker, Icon } from "../components/ui";

type TodayPageProps = {
  snapshot: AppSnapshot;
  activeSeries: Series | null;
  ongoing: Session | null;
  selectedGroup: string | null;
  onSelectGroup: (group: string) => void;
  onStart: (seriesId: string, group: string) => void;
  onFinish: (session: Session) => void;
  onDiscard: (session: Session) => void;
  onCheckin: (day: string) => void;
  onNewCycle: () => void;
  onConnectAI: () => void;
};

const WEEKDAYS = ["S", "T", "Q", "Q", "S", "S", "D"];

export function TodayPage({
  snapshot, activeSeries, ongoing, selectedGroup, onSelectGroup, onStart, onFinish, onDiscard, onCheckin, onNewCycle, onConnectAI,
}: TodayPageProps) {
  const today = todayStr();
  const days = groupSessionsByDay(snapshot.sessions);
  const week = getWeekKeys(today);
  const weekCount = countCheckinDays(days, week);
  const goal = getWeeklyGoal(snapshot, activeSeries);
  const streak = getWeekStreak(days, today);
  const monthKey = today.slice(0, 7);
  const forgotten = ongoing != null && isForgotten(ongoing);
  const trainedToday = hasCheckin(days, today);

  const hasPlans = snapshot.templateLibrary.templates.length > 0;
  const groups = getSeriesGroups(activeSeries);
  const nextGroup = activeSeries ? getNextGroup(activeSeries, snapshot.sessions) : null;
  const group = selectedGroup && groups.includes(selectedGroup) ? selectedGroup : nextGroup;
  const exercises = (group && activeSeries?.exercisesByGroup?.[group]) || [];
  const focus = snapshot.templateLibrary.templates
    .find((template) => template.id === activeSeries?.templateId)
    ?.groups.find((item) => item.group === group)?.focus;
  const lastTime = snapshot.sessions
    .filter((session) => session.seriesId === activeSeries?.id && session.group === group && session.status === "finished")
    .map(getSessionDay)
    .sort()
    .at(-1);

  return (
    <main className="page">
      {ongoing && (
        <section className={`resume ${forgotten ? "resume--forgotten" : ""}`}>
          <p className="resume__title">
            {forgotten
              ? `O treino ${ongoing.group} de ${formatShortDate(getSessionDay(ongoing))} ficou aberto`
              : `Treino ${ongoing.group} em andamento`}
          </p>
          <p>
            {countDoneExercises(ongoing)} de {plural(ongoing.exercises.length, "exercício feito", "exercícios feitos")}.
            {forgotten && " Finalize para ele contar no calendário, na data em que aconteceu."}
          </p>
          <div className="btn-row">
            {forgotten ? (
              <>
                <button type="button" className="btn btn--secondary" onClick={() => onFinish(ongoing)}>Finalizar</button>
                <button type="button" className="btn btn--quiet" onClick={() => navigate({ page: "session", sessionId: ongoing.id })}>Abrir</button>
                <button type="button" className="btn btn--quiet" onClick={() => onDiscard(ongoing)}>Descartar</button>
              </>
            ) : (
              <button type="button" className="btn btn--primary btn--block" onClick={() => navigate({ page: "session", sessionId: ongoing.id })}>
                Continuar treino
              </button>
            )}
          </div>
        </section>
      )}

      {activeSeries && group && (!ongoing || forgotten) && (
        <section className="next" aria-label="Próximo treino">
          <div className="next__top">
            <span className="next__letter" aria-hidden>{group}</span>
            <div>
              <p className="next__when">{trainedToday ? "Hoje está feito. Depois vem" : group === nextGroup ? "Próximo da sequência" : "Você escolheu"}</p>
              <h2>Treino {group}</h2>
              <p className="muted">
                {focus ? `${focus} · ` : ""}{plural(exercises.length, "exercício", "exercícios")}
                {lastTime ? ` · última vez ${formatShortDate(lastTime)}` : " · primeira vez"}
              </p>
            </div>
          </div>
          <p className="next__preview">
            {exercises.slice(0, 3).map((exercise) => exercise.name).join(", ")}
            {exercises.length > 3 && ` e mais ${exercises.length - 3}`}
          </p>
          <button
            type="button"
            className={`btn btn--block btn--big ${trainedToday ? "btn--secondary" : "btn--primary"}`}
            onClick={() => onStart(activeSeries.id, group)}
          >
            Começar treino {group}
          </button>
          <div className="next__other">
            <GroupPicker groups={groups} value={group} onChange={onSelectGroup} label="Trocar o treino de hoje" />
            <button type="button" className="btn btn--quiet" onClick={() => navigate({ page: "workout", seriesId: activeSeries.id, group })}>
              Ver exercícios
            </button>
          </div>
        </section>
      )}

      {!activeSeries && !hasPlans && (
        <section className="next">
          <h2>Monte sua série com IA</h2>
          <p className="muted">Conecte o Claude ou outra IA à sua conta e peça a série do seu jeito. Ela aparece aqui pronta para treinar.</p>
          <button type="button" className="btn btn--primary btn--block btn--big" onClick={onConnectAI}>Conectar uma IA</button>
        </section>
      )}
      {!activeSeries && hasPlans && (
        <section className="next">
          <h2>Nenhum ciclo ativo</h2>
          <p className="muted">Escolha um plano para o app sugerir o treino de cada dia.</p>
          <button type="button" className="btn btn--primary btn--block btn--big" onClick={onNewCycle}>Começar um ciclo</button>
        </section>
      )}
      {activeSeries && activeSeries.endDate < today && (
        <p className="note">
          O ciclo “{activeSeries.name}” terminou em {formatShortDate(activeSeries.endDate)}.{" "}
          <button type="button" className="link" onClick={onNewCycle}>Começar o próximo</button>
        </p>
      )}

      <section className="week" aria-label="Esta semana">
        <div className="section-title">
          <h2>Esta semana</h2>
          <span>{weekCount} de {goal}</span>
        </div>
        <ol className="week__days">
          {week.map((key, index) => {
            const done = hasCheckin(days, key);
            return (
              <li key={key} className={`${done ? "is-done" : ""} ${key === today ? "is-today" : ""}`} aria-label={`${formatLongDate(key)}${done ? ", treinado" : ""}`}>
                <span aria-hidden>{WEEKDAYS[index]}</span>
                <span className="week__mark" aria-hidden>{done ? <Icon name="check" size={18} /> : Number(key.slice(8))}</span>
              </li>
            );
          })}
        </ol>
        {!trainedToday && !ongoing && (
          <button type="button" className="btn btn--quiet btn--block" onClick={() => onCheckin(today)}>
            Já treinei hoje, só marcar
          </button>
        )}
      </section>

      <button type="button" className="row-link" onClick={() => navigate({ page: "calendar" })}>
        <span>
          <strong>{plural(countMonthCheckins(days, monthKey), "dia treinado", "dias treinados")} em {formatMonth(monthKey).split(" ")[0]}</strong>
          <span className="muted">
            {streak > 0 ? `${plural(streak, "semana seguida", "semanas seguidas")} com treino` : "Treine hoje para iniciar uma sequência"}
          </span>
        </span>
        <Icon name="next" />
      </button>
    </main>
  );
}
