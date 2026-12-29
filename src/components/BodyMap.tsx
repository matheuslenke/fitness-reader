import { useId, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { rankMuscles } from "../lib/muscles";
import type { MuscleLoad } from "../lib/muscles";

type Side = "front" | "back";

/** Metade direita do corpo em um quadro de 100 × 216; a esquerda é o espelho. */
const SILHOUETTE =
  "M50 4C57 4 60 10 59.5 16 59 22 57 25 56 27L56.5 32C60 35 66 36 71 38 78 40 81.5 46 82 53 83 60 85 66 86 73 88 80 90 88 91 96 92.5 100 94 104 93 108 92 112 87 112 86 108 85 104 84 101 83 97 80 90 77 82 75.5 75 74.5 70 73.5 65 73 61 72 68 70.5 76 69.5 84 69 90 70 95 71 101 74 112 73.5 124 71 136 70 142 69.5 147 70 152 72 162 70 174 67 184 66.5 189 66.5 194 67 198 69 203 71 207 70 209 67 211 60 211 58 209 57 204 57.5 198 57 193 55 182 53.5 170 54.5 158 55 152 54.5 146 54 140 53 130 51.5 120 50.8 113L50 113Z";

const FOREARM = "M77.5 78C80 79.5 83 79 85 77 87.5 83 89 90 89.5 95.5L84.8 97C82 91 79 85 77.5 78Z";
const ABDUCTOR = "M69.8 99C72 106 73 113 72.4 120 71 114 69.6 108 67.8 102Z";

const MUSCLES: Record<Side, Record<string, string[]>> = {
  front: {
    "Trapézio": ["M56.8 32.5C60 35.5 65 36.5 69 38L58.5 39.5C56.5 38 55.5 35 55.5 31.5Z"],
    "Peito": ["M50.8 44C55 40.5 62 40 67 42 70 47 70 54 66.5 58 62 61.5 55 61 50.8 58.5Z"],
    "Ombro anterior": ["M68.8 41C73 41.5 75.3 45 75.5 49.5 75 53.5 73.8 56 72 58.5 71.8 52 70.8 46.5 68.8 41Z"],
    "Ombro lateral": ["M72.5 40C78 42 81 47 81 54 80 58 78.5 60 76.2 61 77.8 54 77.3 46 72.5 40Z"],
    "Bíceps": ["M73.8 60C76 62.5 79.3 62 81 59 83 64 84.3 70 84 75 82 77.3 78.8 77.3 77 75 75.2 70 73.9 65 73.8 60Z"],
    "Antebraço": [FOREARM],
    "Abdômen": [
      "M50.8 63H57.5C59 63 59.6 64 59.5 65.5L59 71H50.8Z",
      "M50.8 72.6H59L58.8 81H50.8Z",
      "M50.8 82.6H58.8L58.6 91H50.8Z",
      "M50.8 92.6H58.5C57.8 100 54 106 50.8 109.5Z",
    ],
    "Oblíquos": ["M61.3 63.5C65 62.5 68.5 60.5 71 57.5 71 66 69.8 75 68.3 84 67.8 88 67.8 91 67 95L60.4 91.5Z"],
    "Flexores do quadril": ["M60.2 93.5C63 96 66.5 97.5 69 98.5L66.5 105.5C62.5 103.5 58.5 104.5 54.5 108 58 103 59.8 98 60.2 93.5Z"],
    "Quadríceps": [
      "M67.8 105C72 113 72 125 69.4 136 68.4 140 67 142 65.3 142 63.6 130 62.8 118 65.6 108Z",
      "M63.8 109C61 118 61.6 130 63.4 141.5 60.5 143.5 57.8 141.5 56.8 137.5 57.6 127 57.4 117 59.4 109 60.8 107 62.4 107 63.8 109Z",
    ],
    "Adutores": ["M51.8 113C54 110.8 56 109.8 57.8 109 56.2 116 55.6 124 55 132 53.4 125 52.4 119 51.8 113Z"],
    "Abdutores": [ABDUCTOR],
    "Panturrilha": [
      "M67.8 154C70.5 162 69 173 66.4 182 64.8 174 65 163 67.8 154Z",
      "M57 156C55.8 166 56.4 175 58.6 184 60.6 175 60.4 164 57 156Z",
    ],
  },
  back: {
    "Trapézio": ["M50.8 28H55C56 33 61 36.5 68.5 38.8 62.5 41 59 45 57 52 55.4 59 53 65 50.8 69Z"],
    "Ombro posterior": ["M70.3 39.8C76.5 40.5 81 46 81 54 79.8 58 78 59.6 75.8 59.8 73.4 54.5 69 50.5 63.8 47.5 64.5 43.8 67 41 70.3 39.8Z"],
    "Meio das costas": ["M62.3 48.6C67 51.5 71.5 55 73.4 59 70 62.3 64 62 57.2 60 58 55 59.6 51.5 62.3 48.6Z"],
    "Dorsais": ["M56.6 61.8C63 64 69 64 72.6 61.8 72 69 70.5 77 68.4 84 62 82 56 77.5 52 71.5 54 68.5 55.6 65 56.6 61.8Z"],
    "Lombar": ["M50.8 72.5C55 79 60.5 83.5 67.8 86 67.6 89 67.6 92 67.4 95 61 92.8 55 94 50.8 97Z"],
    "Tríceps": ["M74.6 61.5C77.5 61.8 79.7 60.6 81.2 58 83.2 64 84.4 70 84 75 82 77.3 78.8 77.3 77 75 75.4 70.5 74.6 66 74.6 61.5Z"],
    "Antebraço": [FOREARM],
    "Glúteos": ["M50.8 99C56 95.5 63.5 95.5 68.5 98 71.8 105 72 111.5 69.6 116 63.5 120.5 55 119.5 50.8 114.5Z"],
    "Abdutores": [ABDUCTOR],
    "Posterior de coxa": [
      "M70.4 118.5C71.3 126 70.4 134 69 141 67.6 145 66 146.5 64.8 147 63.6 138 63.4 129 64 121.2Z",
      "M62.4 121.4C61.8 130 62.4 139 63.2 147 59.6 147 57.4 144 56.6 140 55.6 132 54.2 125 53 119Z",
    ],
    "Panturrilha": [
      "M69 152C71.8 161 70.4 170 67.4 177 64.8 176 64 168 64.6 153Z",
      "M63 153C63.4 163 63.4 172 62.4 179 57.6 175 55.8 165 56.8 154Z",
    ],
  },
};

export const MUSCLES_ON_MAP = new Set([...Object.keys(MUSCLES.front), ...Object.keys(MUSCLES.back)]);

/** Onde recortar o corpo para virar o ícone do músculo: lado, x, y e tamanho. */
const CROPS: Record<string, [Side, number, number, number]> = {
  "Peito": ["front", 26, 28, 48], "Ombro anterior": ["front", 54, 30, 38], "Ombro lateral": ["front", 54, 30, 38],
  "Ombro posterior": ["back", 54, 30, 38], "Trapézio": ["back", 26, 24, 48], "Meio das costas": ["back", 24, 34, 52],
  "Dorsais": ["back", 24, 46, 52], "Lombar": ["back", 26, 62, 48], "Bíceps": ["front", 57, 46, 40],
  "Tríceps": ["back", 57, 46, 40], "Antebraço": ["front", 60, 68, 40], "Abdômen": ["front", 26, 60, 48],
  "Oblíquos": ["front", 26, 54, 48], "Flexores do quadril": ["front", 26, 78, 48], "Quadríceps": ["front", 24, 98, 52],
  "Adutores": ["front", 24, 98, 52], "Abdutores": ["front", 24, 90, 52], "Glúteos": ["back", 24, 82, 52],
  "Posterior de coxa": ["back", 24, 108, 52], "Panturrilha": ["back", 24, 144, 52],
};

function getLevel(sets: number, max: number): 0 | 1 | 2 | 3 {
  const ratio = max > 0 ? sets / max : 0;
  return ratio >= 0.66 ? 3 : ratio >= 0.33 ? 2 : ratio >= 0.1 ? 1 : 0;
}

function BodyHalves({ side, load }: { side: Side; load: MuscleLoad }) {
  const id = useId();
  const max = Math.max(0, ...load.values());
  return (
    <>
      <g id={id}>
        <path className="body-map__skin" d={SILHOUETTE} />
        {Object.entries(MUSCLES[side]).map(([muscle, paths]) => (
          <path key={muscle} className={`body-map__muscle is-level-${getLevel(load.get(muscle) ?? 0, max)}`} d={paths.join("")} />
        ))}
      </g>
      <use href={`#${id}`} transform="translate(100 0) scale(-1 1)" />
    </>
  );
}

export function BodyMap({ side, load }: { side: Side; load: MuscleLoad }) {
  return (
    <svg className="body-map" viewBox="4 0 92 214" aria-hidden>
      <BodyHalves side={side} load={load} />
    </svg>
  );
}

/** O lado do corpo com mais trabalho; toque para virar. */
export function BodyFlip({ load }: { load: MuscleLoad }) {
  const total = (side: Side) => rankMuscles(load).reduce((sum, { muscle, sets }) => sum + (muscle in MUSCLES[side] ? sets : 0), 0);
  const [side, setSide] = useState<Side>(() => (total("back") > total("front") ? "back" : "front"));
  return (
    <button type="button" className="body-flip" onClick={() => setSide(side === "front" ? "back" : "front")} aria-label={`Músculos do treino, ${side === "front" ? "de frente. Ver de costas" : "de costas. Ver de frente"}`}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={side}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          exit={{ scaleX: 0 }}
          transition={{ duration: 0.14 }}
        >
          <BodyMap side={side} load={load} />
        </motion.span>
      </AnimatePresence>
      <span className="body-flip__label">{side === "front" ? "Frente" : "Costas"}</span>
    </button>
  );
}

/** Ícone de um exercício ou treino: o corpo recortado no músculo principal. */
export function MuscleIcon({ load }: { load: MuscleLoad }) {
  const main = rankMuscles(load).find(({ muscle }) => muscle in CROPS)?.muscle;
  const [side, x, y, size] = (main && CROPS[main]) || (["front", 14, 0, 72] as const);
  return (
    <span className="muscle-icon" aria-hidden>
      <svg viewBox={`${x} ${y} ${size} ${size}`}><BodyHalves side={side} load={load} /></svg>
    </span>
  );
}
