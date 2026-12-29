import * as z from "zod/v4";
import { findModel3D } from "../src/lib/models3d";
import { generateId, getEmbedUrl } from "../src/lib/utils";
import type { Exercise, ExerciseGroup, TrainingPreparation } from "../src/types/fitness";

/** Erro com texto para a IA ler e corrigir a chamada. */
export class ToolError extends Error {}

const text = (max: number) => z.string().trim().max(max);

const sequenceTypes = ["bi-set", "tri-set", "circuit"] as const;

const exerciseInput = z.object({
  id: text(100).optional().describe("Só ao editar: id do exercício existente, para manter o histórico ao mudar o nome."),
  nome: text(120).min(1).describe("Nome em português. Prefira os nomes de buscar_exercicios, que têm animação 3D no app."),
  series: z.union([z.int().min(1).max(20), text(20).min(1)]).describe("Número de séries, ex.: 4"),
  repeticoes: text(60).min(1).describe('Ex.: "10-12", "15, 12, 10, 8" (uma por série) ou "Até a falha"'),
  descanso: text(40).optional().describe('Ex.: "90 seg" ou "2 min". O app cronometra.'),
  carga: text(60).optional().describe('Orientação de carga, ex.: "Moderada" ou "20 kg"'),
  cadencia: text(40).optional().describe('Ex.: "3-0-1"'),
  rpe: text(20).optional().describe('Esforço percebido, ex.: "8"'),
  video_url: text(500).optional().describe("Link do YouTube ou Vimeo. Só use um link que você conferiu."),
  sequencia: text(40).optional().describe("Mesmo rótulo em exercícios vizinhos feitos em sequência, sem descanso entre eles. Vazio desfaz."),
  tipo_sequencia: z.enum(sequenceTypes).optional().describe("Tipo da sequência; sem valor, é deduzido pela quantidade."),
});

export const workoutInput = z.object({
  letra: z.string().regex(/^[A-Z]$/, "Use uma letra maiúscula, de A a Z").describe("A, B, C... na ordem da rotação"),
  foco: text(120).optional().describe('Ex.: "Peito e tríceps"'),
  exercicios: z.array(exerciseInput).min(1).max(30).describe("Lista completa, na ordem de execução"),
  aquecimento: z
    .array(
      z.object({
        nome: text(120).min(1),
        prescricao: text(200).min(1).describe('Ex.: "2 x 15"'),
        video_url: text(500).default(""),
      }),
    )
    .max(15)
    .optional(),
  orientacoes: z.array(z.object({ titulo: text(120).min(1), texto: text(2000).min(1) })).max(10).optional(),
});

export const workoutsInput = z
  .array(workoutInput)
  .min(1)
  .max(12)
  .refine((items) => new Set(items.map(({ letra }) => letra)).size === items.length, "Há letras repetidas");

export type WorkoutInput = z.infer<typeof workoutInput>;
type ExerciseInput = z.infer<typeof exerciseInput>;

function checkVideo(url: string, name: string): string {
  if (url && !getEmbedUrl(url)) throw new ToolError(`O vídeo de "${name}" precisa ser um link do YouTube ou do Vimeo.`);
  return url;
}

const sameName = (a: string, b: string) =>
  a.trim().toLocaleLowerCase("pt-BR") === b.trim().toLocaleLowerCase("pt-BR");

/** Mantém o id e os campos não informados do exercício que já existia. */
function toExercise(input: ExerciseInput, letter: string, previous: Exercise | undefined): Exercise {
  return {
    id: previous?.id ?? generateId(),
    name: input.nome,
    group: letter,
    sets: String(input.series),
    reps: input.repeticoes,
    videoUrl: input.video_url === undefined ? (previous?.videoUrl ?? "") : checkVideo(input.video_url, input.nome),
    load: input.carga ?? previous?.load ?? null,
    cadence: input.cadencia ?? previous?.cadence ?? null,
    rest: input.descanso ?? previous?.rest ?? null,
    rpe: input.rpe ?? previous?.rpe ?? null,
    sequenceId: null,
    sequenceType: null,
  };
}

function findPrevious(input: ExerciseInput, available: Exercise[]): Exercise | undefined {
  const index = available.findIndex((exercise) =>
    input.id ? exercise.id === input.id : sameName(exercise.name, input.nome),
  );
  if (index < 0) {
    if (input.id) throw new ToolError(`Não há exercício com o id "${input.id}" neste treino.`);
    return undefined;
  }
  return available.splice(index, 1)[0];
}

/** Liga os vizinhos de mesmo rótulo; um rótulo sozinho não é sequência. */
function linkSequences(exercises: Exercise[], inputs: ExerciseInput[]): void {
  for (let start = 0; start < inputs.length; ) {
    const label = inputs[start]!.sequencia;
    let end = start + 1;
    while (label && inputs[end]?.sequencia === label) end++;
    const size = end - start;
    if (size > 1) {
      const sequenceId = generateId();
      const type = inputs[start]!.tipo_sequencia ?? (size === 2 ? "bi-set" : size === 3 ? "tri-set" : "circuit");
      for (const exercise of exercises.slice(start, end)) {
        exercise.sequenceId = sequenceId;
        exercise.sequenceType = type;
      }
    }
    start = end;
  }
}

export function buildExercises(input: WorkoutInput, previous: Exercise[] = []): Exercise[] {
  // Ids antes de nomes: um exercício renomeado não pode ser tomado por outro.
  const available = [...previous];
  const matches = new Map<ExerciseInput, Exercise | undefined>();
  for (const item of input.exercicios) if (item.id) matches.set(item, findPrevious(item, available));
  for (const item of input.exercicios) if (!item.id) matches.set(item, findPrevious(item, available));
  const exercises = input.exercicios.map((item) => toExercise(item, input.letra, matches.get(item)));
  linkSequences(exercises, input.exercicios);
  return exercises;
}

export function buildGroup(input: WorkoutInput, previous?: ExerciseGroup): ExerciseGroup {
  const focus = input.foco ?? previous?.focus;
  const movements =
    input.aquecimento?.map((item) => ({
      name: item.nome,
      prescription: item.prescricao,
      videoUrl: checkVideo(item.video_url, item.nome),
    })) ??
    previous?.preparation?.movements ??
    [];
  const guidance =
    input.orientacoes?.map((item) => ({ title: item.titulo, text: item.texto })) ?? previous?.preparation?.guidance ?? [];
  const preparation: TrainingPreparation | undefined =
    movements.length > 0 || guidance.length > 0 ? { movements, guidance } : undefined;
  return {
    group: input.letra,
    ...(focus ? { focus } : {}),
    exercises: buildExercises(input, previous?.exercises),
    ...(preparation ? { preparation } : {}),
  };
}

export function describeExercise(exercise: Exercise) {
  return {
    id: exercise.id,
    nome: exercise.name,
    series: exercise.sets,
    repeticoes: exercise.reps,
    ...(exercise.rest ? { descanso: exercise.rest } : {}),
    ...(exercise.load ? { carga: exercise.load } : {}),
    ...(exercise.cadence ? { cadencia: exercise.cadence } : {}),
    ...(exercise.rpe ? { rpe: exercise.rpe } : {}),
    ...(exercise.videoUrl ? { video_url: exercise.videoUrl } : {}),
    ...(exercise.sequenceId ? { sequencia: exercise.sequenceId, tipo_sequencia: exercise.sequenceType } : {}),
  };
}

export function describeGroup(group: ExerciseGroup) {
  return {
    letra: group.group,
    ...(group.focus ? { foco: group.focus } : {}),
    exercicios: group.exercises.map(describeExercise),
    ...(group.preparation
      ? {
          aquecimento: group.preparation.movements.map((item) => ({
            nome: item.name,
            prescricao: item.prescription,
            video_url: item.videoUrl,
          })),
          orientacoes: (group.preparation.guidance ?? []).map((item) => ({ titulo: item.title, texto: item.text })),
        }
      : {}),
  };
}

/** Exercícios que o app não consegue demonstrar: sem animação 3D nem vídeo. */
export function listWithoutDemo(exercises: Exercise[]): string[] {
  return [...new Set(exercises.filter(({ name, videoUrl }) => !videoUrl && !findModel3D(name)).map(({ name }) => name))];
}
