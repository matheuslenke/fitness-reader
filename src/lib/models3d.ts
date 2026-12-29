import modelNames from "../data/exercise-models.json";
import catalog from "../data/models3d-catalog.json";

export const MODELS_URL = catalog.base;

const MUSCLES: Record<string, string> = {
  Chest: "Peito", "Front Delts": "Ombro anterior", "Side Delts": "Ombro lateral", "Rear Delts": "Ombro posterior",
  Triceps: "Tríceps", Biceps: "Bíceps", Forearms: "Antebraço", Core: "Abdômen", Obliques: "Oblíquos",
  Traps: "Trapézio", "Upper Back": "Meio das costas", Lats: "Dorsais", "Lower Back": "Lombar",
  Quads: "Quadríceps", Glutes: "Glúteos", Adductors: "Adutores", Abductors: "Abdutores",
  Hamstrings: "Posterior de coxa", Calves: "Panturrilha", "Hip Flexors": "Flexores do quadril",
};

const MISTAKES: Record<string, string> = {
  "Arm does not straighten": "Braço não estende",
  "Arms do not straighten": "Braços não estendem",
  "Arms go too far back": "Braços vão longe demais para trás",
  "Arms go too high": "Braços sobem demais",
  "Arms go too low": "Braços descem demais",
  "Arms stop short": "Braços param antes do fim",
  "Back knee stays too high": "Joelho de trás desce pouco",
  "Back leaves the pad": "Costas saem do encosto",
  "Back rounds": "Costas arredondam",
  "Back stays flat": "Tronco não enrola",
  "Bar stops too high": "Barra para alta demais",
  "Body jerks up": "Tranco com o corpo para subir",
  "Body rocks forward": "Corpo balança para a frente",
  "Body swings to help": "Corpo balança para ajudar",
  "Chest falls forward": "Peito cai para a frente",
  "Chest swings up": "Peito sobe no embalo",
  "Chin is pulled to the chest": "Queixo colado no peito",
  "Elbow drops": "Cotovelo cai",
  "Elbows bend into a press": "Cotovelos dobram e vira supino",
  "Elbows bend into a row": "Cotovelos dobram e vira remada",
  "Elbows bend too much": "Cotovelos dobram demais",
  "Elbows bend, it becomes a pushdown": "Cotovelos dobram e vira tríceps",
  "Elbows drift forward": "Cotovelos vão para a frente",
  "Elbows drop": "Cotovelos caem",
  "Elbows flare out": "Cotovelos abrem demais",
  "Elbows go too high": "Cotovelos sobem demais",
  "Elbows spread apart": "Cotovelos se afastam",
  "Elbows stop too early": "Cotovelos param cedo demais",
  "Head drops forward": "Cabeça cai para a frente",
  "Head pushes forward": "Cabeça projeta para a frente",
  "Heels come off the floor": "Calcanhares saem do chão",
  "Heels rise only half of the way": "Calcanhares sobem só metade",
  "Hips are too high": "Quadril alto demais",
  "Hips come off the bench": "Quadril sai do banco",
  "Hips lift to help": "Quadril sobe para ajudar",
  "Hips sag": "Quadril cai",
  "Hips sit back to pull": "Quadril recua para puxar",
  "Hips start too low": "Quadril começa baixo demais",
  "Hips stop too low": "Quadril não sobe até o fim",
  "Knees cave in": "Joelhos caem para dentro",
  "Knees do not straighten": "Joelhos não estendem",
  "Leaning back at the top": "Inclina para trás no topo",
  "Leaning back to help": "Inclina para trás para ajudar",
  "Leaning back to pull": "Inclina para trás para puxar",
  "Leaning far back": "Tronco inclinado demais para trás",
  "Leaning on the weight": "Peso do corpo em cima da carga",
  "Legs open only halfway": "Pernas abrem só metade",
  "Lower back arches": "Lombar arqueia",
  "Lower back lifts off the floor": "Lombar sai do chão",
  "Not deep enough": "Desce pouco",
  "Only half of the way": "Só metade do movimento",
  "Only half of the way down": "Desce só metade",
  "Only the arms move": "Só os braços se mexem",
  "Pulling on the neck": "Puxa o pescoço",
  "Rushing the reps": "Repetições apressadas",
  "Shoulders creep up to the ears": "Ombros sobem para as orelhas",
  "Shoulders rise only a little": "Ombros sobem pouco",
  "Shoulders roll forward": "Ombros giram para a frente",
  "Squat is too shallow": "Agachamento raso",
  "Squatting instead of hinging": "Agacha em vez de levar o quadril para trás",
  "Torso tips over the front leg": "Tronco tomba sobre a perna da frente",
  "Upper back slouches": "Parte alta das costas curva",
  "Weight drifts forward": "Peso se afasta do corpo",
  "Wrists bend back": "Punhos dobram para trás",
};

export type Model3D = {
  id: string;
  /** O catálogo não tem o exercício exato; este é o movimento mais próximo. */
  similar: boolean;
  muscles: { label: string; share: number }[];
  mistakes: { id: string; region: string; label: string }[];
};

/** "Supino Reto c/ Barra (pausa)" e "SUPINO RETO COM BARRA" viram a mesma chave. */
function toKey(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/\bc\//g, "com ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const byName = new Map<string, Model3D>();
for (const entry of modelNames as { id: string; names?: string[]; similar?: string[] }[]) {
  const item = (catalog.models as Record<string, Omit<Model3D, "id" | "similar" | "muscles"> & { muscles: { name: string; share: number }[] }>)[entry.id];
  if (!item) continue;
  const model = {
    id: entry.id,
    muscles: item.muscles.map(({ name, share }) => ({ label: MUSCLES[name] ?? name, share })),
    mistakes: item.mistakes.map(({ id, region, label }) => ({ id, region, label: MISTAKES[label] ?? label })),
  };
  for (const name of entry.names ?? []) byName.set(toKey(name), { ...model, similar: false });
  for (const name of entry.similar ?? []) byName.set(toKey(name), { ...model, similar: true });
}

export function findModel3D(name: string | undefined): Model3D | null {
  return (name && byName.get(toKey(name))) || null;
}

/** Nomes que têm modelo 3D, um por movimento, para quem vai montar um plano. */
export function listExercisesWithModel(): { name: string; muscles: string[] }[] {
  return (modelNames as { names?: string[]; similar?: string[] }[]).flatMap((entry) => {
    const name = entry.names?.[0] ?? entry.similar?.[0];
    const model = findModel3D(name);
    return name && model ? [{ name, muscles: model.muscles.map(({ label }) => label) }] : [];
  });
}
