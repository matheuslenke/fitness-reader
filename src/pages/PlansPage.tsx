import { getSeriesGroups } from "../lib/checkins";
import { navigate } from "../lib/router";
import { daysBetween, formatShortDate, plural, todayStr } from "../lib/utils";
import type { AppSnapshot, PlanTemplate, Series } from "../types/fitness";
import { Icon } from "../components/ui";

type PlansPageProps = {
  snapshot: AppSnapshot;
  activeSeries: Series | null;
  onNewCycle: (templateId?: string) => void;
  onConnectAI: () => void;
  onEditCycle: (series: Series) => void;
  onEditPlan: (template: PlanTemplate) => void;
};

export function PlansPage({ snapshot, activeSeries, onNewCycle, onConnectAI, onEditCycle, onEditPlan }: PlansPageProps) {
  const today = todayStr();
  const others = snapshot.series
    .filter((series) => series.id !== activeSeries?.id)
    .sort((a, b) => b.startDate.localeCompare(a.startDate));
  const plans = [...snapshot.templateLibrary.templates].sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
  const daysLeft = activeSeries ? daysBetween(today, activeSeries.endDate) : 0;

  return (
    <main className="page">
      <section>
        <div className="section-title">
          <h2>Ciclo atual</h2>
          {plans.length > 0 && <button type="button" className="link" onClick={() => onNewCycle()}>Novo ciclo</button>}
        </div>
        {activeSeries ? (
          <div className="cycle">
            <div className="cycle__head">
              <div>
                <h3>{activeSeries.name}</h3>
                <p className="muted">
                  {formatShortDate(activeSeries.startDate)} a {formatShortDate(activeSeries.endDate)}
                  {activeSeries.endDate >= today ? ` · ${daysLeft === 0 ? "termina hoje" : daysLeft === 1 ? "falta 1 dia" : `faltam ${daysLeft} dias`}` : " · encerrado"}
                </p>
              </div>
              <button type="button" className="icon-btn" aria-label="Editar ciclo atual" onClick={() => onEditCycle(activeSeries)}><Icon name="edit" size={20} /></button>
            </div>
            <ul className="list">
              {getSeriesGroups(activeSeries).map((group) => {
                const done = snapshot.sessions.filter((session) => session.seriesId === activeSeries.id && session.group === group && session.status === "finished").length;
                const exercises = activeSeries.exercisesByGroup?.[group] ?? [];
                return (
                  <li key={group} className="session-row">
                    <button type="button" className="session-row__main" onClick={() => navigate({ page: "workout", seriesId: activeSeries.id, group })}>
                      <span className="letter" aria-hidden>{group}</span>
                      <span>
                        <strong>Treino {group}</strong>
                        <span className="muted">{plural(exercises.length, "exercício", "exercícios")} · {done === 0 ? "ainda não feito" : `feito ${plural(done, "vez", "vezes")}`}</span>
                      </span>
                      <Icon name="next" size={18} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : (
          <p className="muted">{plans.length > 0 ? "Nenhum ciclo ativo. Use um dos planos abaixo para começar." : "Nenhum ciclo ativo. Ele começa a partir de um plano."}</p>
        )}
      </section>

      {others.length > 0 && (
        <section>
          <div className="section-title"><h2>Ciclos anteriores</h2></div>
          <ul className="list">
            {others.map((series) => (
              <li key={series.id} className="session-row">
                <button
                  type="button"
                  className="session-row__main"
                  onClick={() => {
                    const group = getSeriesGroups(series)[0];
                    if (group) navigate({ page: "workout", seriesId: series.id, group });
                    else onEditCycle(series);
                  }}
                >
                  <span>
                    <strong>{series.name}</strong>
                    <span className="muted">
                      {formatShortDate(series.startDate)} a {formatShortDate(series.endDate)} · {plural(snapshot.sessions.filter((session) => session.seriesId === series.id && session.status === "finished").length, "treino", "treinos")}
                    </span>
                  </span>
                </button>
                <button type="button" className="icon-btn icon-btn--quiet" aria-label={`Editar ${series.name}`} onClick={() => onEditCycle(series)}><Icon name="edit" size={18} /></button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <div className="section-title">
          <h2>Planos</h2>
          <button type="button" className="link" onClick={onConnectAI}>Criar com IA</button>
        </div>
        {plans.length === 0 && <p className="muted">Você ainda não tem planos. Peça um à sua IA ou importe um arquivo em Conta e ajustes.</p>}
        <ul className="list">
          {plans.map((template) => (
            <li key={template.id} className="session-row">
              <button type="button" className="session-row__main" onClick={() => onNewCycle(template.id)} aria-label={`Começar um ciclo com ${template.name}`}>
                <span>
                  <strong>{template.name}</strong>
                  <span className="muted">{plural(template.groups.length, "treino", "treinos")} · tocar para usar</span>
                </span>
              </button>
              <button type="button" className="icon-btn icon-btn--quiet" aria-label={`Editar ${template.name}`} onClick={() => onEditPlan(template)}><Icon name="edit" size={18} /></button>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
