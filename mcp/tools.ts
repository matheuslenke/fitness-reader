import * as z from "zod/v4";
import {
  addDays, getLoadHistories, getNextGroup, getSeriesGroups, getSessionDay, getWeeklyGoal,
  getWeekKeys, getWeekStreak, groupSessionsByDay, countCheckinDays,
} from "../src/lib/checkins";
import { listExercisesWithModel } from "../src/lib/models3d";
import {
  addExerciseWeightEntry, addFinishedSession, addManualCheckin, addProfileMetric, createSeries, deletePlanTemplate,
  deleteSeries, getSeriesById, getSessionById, getTemplateById, instantiateExercisesFromTemplate, isBundledPlan,
  replaceSeriesExercises, savePlanTemplate, setWeeklyGoal, updateSeries, updateSessionStatus,
} from "../src/lib/storage";
import { generateId, todayStr } from "../src/lib/utils";
import type { AppSnapshot, Exercise, PlanTemplate, Series, SeriesStatus, Session } from "../src/types/fitness";
import {
  buildExercises, buildGroup, describeExercise, describeGroup, listWithoutDemo, ToolError, workoutsInput,
} from "./plans";

/** Os dados de quem está conectado. change grava o que a função devolve e repete se a conta mudar no meio. */
export type Account = {
  read: () => Promise<AppSnapshot>;
  change: <T>(update: (snapshot: AppSnapshot) => { snapshot: AppSnapshot; result: T }) => Promise<T>;
};

export type Tool = {
  name: string;
  title: string;
  description: string;
  input: z.ZodObject;
  kind: "read" | "write" | "destructive";
  run: (account: Account, args: unknown) => Promise<unknown>;
};

function tool<Shape extends z.ZodRawShape>(definition: {
  name: string;
  title: string;
  description: string;
  input: Shape;
  kind: Tool["kind"];
  run: (account: Account, args: z.infer<z.ZodObject<Shape>>) => Promise<unknown>;
}): Tool {
  const input = z.object(definition.input);
  return { ...definition, input, run: async (account, args) => definition.run(account, input.parse(args)) };
}

const id = (what: string) => z.string().trim().min(1).max(100).describe(`Id do ${what}`);
const name = z.string().trim().min(1).max(120);
const date = z.iso.date().describe("AAAA-MM-DD");
const kg = z.number().positive().max(1000).describe("Em kg");
const statuses = { ativo: "active", concluido: "completed", arquivado: "archived" } as const satisfies Record<string, SeriesStatus>;
const statusNames = { active: "ativo", completed: "concluido", archived: "arquivado" } as const;
const DEFAULT_WEEKS = 6;

function getPlan(snapshot: AppSnapshot, planId: string): PlanTemplate {
  const plan = getTemplateById(snapshot.templateLibrary, planId);
  if (!plan) throw new ToolError(`Não há plano com o id "${planId}". Veja listar_planos.`);
  return plan;
}

function getActiveCycle(snapshot: AppSnapshot): Series | null {
  return snapshot.series.find((series) => series.status === "active") ?? null;
}

/** Sem id, vale o ciclo ativo. */
function getCycle(snapshot: AppSnapshot, cycleId: string | undefined): Series {
  const cycle = cycleId ? getSeriesById(snapshot, cycleId) : getActiveCycle(snapshot);
  if (cycle) return cycle;
  throw new ToolError(cycleId ? `Não há ciclo com o id "${cycleId}". Veja listar_ciclos.` : "Não há ciclo ativo. Use iniciar_ciclo.");
}

function getWorkout(cycle: Series, letter: string): Exercise[] {
  const exercises = cycle.exercisesByGroup?.[letter];
  if (exercises) return exercises;
  throw new ToolError(`O ciclo "${cycle.name}" não tem o treino ${letter}. Ele tem: ${getSeriesGroups(cycle).join(", ") || "nenhum"}.`);
}

function getExercise(exercises: Exercise[], reference: string): Exercise {
  const key = reference.trim().toLocaleLowerCase("pt-BR");
  const found = exercises.find((exercise) => exercise.id === reference || exercise.name.toLocaleLowerCase("pt-BR") === key);
  if (found) return found;
  throw new ToolError(`Não achei o exercício "${reference}". Opções: ${exercises.map((exercise) => exercise.name).join("; ")}.`);
}

function checkPast(day: string): string {
  if (day > todayStr()) throw new ToolError(`A data ${day} está no futuro. Hoje é ${todayStr()}.`);
  return day;
}

function checkPeriod(start: string, end: string): void {
  if (end < start) throw new ToolError("O fim do ciclo precisa ser depois do início.");
}

const describePlan = (snapshot: AppSnapshot, plan: PlanTemplate) => ({
  id: plan.id,
  nome: plan.name,
  criado_em: plan.createdAt,
  treinos: plan.groups.map(({ group, focus, exercises }) => ({ letra: group, foco: focus, exercicios: exercises.length })),
  ...(isBundledPlan(snapshot, plan.id) ? { vem_no_app: true } : {}),
});

const countDone = (snapshot: AppSnapshot, cycleId: string) =>
  snapshot.sessions.filter((session) => session.seriesId === cycleId && session.status === "finished").length;

const describeCycle = (snapshot: AppSnapshot, cycle: Series) => ({
  id: cycle.id,
  nome: cycle.name,
  inicio: cycle.startDate,
  fim: cycle.endDate,
  situacao: statusNames[cycle.status],
  plano_id: cycle.templateId,
  treinos: getSeriesGroups(cycle),
  treinos_feitos: countDone(snapshot, cycle.id),
});

const describeCycleDetails = (snapshot: AppSnapshot, cycle: Series) => ({
  ...describeCycle(snapshot, cycle),
  proximo_treino: getNextGroup(cycle, snapshot.sessions),
  treinos: getSeriesGroups(cycle).map((letter) => ({
    letra: letter,
    exercicios: getWorkout(cycle, letter).map((exercise) => ({
      ...describeExercise(exercise),
      ultima_carga_kg: cycle.exerciseWeights?.[exercise.id]?.[0]?.weight,
    })),
  })),
});

const STATUS_LABELS = { ongoing: "em andamento", finished: "feito", canceled: "removido" } as const;

function describeSession(snapshot: AppSnapshot, session: Session) {
  const cycle = getSeriesById(snapshot, session.seriesId);
  const names = new Map(
    [...(cycle?.removedExercises ?? []), ...Object.values(cycle?.exercisesByGroup ?? {}).flat()].map((item) => [item.id, item.name]),
  );
  return {
    id: session.id,
    data: getSessionDay(session),
    treino: session.group,
    situacao: STATUS_LABELS[session.status],
    ciclo: cycle?.name,
    ...(session.manual ? { sem_detalhes: true } : {}),
    exercicios: session.exercises.map((item) => ({
      nome: names.get(item.exerciseId) ?? "Exercício removido",
      situacao: { completed: "feito", skipped: "pulado", pending: "não feito" }[item.status],
      carga_kg: item.weight,
      series: (item.setProgress ?? [])
        .filter((set) => set.completed)
        .map((set) => ({ repeticoes: set.repetitions, carga_kg: set.weight ?? null })),
    })),
  };
}

const demoNotice = (exercises: Exercise[]) => {
  const missing = listWithoutDemo(exercises);
  return missing.length > 0 ? { sem_animacao_nem_video: missing } : {};
};

const letters = z.array(z.string().regex(/^[A-Z]$/)).max(12);

function startCycle(snapshot: AppSnapshot, plan: PlanTemplate, options: { nome?: string; inicio?: string; fim?: string; semanas?: number }) {
  const startDate = options.inicio ?? todayStr();
  const endDate = options.fim ?? addDays(startDate, (options.semanas ?? DEFAULT_WEEKS) * 7 - 1);
  checkPeriod(startDate, endDate);
  const previous = getActiveCycle(snapshot);
  const next = createSeries(snapshot, { name: options.nome ?? plan.name, startDate, endDate, templateId: plan.id });
  const cycle = next.series.at(-1)!;
  return {
    snapshot: next,
    result: { ciclo: describeCycle(next, cycle), ...(previous ? { ciclo_concluido: previous.name } : {}) },
  };
}

const cyclePeriod = {
  inicio: date.optional().describe("AAAA-MM-DD; sem valor, hoje"),
  fim: date.optional().describe("AAAA-MM-DD; vale no lugar de semanas"),
  semanas: z.int().min(1).max(52).optional().describe(`Duração; sem valor, ${DEFAULT_WEEKS}`),
};

export const TOOLS: Tool[] = [
  tool({
    name: "ver_resumo",
    title: "Ver resumo",
    description: "Situação atual: ciclo ativo, próximo treino, meta e check-ins da semana, sequência e último peso. Comece por aqui.",
    input: {},
    kind: "read",
    run: async (account) => {
      const snapshot = await account.read();
      const cycle = getActiveCycle(snapshot);
      const days = groupSessionsByDay(snapshot.sessions);
      const today = todayStr();
      const metric = snapshot.profile.metrics[0];
      return {
        hoje: today,
        nome: snapshot.profile.name,
        ciclo_ativo: cycle && describeCycle(snapshot, cycle),
        proximo_treino: cycle && getNextGroup(cycle, snapshot.sessions),
        meta_semanal: getWeeklyGoal(snapshot, cycle),
        dias_treinados_na_semana: countCheckinDays(days, getWeekKeys(today)),
        semanas_seguidas: getWeekStreak(days, today),
        ultimo_peso: metric ? { data: metric.date, peso_kg: metric.bodyWeight, gordura_percentual: metric.bodyFatPercent } : null,
        planos: snapshot.templateLibrary.templates.length,
      };
    },
  }),
  tool({
    name: "buscar_exercicios",
    title: "Buscar exercícios",
    description: "Exercícios que têm animação 3D no app, com os músculos trabalhados. Use estes nomes ao montar um plano; outros nomes também são aceitos, mas ficam sem animação.",
    input: { busca: z.string().trim().max(60).optional().describe("Parte do nome ou do músculo; sem valor, lista todos") },
    kind: "read",
    run: async (_account, { busca }) => {
      const plain = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
      const words = plain(busca ?? "").split(/\s+/).filter(Boolean);
      return listExercisesWithModel()
        .filter(({ name: exercise, muscles }) => {
          const haystack = plain([exercise, ...muscles].join(" "));
          return words.every((word) => haystack.includes(word));
        })
        .map(({ name: exercise, muscles }) => ({ nome: exercise, musculos: muscles }));
    },
  }),
  tool({
    name: "listar_planos",
    title: "Listar planos",
    description: "Planos salvos (modelos de treino), sem os exercícios.",
    input: {},
    kind: "read",
    run: async (account) => {
      const snapshot = await account.read();
      return snapshot.templateLibrary.templates.map((plan) => describePlan(snapshot, plan));
    },
  }),
  tool({
    name: "ver_plano",
    title: "Ver plano",
    description: "Um plano completo, com todos os exercícios.",
    input: { plano_id: id("plano") },
    kind: "read",
    run: async (account, args) => {
      const plan = getPlan(await account.read(), args.plano_id);
      return { id: plan.id, nome: plan.name, criado_em: plan.createdAt, treinos: plan.groups.map(describeGroup) };
    },
  }),
  tool({
    name: "criar_plano",
    title: "Criar plano",
    description: "Cadastra a série da pessoa: um plano com os treinos A, B, C... Com iniciar_ciclo, já fica valendo no app e conclui o ciclo ativo anterior.",
    input: {
      nome: name.describe('Ex.: "Hipertrofia ABCD"'),
      treinos: workoutsInput,
      iniciar_ciclo: z.boolean().default(false).describe("true para começar a treinar com ele; confirme antes se já houver um ciclo ativo"),
      ...cyclePeriod,
    },
    kind: "write",
    run: (account, args) =>
      account.change((snapshot) => {
        const plan: PlanTemplate = {
          id: generateId(),
          name: args.nome,
          createdAt: todayStr(),
          groups: args.treinos.map((workout) => buildGroup(workout)),
        };
        const saved = savePlanTemplate(snapshot, plan);
        const result = { plano: describePlan(saved, plan), ...demoNotice(plan.groups.flatMap(({ exercises }) => exercises)) };
        if (!args.iniciar_ciclo) return { snapshot: saved, result };
        const started = startCycle(saved, plan, { inicio: args.inicio, fim: args.fim, semanas: args.semanas });
        return { snapshot: started.snapshot, result: { ...result, ...started.result } };
      }),
  }),
  tool({
    name: "editar_plano",
    title: "Editar plano",
    description: "Muda o nome ou os treinos de um plano. Cada treino enviado troca o de mesma letra por inteiro (ou é adicionado), então mande a lista completa de exercícios dele; os outros treinos ficam como estão. Campos opcionais omitidos mantêm o valor atual. Um ciclo é uma cópia: use aplicar_no_ciclo_ativo para mudar também o que a pessoa está treinando.",
    input: {
      plano_id: id("plano"),
      nome: name.optional(),
      treinos: workoutsInput.optional(),
      remover_treinos: letters.optional().describe("Letras dos treinos a tirar"),
      aplicar_no_ciclo_ativo: z.boolean().default(false),
    },
    kind: "destructive",
    run: (account, args) =>
      account.change((snapshot) => {
        const plan = getPlan(snapshot, args.plano_id);
        const groups = new Map(plan.groups.map((group) => [group.group, group]));
        for (const letter of args.remover_treinos ?? []) groups.delete(letter);
        for (const workout of args.treinos ?? []) groups.set(workout.letra, buildGroup(workout, groups.get(workout.letra)));
        if (groups.size === 0) throw new ToolError("O plano precisa ter pelo menos um treino.");
        const updated: PlanTemplate = {
          ...plan,
          name: args.nome ?? plan.name,
          groups: [...groups.values()].sort((a, b) => a.group.localeCompare(b.group)),
        };
        let next = savePlanTemplate(snapshot, updated);
        const cycle = getActiveCycle(next);
        if (args.aplicar_no_ciclo_ativo) {
          if (cycle?.templateId !== plan.id) throw new ToolError("O ciclo ativo não usa este plano. Use editar_ciclo ou iniciar_ciclo.");
          const fromPlan = instantiateExercisesFromTemplate(updated);
          const exercises = { ...cycle.exercisesByGroup };
          for (const letter of args.remover_treinos ?? []) delete exercises[letter];
          for (const { letra } of args.treinos ?? []) exercises[letra] = fromPlan[letra]!;
          next = replaceSeriesExercises(next, cycle.id, exercises);
        }
        return {
          snapshot: next,
          result: {
            plano: describePlan(next, updated),
            ciclo_ativo_atualizado: args.aplicar_no_ciclo_ativo,
            ...demoNotice(updated.groups.flatMap(({ exercises }) => exercises)),
          },
        };
      }),
  }),
  tool({
    name: "excluir_plano",
    title: "Excluir plano",
    description: "Exclui um plano da biblioteca. Os ciclos feitos com ele continuam. Confirme com a pessoa antes.",
    input: { plano_id: id("plano") },
    kind: "destructive",
    run: (account, args) =>
      account.change((snapshot) => {
        const plan = getPlan(snapshot, args.plano_id);
        if (isBundledPlan(snapshot, plan.id)) throw new ToolError(`"${plan.name}" vem no app e não pode ser excluído.`);
        return { snapshot: deletePlanTemplate(snapshot, plan.id), result: { excluido: plan.name } };
      }),
  }),
  tool({
    name: "listar_ciclos",
    title: "Listar ciclos",
    description: "Ciclos: cópias datadas de um plano, com as cargas da pessoa. Só um fica ativo.",
    input: {},
    kind: "read",
    run: async (account) => {
      const snapshot = await account.read();
      return snapshot.series.map((cycle) => describeCycle(snapshot, cycle));
    },
  }),
  tool({
    name: "ver_ciclo",
    title: "Ver ciclo",
    description: "Um ciclo completo, com exercícios, últimas cargas e próximo treino.",
    input: { ciclo_id: id("ciclo").optional().describe("Sem valor, o ciclo ativo") },
    kind: "read",
    run: async (account, args) => {
      const snapshot = await account.read();
      return describeCycleDetails(snapshot, getCycle(snapshot, args.ciclo_id));
    },
  }),
  tool({
    name: "iniciar_ciclo",
    title: "Iniciar ciclo",
    description: "Começa um ciclo a partir de um plano. O ciclo ativo, se houver, é concluído: confirme com a pessoa antes.",
    input: { plano_id: id("plano"), nome: name.optional().describe("Sem valor, o nome do plano"), ...cyclePeriod },
    kind: "write",
    run: (account, args) => account.change((snapshot) => startCycle(snapshot, getPlan(snapshot, args.plano_id), args)),
  }),
  tool({
    name: "editar_ciclo",
    title: "Editar ciclo",
    description: "Muda nome, datas, situação ou exercícios de um ciclo, sem alterar o plano. Os treinos seguem a regra de editar_plano. As cargas dos exercícios que ficam são mantidas.",
    input: {
      ciclo_id: id("ciclo").optional().describe("Sem valor, o ciclo ativo"),
      nome: name.optional(),
      inicio: date.optional(),
      fim: date.optional(),
      situacao: z.enum(["ativo", "concluido", "arquivado"]).optional().describe("Ativar um ciclo conclui o que estava ativo"),
      treinos: workoutsInput.optional().describe("Só os exercícios valem aqui; foco, aquecimento e orientações são do plano"),
      remover_treinos: letters.optional(),
    },
    kind: "destructive",
    run: (account, args) =>
      account.change((snapshot) => {
        const cycle = getCycle(snapshot, args.ciclo_id);
        const startDate = args.inicio ?? cycle.startDate;
        const endDate = args.fim ?? cycle.endDate;
        if (args.inicio || args.fim) checkPeriod(startDate, endDate);
        let next = snapshot;
        if (args.treinos || args.remover_treinos) {
          const exercises = { ...cycle.exercisesByGroup };
          for (const letter of args.remover_treinos ?? []) delete exercises[letter];
          for (const workout of args.treinos ?? []) exercises[workout.letra] = buildExercises(workout, exercises[workout.letra]);
          if (Object.keys(exercises).length === 0) throw new ToolError("O ciclo precisa ter pelo menos um treino.");
          next = replaceSeriesExercises(next, cycle.id, exercises);
        }
        next = updateSeries(next, cycle.id, {
          name: args.nome ?? cycle.name,
          startDate,
          endDate,
          ...(args.situacao ? { status: statuses[args.situacao] } : {}),
        });
        return { snapshot: next, result: describeCycleDetails(next, getCycle(next, cycle.id)) };
      }),
  }),
  tool({
    name: "excluir_ciclo",
    title: "Excluir ciclo",
    description: "Exclui um ciclo e as cargas registradas nele, sem volta. Os check-ins continuam no calendário. Confirme com a pessoa antes.",
    input: { ciclo_id: id("ciclo") },
    kind: "destructive",
    run: (account, args) =>
      account.change((snapshot) => {
        const cycle = getCycle(snapshot, args.ciclo_id);
        return { snapshot: deleteSeries(snapshot, cycle.id), result: { excluido: cycle.name } };
      }),
  }),
  tool({
    name: "listar_treinos",
    title: "Listar treinos feitos",
    description: "Treinos da pessoa, do mais recente ao mais antigo, com séries, repetições e cargas.",
    input: {
      de: date.optional(),
      ate: date.optional(),
      ciclo_id: id("ciclo").optional(),
      limite: z.int().min(1).max(100).default(20),
    },
    kind: "read",
    run: async (account, args) => {
      const snapshot = await account.read();
      const sessions = snapshot.sessions
        .filter((session) => {
          const day = getSessionDay(session);
          if (session.status === "canceled" || (args.ciclo_id && session.seriesId !== args.ciclo_id)) return false;
          return (!args.de || day >= args.de) && (!args.ate || day <= args.ate);
        })
        .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
      return { total: sessions.length, treinos: sessions.slice(0, args.limite).map((session) => describeSession(snapshot, session)) };
    },
  }),
  tool({
    name: "registrar_treino",
    title: "Registrar treino feito",
    description: "Registra um treino que a pessoa já fez, com as séries e cargas que ela contou. Sem exercícios, marca só o check-in do dia. Nunca invente repetições ou cargas.",
    input: {
      data: date.optional().describe("AAAA-MM-DD; sem valor, hoje"),
      treino: z.string().regex(/^[A-Z]$/).describe("Letra do treino feito"),
      ciclo_id: id("ciclo").optional().describe("Sem valor, o ciclo ativo"),
      exercicios: z
        .array(
          z.object({
            exercicio: z.string().trim().min(1).max(120).describe("Nome ou id do exercício no ciclo"),
            series: z
              .array(z.object({ repeticoes: z.int().min(0).max(999), carga_kg: z.number().min(0).max(1000).nullable().default(null) }))
              .min(1)
              .max(20),
          }),
        )
        .max(30)
        .default([])
        .describe("Os exercícios do treino que não vierem aqui ficam como pulados"),
    },
    kind: "write",
    run: (account, args) =>
      account.change((snapshot) => {
        const day = checkPast(args.data ?? todayStr());
        const cycle = getCycle(snapshot, args.ciclo_id);
        const workout = getWorkout(cycle, args.treino);
        const sets: Parameters<typeof addFinishedSession>[1]["sets"] = {};
        for (const item of args.exercicios) {
          sets[getExercise(workout, item.exercicio).id] = item.series.map((set) => ({ repetitions: set.repeticoes, weight: set.carga_kg }));
        }
        const target = { date: day, seriesId: cycle.id, group: args.treino };
        const next = args.exercicios.length > 0 ? addFinishedSession(snapshot, { ...target, sets }) : addManualCheckin(snapshot, target);
        return { snapshot: next, result: describeSession(next, next.sessions[0]!) };
      }),
  }),
  tool({
    name: "excluir_treino",
    title: "Remover treino do calendário",
    description: "Tira um treino do calendário. As cargas que ele registrou continuam no histórico. Confirme com a pessoa antes.",
    input: { treino_id: id("treino, de listar_treinos") },
    kind: "destructive",
    run: (account, args) =>
      account.change((snapshot) => {
        const session = getSessionById(snapshot, args.treino_id);
        if (!session) throw new ToolError(`Não há treino com o id "${args.treino_id}". Veja listar_treinos.`);
        return {
          snapshot: updateSessionStatus(snapshot, session.id, "canceled"),
          result: { removido: { data: getSessionDay(session), treino: session.group } },
        };
      }),
  }),
  tool({
    name: "historico_de_cargas",
    title: "Histórico de cargas",
    description: "Evolução da carga por exercício, somando todos os ciclos.",
    input: { exercicio: z.string().trim().max(120).optional().describe("Parte do nome; sem valor, todos") },
    kind: "read",
    run: async (account, args) => {
      const search = args.exercicio?.toLocaleLowerCase("pt-BR") ?? "";
      return getLoadHistories(await account.read())
        .filter((history) => history.name.toLocaleLowerCase("pt-BR").includes(search))
        .map((history) => ({
          exercicio: history.name,
          cargas: history.points.map((point) => ({ data: point.date, carga_kg: point.weight })),
        }));
    },
  }),
  tool({
    name: "registrar_carga",
    title: "Registrar carga",
    description: "Anota a carga de um exercício do ciclo, sem registrar um treino.",
    input: {
      exercicio: z.string().trim().min(1).max(120).describe("Nome ou id do exercício no ciclo"),
      carga_kg: kg,
      data: date.optional().describe("AAAA-MM-DD; sem valor, hoje"),
      ciclo_id: id("ciclo").optional().describe("Sem valor, o ciclo ativo"),
    },
    kind: "write",
    run: (account, args) =>
      account.change((snapshot) => {
        const day = checkPast(args.data ?? todayStr());
        const cycle = getCycle(snapshot, args.ciclo_id);
        const exercise = getExercise(Object.values(cycle.exercisesByGroup ?? {}).flat(), args.exercicio);
        return {
          snapshot: addExerciseWeightEntry(snapshot, cycle.id, exercise.id, args.carga_kg, day),
          result: { exercicio: exercise.name, carga_kg: args.carga_kg, data: day },
        };
      }),
  }),
  tool({
    name: "registrar_peso",
    title: "Registrar peso corporal",
    description: "Anota o peso de hoje e, se informado, o percentual de gordura.",
    input: { peso_kg: kg, gordura_percentual: z.number().min(1).max(80).optional() },
    kind: "write",
    run: (account, args) =>
      account.change((snapshot) => ({
        snapshot: addProfileMetric(snapshot, args.peso_kg, args.gordura_percentual ?? null),
        result: { data: todayStr(), peso_kg: args.peso_kg },
      })),
  }),
  tool({
    name: "definir_meta_semanal",
    title: "Definir meta semanal",
    description: "Quantos dias por semana a pessoa quer treinar.",
    input: { dias: z.int().min(1).max(7) },
    kind: "write",
    run: (account, args) =>
      account.change((snapshot) => ({ snapshot: setWeeklyGoal(snapshot, args.dias), result: { meta_semanal: args.dias } })),
  }),
];
