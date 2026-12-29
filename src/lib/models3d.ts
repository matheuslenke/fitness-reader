import modelNames from "../data/exercise-models.json";
import catalog from "../data/models3d-catalog.json";

export const MODELS_URL = catalog.base;

const MUSCLES: Record<string, string> = {
  Chest: "Peito", "Front Delts": "Ombro anterior", "Side Delts": "Ombro lateral", "Rear Delts": "Ombro posterior",
  Triceps: "Tríceps", Biceps: "Bíceps", Forearms: "Antebraço", Core: "Abdômen", Obliques: "Oblíquos",
  Traps: "Trapézio", "Upper Back": "Meio das costas", Lats: "Dorsais", "Lower Back": "Lombar",
  Quads: "Quadríceps", Glutes: "Glúteos", Adductors: "Adutores", Abductors: "Abdutores",
  Hamstrings: "Posterior de coxa", Calves: "Panturrilha", "Hip Flexors": "Flexores do quadril",
  Tibialis: "Tibial anterior", Neck: "Pescoço",
};

const MISTAKES: Record<string, string> = {
  "Arm does not straighten": "Braço não estende",
  "Arm stops short": "Braço para antes do fim",
  "Arms do not lock out": "Braços não travam no fim",
  "Arms do not straighten": "Braços não estendem",
  "Arms go too far back": "Braços vão longe demais para trás",
  "Arms go too high": "Braços sobem demais",
  "Arms go too low": "Braços descem demais",
  "Arms stop short": "Braços param antes do fim",
  "Arms stop too early": "Braços param cedo demais",
  "Back knee stays too high": "Joelho de trás desce pouco",
  "Back leaves the pad": "Costas saem do encosto",
  "Back leaves the wall": "Costas saem da parede",
  "Back moves only a little": "Costas se mexem pouco",
  "Back rounds in the pull": "Costas arredondam na puxada",
  "Back rounds": "Costas arredondam",
  "Back stays flat": "Tronco não enrola",
  "Back stays straight": "Costas ficam retas",
  "Bar stops too high": "Barra para alta demais",
  "Bending forward as well": "Inclina também para a frente",
  "Body jerks up": "Tranco com o corpo para subir",
  "Body leans away": "Corpo inclina para o lado oposto",
  "Body leans forward to help": "Corpo inclina para a frente para ajudar",
  "Body rocks forward": "Corpo balança para a frente",
  "Body swings to help": "Corpo balança para ajudar",
  "Body swings": "Corpo balança",
  "Body tips forward to help": "Corpo tomba para a frente para ajudar",
  "Body tips to one side": "Corpo tomba para um lado",
  "Catching with stiff legs": "Recebe com as pernas rígidas",
  "Chest caves in": "Peito afunda",
  "Chest falls forward": "Peito cai para a frente",
  "Chest rolls forward": "Peito rola para a frente",
  "Chest stays far from the bar": "Peito fica longe da barra",
  "Chest stays far from the door": "Peito fica longe da porta",
  "Chest swings up": "Peito sobe no embalo",
  "Chin is pulled to the chest": "Queixo colado no peito",
  "Chin reaches for the bar": "Queixo se estica até a barra",
  "Chin stays below the bar": "Queixo não passa da barra",
  "Elbow drops": "Cotovelo cai",
  "Elbow leaves the side": "Cotovelo sai do lado do corpo",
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
  "Eyes leave the weight": "Olhos perdem o peso de vista",
  "Feet move only half of the way": "Pés se movem só metade",
  "Feet stay too far out": "Pés ficam longe demais",
  "Foot lands too far in front": "Pé pisa longe demais à frente",
  "Forearms lift off the legs": "Antebraços saem das pernas",
  "Going up too far": "Sobe demais",
  "Handles stop too high": "Pegadores param altos demais",
  "Hands drop from the face": "Mãos caem e abrem a guarda",
  "Hands stop too high": "Mãos param altas demais",
  "Hanging on the handles": "Peso do corpo nos apoios",
  "Hanging on the straps": "Corpo pendurado nas fitas",
  "Head drops forward": "Cabeça cai para a frente",
  "Head hangs back": "Cabeça pende para trás",
  "Head is thrown back": "Cabeça jogada para trás",
  "Head lifts off the mat": "Cabeça sai do colchonete",
  "Head lifts out of the water": "Cabeça sai da água",
  "Head moves only a little": "Cabeça se mexe pouco",
  "Head pokes forward": "Cabeça projetada à frente",
  "Head pushes forward": "Cabeça projeta para a frente",
  "Heel comes off the floor": "Calcanhar sai do chão",
  "Heels come off the floor": "Calcanhares saem do chão",
  "Heels rise only half of the way": "Calcanhares sobem só metade",
  "Heels sink only half of the way": "Calcanhares descem só metade",
  "Hip drops to the side": "Quadril cai para o lado",
  "Hips are too high": "Quadril alto demais",
  "Hips bend": "Quadril dobra",
  "Hips come off the bench": "Quadril sai do banco",
  "Hips drop": "Quadril desce",
  "Hips lift to help": "Quadril sobe para ajudar",
  "Hips roll back with the chest": "Quadril gira para trás junto com o peito",
  "Hips roll back": "Quadril gira para trás",
  "Hips roll open": "Quadril abre",
  "Hips sag": "Quadril cai",
  "Hips sit back to pull": "Quadril recua para puxar",
  "Hips start too low": "Quadril começa baixo demais",
  "Hips stop too low": "Quadril não sobe até o fim",
  "Hips turn with the row": "Quadril gira na remada",
  "Knee bends only a little": "Joelho dobra pouco",
  "Knee caves in": "Joelho cai para dentro",
  "Knees bend too much": "Joelhos dobram demais",
  "Knees bend": "Joelhos dobram",
  "Knees cave in": "Joelhos caem para dentro",
  "Knees do not straighten": "Joelhos não estendem",
  "Knees point outwards": "Joelhos apontam para fora",
  "Knees pull up": "Joelhos sobem",
  "Knees stay too low": "Joelhos ficam baixos demais",
  "Landing on stiff legs": "Aterrissa com as pernas rígidas",
  "Leaning back at the top": "Inclina para trás no topo",
  "Leaning back to help": "Inclina para trás para ajudar",
  "Leaning back to pull": "Inclina para trás para puxar",
  "Leaning far back": "Tronco inclinado demais para trás",
  "Leaning on the weight": "Peso do corpo em cima da carga",
  "Leaning over to push off": "Inclina o corpo para dar impulso",
  "Leaning too far back": "Inclina demais para trás",
  "Leg does not reach down": "Perna não desce até o fim",
  "Leg slides only halfway": "Perna desliza só metade",
  "Leg stops halfway": "Perna para na metade",
  "Legs close only halfway": "Pernas fecham só metade",
  "Legs drop": "Pernas caem",
  "Legs kick to help": "Pernas dão impulso para ajudar",
  "Legs lift only a little": "Pernas sobem pouco",
  "Legs open only halfway": "Pernas abrem só metade",
  "Legs sink": "Pernas afundam",
  "Legs stay too straight": "Pernas ficam esticadas demais",
  "Lower back arches too much": "Lombar arqueia demais",
  "Lower back arches": "Lombar arqueia",
  "Lower back lifts off the floor": "Lombar sai do chão",
  "Movement is too small": "Movimento curto demais",
  "Not deep enough": "Desce pouco",
  "Not far enough": "Não vai longe o bastante",
  "Only half of the way down": "Desce só metade",
  "Only half of the way": "Só metade do movimento",
  "Only the arms move": "Só os braços se mexem",
  "Pulling on the neck": "Puxa o pescoço",
  "Ribs lift and the back arches": "Costelas sobem e as costas arqueiam",
  "Rushing the reps": "Repetições apressadas",
  "Shoulders creep up to the ears": "Ombros sobem para as orelhas",
  "Shoulders lift to help": "Ombros sobem para ajudar",
  "Shoulders lift": "Ombros sobem",
  "Shoulders rise only a little": "Ombros sobem pouco",
  "Shoulders roll forward": "Ombros giram para a frente",
  "Shoulders sink to the ears": "Ombros afundam até as orelhas",
  "Sitting too high": "Quadril fica alto demais",
  "Squat is too shallow": "Agachamento raso",
  "Squatting instead of hinging": "Agacha em vez de levar o quadril para trás",
  "Stopping too early": "Para cedo demais",
  "Toes lift only half of the way": "Pontas dos pés sobem só metade",
  "Too much up and down": "Sobe e desce demais",
  "Torso tips over the front leg": "Tronco tomba sobre a perna da frente",
  "Trunk gives way to the pull": "Tronco cede à puxada",
  "Trunk twists": "Tronco gira",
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

/** Um exercício da base, com o nome que o app mostra. */
export type CatalogExercise = {
  name: string;
  /** Do mais ao menos trabalhado. */
  muscles: { label: string; share: number }[];
};

/** Outras palavras para o mesmo músculo, só para a busca. */
const MUSCLE_WORDS: Record<string, string> = {
  Dorsais: "costas", "Quadríceps": "perna coxa", "Posterior de coxa": "perna", "Panturrilha": "perna", "Abdômen": "abdominal",
  "Bíceps": "braco", "Tríceps": "braco", "Glúteos": "bumbum",
};

const exercises: (CatalogExercise & { search: { name: string; aliases: string; muscles: string } })[] = [];
const byName = new Map<string, Model3D>();
for (const entry of modelNames as { id: string; names?: string[]; similar?: string[] }[]) {
  const item = (catalog.models as Record<string, Omit<Model3D, "id" | "similar" | "muscles"> & { name: string; muscles: { name: string; share: number }[] }>)[entry.id];
  if (!item) continue;
  const model = {
    id: entry.id,
    muscles: item.muscles.map(({ name, share }) => ({ label: MUSCLES[name] ?? name, share })),
    mistakes: item.mistakes.map(({ id, region, label }) => ({ id, region, label: MISTAKES[label] ?? label })),
  };
  const [name] = entry.names ?? [];
  if (name) {
    const ranked = [...model.muscles].sort((a, b) => b.share - a.share);
    const trx = name.includes("fita de suspensão") ? ["trx"] : [];
    exercises.push({
      name: name.charAt(0).toUpperCase() + name.slice(1),
      muscles: ranked,
      search: {
        name: ` ${toKey(name)}`,
        aliases: ` ${toKey([...(entry.names ?? []), ...(entry.similar ?? []), item.name, ...trx].join(" "))}`,
        muscles: ` ${toKey(ranked.map(({ label }) => `${label} ${MUSCLE_WORDS[label] ?? ""}`).join(" "))}`,
      },
    });
  }
  for (const name of entry.names ?? []) byName.set(toKey(name), { ...model, similar: false });
  for (const name of entry.similar ?? []) byName.set(toKey(name), { ...model, similar: true });
}

export function findModel3D(name: string | undefined): Model3D | null {
  return (name && byName.get(toKey(name))) || null;
}

/** Músculos em português, na ordem de cima para baixo do corpo. */
export const MUSCLE_LABELS = Object.values(MUSCLES);

/**
 * Procura na base toda pelo começo das palavras, sem acento nem plural. Vêm primeiro
 * os que têm tudo no nome, depois por outro nome (inclusive em inglês) e por músculo.
 */
export function searchExercises(query: string, muscle?: string | null): CatalogExercise[] {
  const words = toKey(query).split(" ").filter(Boolean).map((word) => ` ${word.length > 4 ? word.replace(/(es|s)$/, "") : word}`);
  const rank = ({ search }: (typeof exercises)[number]) =>
    [search.name, search.name + search.aliases, search.name + search.aliases + search.muscles]
      .findIndex((text) => words.every((word) => text.includes(word)));
  return exercises
    .map((exercise) => ({ exercise, rank: rank(exercise), share: exercise.muscles.find(({ label }) => label === muscle)?.share ?? 0 }))
    .filter((item) => item.rank >= 0 && (!muscle || item.share >= 0.5))
    .sort((a, b) => a.rank - b.rank || b.share - a.share)
    .map(({ exercise }) => exercise);
}
