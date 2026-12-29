import { useCallback, useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { AnimatePresence, motion } from "motion/react";
import { Flame } from "./components/art";
import { AccountSheet } from "./components/AccountSheet";
import { MetricsSheet, PhotoSheet } from "./components/BodySheets";
import { CheckinSheet } from "./components/CheckinSheet";
import { ConnectAISheet } from "./components/ConnectAISheet";
import { CycleSheet } from "./components/CycleSheet";
import type { CyclePayload } from "./components/CycleSheet";
import { ExecutionSheet } from "./components/ExecutionSheet";
import type { ExecutionTarget } from "./components/ExecutionSheet";
import { FinishSheet } from "./components/FinishSheet";
import type { Rest } from "./components/RestBar";
import { PlanSheet } from "./components/PlanSheet";
import { Icon, PageHeader, Sheet, Spinner } from "./components/ui";
import type { IconName } from "./components/ui";
import { getNextGroup, getSessionDay, getWeeklyGoal, getWeekStreak, groupSessionsByDay, isForgotten } from "./lib/checkins";
import { navigate, toHash, useRoute } from "./lib/router";
import type { Route } from "./lib/router";
import {
  addExerciseWeightEntry, addManualCheckin, addProfileMetric, addProgressPhoto, applyTemplateToSeries,
  createSeries, createSession, deleteSeries, ensureProfileExtras, exerciseLibraryToTemplateLibrary,
  getSeriesById, getSessionById, moveSession, replaceAppData, replaceTemplateLibrary, restoreSession,
  setWeeklyGoal, updatePlanTemplate, updateSeries, updateSessionExercise, updateSessionSets, updateSessionStatus,
} from "./lib/storage";
import { useSyncedSnapshot } from "./lib/useSyncedSnapshot";
import { formatLongDate, formatShortDate, plural, todayStr } from "./lib/utils";
import { CalendarPage } from "./pages/CalendarPage";
import { ExercisesPage } from "./pages/ExercisesPage";
import { PlansPage } from "./pages/PlansPage";
import { ProgressPage } from "./pages/ProgressPage";
import { SessionPage } from "./pages/SessionPage";
import { TodayPage } from "./pages/TodayPage";
import { WorkoutPage } from "./pages/WorkoutPage";
import type {
  AppSnapshot, ExerciseLibrary, PlanTemplate, Series, Session, TemplateLibrary, ToastState,
} from "./types/fitness";

type Overlay =
  | { type: "account" }
  | { type: "connect" }
  | { type: "metrics" }
  | { type: "photo" }
  | { type: "checkin"; day: string }
  | { type: "cycle"; series: Series | null; templateId?: string }
  | { type: "plan"; template: PlanTemplate }
  | { type: "execution"; exercise: ExecutionTarget }
  | { type: "finished"; session: Session }
  | { type: "confirm"; title: string; text: string; action: string; danger?: boolean; onConfirm: () => void };

const TABS: { route: Route; label: string; icon: IconName }[] = [
  { route: { page: "today" }, label: "Hoje", icon: "today" },
  { route: { page: "calendar" }, label: "Calendário", icon: "calendar" },
  { route: { page: "progress" }, label: "Evolução", icon: "progress" },
  { route: { page: "plans" }, label: "Planos", icon: "plans" },
];

const TITLES = { calendar: "Calendário", progress: "Evolução", plans: "Planos" } as const;

type TrainingAppProps = { user: User; username: string; onLogout: () => Promise<void> };

export function TrainingApp({ user, username, onLogout }: TrainingAppProps) {
  const route = useRoute();
  const { state, syncStatus, mutate, reload, resolveConflict } = useSyncedSnapshot(user);
  const [overlay, setOverlay] = useState<Overlay | null>(null);
  const [rest, setRest] = useState<(Rest & { sessionId: string }) | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimer = useRef<number>();

  const showToast = useCallback((text: string, options: Partial<ToastState> = {}) => {
    window.clearTimeout(toastTimer.current);
    setToast({ text, type: "success", ...options });
    toastTimer.current = window.setTimeout(() => setToast(null), options.action ? 7000 : 3500);
  }, []);
  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  if (state.phase === "loading") {
    return <div className="splash" role="status"><Spinner /><p>Buscando seus treinos</p></div>;
  }
  if (state.phase === "error") {
    return (
      <div className="splash">
        <h1>Não deu para buscar seus treinos</h1>
        <p className="muted">Eles continuam salvos. Confira a conexão e tente de novo.</p>
        <button type="button" className="btn btn--primary" onClick={() => void reload()}>Tentar de novo</button>
      </div>
    );
  }
  if (state.phase === "conflict") {
    const { device, server } = state;
    const describe = (snapshot: AppSnapshot) =>
      plural(snapshot.sessions.filter((session) => session.status === "finished").length, "treino", "treinos");
    return (
      <div className="splash">
        <h1>Há duas versões dos seus treinos</h1>
        <p className="muted">Este aparelho tem mudanças que não foram enviadas, e a conta mudou em outro lugar. Qual você quer manter?</p>
        <button type="button" className="btn btn--primary" onClick={() => resolveConflict("device", device, server)}>A deste aparelho ({describe(device)})</button>
        <button type="button" className="btn btn--secondary" onClick={() => resolveConflict("server", device, server)}>A da conta ({describe(server.snapshot)})</button>
      </div>
    );
  }

  const { snapshot } = state;
  const activeSeries = snapshot.series.find((series) => series.status === "active") ?? null;
  const ongoing = snapshot.sessions.find((session) => session.status === "ongoing") ?? null;
  const closeOverlay = () => setOverlay(null);

  const finishSession = (session: Session) => {
    mutate((current) => updateSessionStatus(current, session.id, "finished"));
    setSelectedGroup(null);
    const day = getSessionDay(session);
    if (route.page === "session" && !isForgotten(session)) setOverlay({ type: "finished", session: { ...session, finishedAt: new Date().toISOString() } });
    else showToast(`Treino ${session.group} registrado em ${formatShortDate(day)}.`);
    navigate({ page: "calendar", day }, { replace: route.page === "session" });
  };

  const removeSession = (session: Session) => {
    mutate((current) => updateSessionStatus(current, session.id, "canceled"));
    showToast(session.status === "ongoing" ? "Treino descartado." : "Treino removido do calendário.", {
      action: { label: "Desfazer", onClick: () => mutate((current) => restoreSession(current, session)) },
    });
    if (route.page === "session") navigate({ page: "calendar" }, { replace: true });
  };

  const startSession = (seriesId: string, group: string) => {
    const begin = (closing?: Session) => {
      let sessionId = "";
      mutate((current) => {
        const base = closing ? updateSessionStatus(current, closing.id, "finished") : current;
        const next = createSession(base, seriesId, group);
        sessionId = next.sessions[0]!.id;
        return next;
      });
      setSelectedGroup(null);
      closeOverlay();
      navigate({ page: "session", sessionId });
    };
    if (!ongoing) return begin();
    if (!isForgotten(ongoing) && ongoing.seriesId === seriesId && ongoing.group === group) {
      return navigate({ page: "session", sessionId: ongoing.id });
    }
    setOverlay({
      type: "confirm",
      title: `Finalizar o treino ${ongoing.group} antes?`,
      text: `Ele está aberto desde ${formatShortDate(getSessionDay(ongoing))} e será registrado nesse dia. Em seguida começa o treino ${group}.`,
      action: `Finalizar e começar o ${group}`,
      onConfirm: () => begin(ongoing),
    });
  };

  const saveCycle = (series: Series | null, payload: CyclePayload) => {
    mutate((current) => {
      if (!series) return createSeries(current, payload);
      const base =
        payload.templateId && payload.templateId !== series.templateId
          ? applyTemplateToSeries(current, series.id, payload.templateId)
          : current;
      const { name, startDate, endDate, status } = payload;
      return updateSeries(base, series.id, { name, startDate, endDate, status });
    });
    closeOverlay();
    showToast(series ? "Ciclo salvo." : "Ciclo criado. Bom treino!");
  };

  const handleExport = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(snapshot, null, 2)], { type: "application/json" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `treinos-${todayStr()}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    showToast("Arquivo exportado.");
  };

  const handleImport = async (file: File) => {
    const fail = () => showToast("Esse arquivo não tem treinos nem planos que o app reconheça.", { type: "error" });
    let imported: Partial<AppSnapshot & TemplateLibrary & ExerciseLibrary> | null;
    try {
      imported = JSON.parse(await file.text());
    } catch {
      return fail();
    }
    if (imported?.profile && Array.isArray(imported.series)) {
      const data = ensureProfileExtras(imported as AppSnapshot);
      setOverlay({
        type: "confirm",
        title: "Substituir todos os seus treinos?",
        text: `O arquivo tem ${plural(data.series.length, "ciclo", "ciclos")} e ${plural(data.sessions.length, "treino", "treinos")}. O que está no app hoje será trocado por ele.`,
        action: "Substituir",
        danger: true,
        onConfirm: () => {
          mutate((current) => {
            const { templateLibrary, ...appData } = data as AppSnapshot;
            const next = replaceAppData(current, appData);
            return Array.isArray(templateLibrary?.templates) ? replaceTemplateLibrary(next, templateLibrary) : next;
          });
          closeOverlay();
          showToast("Dados importados.");
        },
      });
      return;
    }
    const library = Array.isArray(imported?.templates)
      ? (imported as TemplateLibrary)
      : Array.isArray(imported?.groups)
        ? exerciseLibraryToTemplateLibrary(imported as ExerciseLibrary)
        : null;
    if (!library) return fail();
    mutate((current) => {
      // Soma à biblioteca; um plano de mesmo id é atualizado.
      const ids = new Set(library.templates.map((template) => template.id));
      const kept = current.templateLibrary.templates.filter((template) => !ids.has(template.id));
      return replaceTemplateLibrary(current, { templates: [...kept, ...library.templates] });
    });
    closeOverlay();
    showToast(`${plural(library.templates.length, "plano importado", "planos importados")}.`);
  };

  const openExecution = (exercise: ExecutionTarget) => setOverlay({ type: "execution", exercise });
  const openCheckin = (day: string) => setOverlay({ type: "checkin", day });
  const openConnectAI = () => setOverlay({ type: "connect" });
  const openNewCycle = (templateId?: string) => setOverlay({ type: "cycle", series: null, templateId });

  const routedSession = route.page === "session" ? getSessionById(snapshot, route.sessionId) : null;
  const routedSeries = route.page === "workout" ? getSeriesById(snapshot, route.seriesId) : null;
  // Link para algo que não existe mais volta para Hoje.
  const page =
    (route.page === "session" && !routedSession) ||
    (route.page === "workout" && !routedSeries?.exercisesByGroup?.[route.group])
      ? "today"
      : route.page;
  const isTab = page !== "session";
  const activeTab = page === "workout" ? "plans" : page;
  const streak = getWeekStreak(groupSessionsByDay(snapshot.sessions), todayStr());

  return (
    <div className={isTab ? "shell" : ""}>
      {(page === "today" || page === "calendar" || page === "progress" || page === "plans") && (
        <PageHeader
          title={page === "today" ? formatLongDate(todayStr()).replace(/-feira/, "") : TITLES[page]}
          action={
            <>
              {page === "today" && streak > 0 && (
                <span className="streak-pill" role="img" aria-label={`${plural(streak, "semana seguida", "semanas seguidas")} com treino`}>
                  <Flame size={18} /> {streak}
                </span>
              )}
              <button type="button" className="icon-btn" aria-label="Buscar exercícios" onClick={() => navigate({ page: "exercises" })}><Icon name="search" /></button>
              <button type="button" className="avatar" onClick={() => setOverlay({ type: "account" })} aria-label="Conta e ajustes">
                {username.charAt(0).toUpperCase()}
              </button>
            </>
          }
        />
      )}
      {syncStatus === "offline" && (
        <p className="sync-note" role="status">Sem conexão. Está tudo guardado neste aparelho e será enviado quando a rede voltar.</p>
      )}

      {page === "today" && (
        <TodayPage
          snapshot={snapshot}
          activeSeries={activeSeries}
          ongoing={ongoing}
          selectedGroup={selectedGroup}
          onSelectGroup={setSelectedGroup}
          onStart={startSession}
          onFinish={finishSession}
          onDiscard={removeSession}
          onCheckin={openCheckin}
          onNewCycle={() => openNewCycle()}
          onConnectAI={openConnectAI}
        />
      )}
      {page === "calendar" && (
        <CalendarPage
          key={toHash(route)}
          snapshot={snapshot}
          activeSeries={activeSeries}
          initialDay={route.page === "calendar" ? route.day : undefined}
          onCheckin={openCheckin}
          onRemove={removeSession}
        />
      )}
      {page === "progress" && (
        <ProgressPage snapshot={snapshot} onAddMetrics={() => setOverlay({ type: "metrics" })} onAddPhoto={() => setOverlay({ type: "photo" })} />
      )}
      {page === "plans" && (
        <PlansPage
          snapshot={snapshot}
          activeSeries={activeSeries}
          onNewCycle={openNewCycle}
          onConnectAI={openConnectAI}
          onEditCycle={(series) => setOverlay({ type: "cycle", series })}
          onEditPlan={(template) => setOverlay({ type: "plan", template })}
        />
      )}
      {page === "exercises" && <ExercisesPage onShowExecution={openExecution} />}
      {page === "workout" && routedSeries && route.page === "workout" && (
        <WorkoutPage
          snapshot={snapshot}
          series={routedSeries}
          group={route.group}
          onStart={startSession}
          onAddLoad={(seriesId, exerciseId, weight) => mutate((current) => addExerciseWeightEntry(current, seriesId, exerciseId, weight))}
          onShowExecution={openExecution}
        />
      )}
      {page === "session" && routedSession && (
        <SessionPage
          key={routedSession.id}
          snapshot={snapshot}
          session={routedSession}
          onChangeSets={(exerciseId, sets) => mutate((current) => updateSessionSets(current, routedSession.id, exerciseId, sets))}
          onToggleSkip={(exerciseId, skipped) =>
            mutate((current) => updateSessionExercise(current, routedSession.id, exerciseId, { status: skipped ? "skipped" : "pending" }))
          }
          onFinish={finishSession}
          onDiscard={removeSession}
          onMove={(session, date) => mutate((current) => moveSession(current, session.id, date))}
          onShowExecution={openExecution}
          executionOpen={overlay?.type === "execution"}
          rest={rest?.sessionId === routedSession.id && routedSession.status === "ongoing" ? rest : null}
          onChangeRest={(next) => setRest(next && { ...next, sessionId: routedSession.id })}
        />
      )}

      {isTab && (
        <nav className="tabs" aria-label="Navegação principal">
          {TABS.map((tab) => (
            <a key={tab.label} href={toHash(tab.route)} aria-current={activeTab === tab.route.page ? "page" : undefined}>
              {activeTab === tab.route.page && <motion.span className="tabs__thumb" layoutId="tab" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
              <Icon name={tab.icon} />
              <span>{tab.label}</span>
            </a>
          ))}
        </nav>
      )}

      <AnimatePresence>
        {overlay?.type === "account" && (
          <AccountSheet key="AccountSheet"
            username={username}
            weeklyGoal={getWeeklyGoal(snapshot, activeSeries)}
            onChangeGoal={(goal) => mutate((current) => setWeeklyGoal(current, goal))}
            onConnectAI={openConnectAI}
            onExport={handleExport}
            onImport={(file) => void handleImport(file)}
            onLogout={() => void onLogout()}
            onClose={closeOverlay}
          />
        )}
        {overlay?.type === "connect" && <ConnectAISheet key="ConnectAISheet" onClose={closeOverlay} />}
        {overlay?.type === "metrics" && (
          <MetricsSheet key="MetricsSheet"
            initialWeight={snapshot.profile.metrics[0]?.bodyWeight ?? null}
            onClose={closeOverlay}
            onSave={(weight, bodyFat) => {
              mutate((current) => addProfileMetric(current, weight, bodyFat));
              closeOverlay();
              showToast("Peso registrado.");
            }}
          />
        )}
        {overlay?.type === "photo" && (
          <PhotoSheet key="PhotoSheet"
            onClose={closeOverlay}
            onSave={(photo) => {
              mutate((current) => addProgressPhoto(current, photo));
              closeOverlay();
              showToast("Foto adicionada.");
            }}
          />
        )}
        {overlay?.type === "checkin" && (
          <CheckinSheet key="CheckinSheet"
            day={overlay.day}
            series={snapshot.series}
            suggestedGroup={activeSeries ? getNextGroup(activeSeries, snapshot.sessions) : null}
            onClose={closeOverlay}
            onSave={(payload) => {
              mutate((current) => addManualCheckin(current, payload));
              closeOverlay();
              showToast(`Check-in marcado em ${formatShortDate(payload.date)}.`);
            }}
          />
        )}
        {overlay?.type === "cycle" && (
          <CycleSheet key="CycleSheet"
            series={overlay.series}
            activeSeries={activeSeries}
            templates={snapshot.templateLibrary.templates}
            defaultTemplateId={overlay.templateId}
            onClose={closeOverlay}
            onSave={(payload) => saveCycle(overlay.series, payload)}
            onDelete={(series) =>
              setOverlay({
                type: "confirm",
                title: `Excluir “${series.name}”?`,
                text: "As cargas registradas nele somem. Os check-ins continuam no calendário, sem o detalhe dos exercícios.",
                action: "Excluir ciclo",
                danger: true,
                onConfirm: () => {
                  mutate((current) => deleteSeries(current, series.id));
                  closeOverlay();
                  showToast("Ciclo excluído.");
                },
              })
            }
          />
        )}
        {overlay?.type === "plan" && (
          <PlanSheet key="PlanSheet"
            template={overlay.template}
            onClose={closeOverlay}
            onSave={(template) => {
              mutate((current) => updatePlanTemplate(current, template));
              closeOverlay();
              showToast("Plano salvo.");
            }}
          />
        )}
        {overlay?.type === "execution" && <ExecutionSheet key="ExecutionSheet" exercise={overlay.exercise} onClose={closeOverlay} />}
        {overlay?.type === "finished" && (
          <FinishSheet
            key="FinishSheet"
            session={overlay.session}
            streak={streak}
            onClose={closeOverlay}
          />
        )}
        {overlay?.type === "confirm" && (
          <Sheet key="confirm" onClose={closeOverlay} title={overlay.title}>
            <p>{overlay.text}</p>
            <button type="button" className={`btn btn--block ${overlay.danger ? "btn--danger" : "btn--primary"}`} onClick={overlay.onConfirm}>{overlay.action}</button>
            <button type="button" className="btn btn--quiet btn--block" onClick={closeOverlay}>Voltar</button>
          </Sheet>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.text}
            initial={{ opacity: 0, x: "-50%", y: 24, scale: 0.94 }}
            animate={{ opacity: 1, x: "-50%", y: 0, scale: 1 }}
            exit={{ opacity: 0, x: "-50%", y: 12, scale: 0.96, transition: { duration: 0.15 } }}
            transition={{ type: "spring", stiffness: 420, damping: 30 }}
            className={`toast toast--${toast.type} ${isTab ? "" : "toast--session"}`} role={toast.type === "error" ? "alert" : "status"}
          >
            <span>{toast.text}</span>
            {toast.action && (
              <button type="button" onClick={() => { toast.action!.onClick(); setToast(null); }}>{toast.action.label}</button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
