import { useState } from "react";
import { motion } from "motion/react";
import {
  countCheckinDays, countDoneExercises, countMonthCheckins, getDurationMinutes, getMonthWeeks, getSessionDay,
  getWeeklyGoal, getWeekStreak, groupSessionsByDay, hasCheckin, shiftMonth,
} from "../lib/checkins";
import { navigate } from "../lib/router";
import { formatLongDate, formatMonth, plural, todayStr } from "../lib/utils";
import type { AppSnapshot, Series, Session } from "../types/fitness";
import { EmptyNote, Flame } from "../components/art";
import { Block, Icon, Page } from "../components/ui";

type CalendarPageProps = {
  snapshot: AppSnapshot;
  activeSeries: Series | null;
  initialDay?: string;
  onCheckin: (day: string) => void;
  onRemove: (session: Session) => void;
};

const WEEKDAYS = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"];

function describeSession(session: Session): string {
  if (session.status === "ongoing") return "Em aberto, ainda não conta";
  if (session.manual) return "Marcado à mão";
  const duration = getDurationMinutes(session);
  const done = `${countDoneExercises(session)} de ${plural(session.exercises.length, "exercício", "exercícios")}`;
  return duration ? `${done} · ${duration} min` : done;
}

export function CalendarPage({ snapshot, activeSeries, initialDay, onCheckin, onRemove }: CalendarPageProps) {
  const today = todayStr();
  const [monthKey, setMonthKey] = useState((initialDay ?? today).slice(0, 7));
  const [selectedDay, setSelectedDay] = useState<string | null>(initialDay ?? null);
  const days = groupSessionsByDay(snapshot.sessions);
  const goal = getWeeklyGoal(snapshot, activeSeries);
  const monthCount = countMonthCheckins(days, monthKey);
  const previousCount = countMonthCheckins(days, shiftMonth(monthKey, -1));
  const previousName = formatMonth(shiftMonth(monthKey, -1)).split(" ")[0];
  const streak = getWeekStreak(days, today);
  const monthName = formatMonth(monthKey).split(" ")[0];
  const listed = selectedDay
    ? (days.get(selectedDay) ?? [])
    : [...days.entries()]
        .filter(([key]) => key.startsWith(monthKey))
        .flatMap(([, sessions]) => sessions)
        .sort((a, b) => b.startedAt.localeCompare(a.startedAt));

  const changeMonth = (months: number) => {
    setMonthKey(shiftMonth(monthKey, months));
    setSelectedDay(null);
  };

  return (
    <Page>
      <Block className="calendar card" label={`Check-ins de ${formatMonth(monthKey)}`}>
        <div className="calendar__nav">
          <button type="button" className="icon-btn" onClick={() => changeMonth(-1)} aria-label="Mês anterior"><Icon name="back" /></button>
          <h2 aria-live="polite">{formatMonth(monthKey)}</h2>
          <button type="button" className="icon-btn" onClick={() => changeMonth(1)} disabled={monthKey >= today.slice(0, 7)} aria-label="Próximo mês"><Icon name="next" /></button>
        </div>
        <div className="calendar__grid calendar__grid--head" aria-hidden>
          {WEEKDAYS.map((weekday) => <span key={weekday}>{weekday}</span>)}
          <span>meta</span>
        </div>
        {getMonthWeeks(monthKey).map((week, weekIndex) => {
          const count = countCheckinDays(days, week);
          return (
            <motion.div
              className="calendar__grid"
              key={`${monthKey}-${week[0]}`}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: weekIndex * 0.04, duration: 0.22 }}
            >
              {week.map((key) => {
                const sessions = days.get(key) ?? [];
                const done = hasCheckin(days, key);
                const letters = [...new Set(sessions.map((session) => session.group))].join("");
                const classes = [
                  "day",
                  done ? "is-done" : sessions.length > 0 ? "is-open" : "",
                  key === today ? "is-today" : "",
                  key === selectedDay ? "is-selected" : "",
                  key.startsWith(monthKey) ? "" : "is-outside",
                ].join(" ");
                return (
                  <button
                    key={key}
                    type="button"
                    className={classes}
                    disabled={key > today}
                    aria-pressed={key === selectedDay}
                    aria-label={`${formatLongDate(key)}${done ? `, treinado${letters ? `: treino ${letters}` : ""}` : sessions.length > 0 ? ", treino em aberto" : ""}`}
                    onClick={() => setSelectedDay(key === selectedDay ? null : key)}
                  >
                    <span className="day__number">{Number(key.slice(8))}</span>
                    {sessions.length > 0 && <strong>{letters || <Icon name="check" size={16} />}</strong>}
                  </button>
                );
              })}
              <span className={`week-total ${count >= goal ? "is-met" : ""}`} aria-label={`${count} de ${goal} treinos na semana`}>
                {week[0]! > today ? "" : `${count}/${goal}`}
              </span>
            </motion.div>
          );
        })}
      </Block>

      <Block className="stats" label="Resumo">
        <p className="stat">
          <Icon name="calendar" size={24} />
          <strong>{monthCount}</strong>
          <span>{monthCount === 1 ? "dia treinado" : "dias treinados"} em {monthName}</span>
          <span className="muted">{previousName} teve {previousCount}</span>
        </p>
        <p className="stat stat--heat">
          <Flame lit={streak > 0} />
          <strong>{streak}</strong>
          <span>{streak === 1 ? "semana seguida" : "semanas seguidas"} com treino</span>
          <span className="muted">{streak > 0 ? "não deixe apagar" : "treine hoje para acender"}</span>
        </p>
      </Block>

      <Block>
        <div className="section-title">
          <h2>{selectedDay ? formatLongDate(selectedDay) : `Treinos de ${monthName}`}</h2>
          {selectedDay && <button type="button" className="link" onClick={() => setSelectedDay(null)}>Ver mês todo</button>}
        </div>
        {listed.length === 0 && (
          <EmptyNote icon="calendar">{selectedDay ? "Nenhum treino neste dia." : "Nenhum treino neste mês."}</EmptyNote>
        )}
        <ul className="list">
          {listed.map((session) => (
            <li key={session.id} className="session-row">
              <button
                type="button"
                className="session-row__main"
                disabled={session.manual}
                onClick={() => navigate({ page: "session", sessionId: session.id })}
              >
                <span className="letter" aria-hidden>{session.group || <Icon name="check" size={18} />}</span>
                <span>
                  <strong>{session.group ? `Treino ${session.group}` : "Treino avulso"}</strong>
                  <span className="muted">
                    {!selectedDay && `Dia ${Number(getSessionDay(session).slice(8))} · `}{describeSession(session)}
                  </span>
                </span>
              </button>
              <button
                type="button"
                className="icon-btn icon-btn--quiet"
                aria-label={`Remover ${session.group ? `treino ${session.group}` : "treino"} de ${formatLongDate(getSessionDay(session))}`}
                onClick={() => onRemove(session)}
              >
                <Icon name="close" size={18} />
              </button>
            </li>
          ))}
        </ul>
        {selectedDay && (
          <button type="button" className="btn btn--secondary btn--block" onClick={() => onCheckin(selectedDay)}>
            <Icon name="plus" size={18} /> Marcar treino neste dia
          </button>
        )}
        {!selectedDay && monthKey === today.slice(0, 7) && (
          <p className="muted hint">Esqueceu de registrar? Toque no dia para marcar.</p>
        )}
      </Block>
    </Page>
  );
}
