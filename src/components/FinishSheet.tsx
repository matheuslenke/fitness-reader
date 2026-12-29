import { motion } from "motion/react";
import { countDoneExercises, getDurationMinutes, getSessionTotals } from "../lib/checkins";
import type { Session } from "../types/fitness";
import { DoneArt, Flame } from "./art";
import { Icon, Sheet } from "./ui";

const STAT = { hidden: { opacity: 0, y: 16, scale: 0.9 }, shown: { opacity: 1, y: 0, scale: 1 } };

/** Comemoração ao finalizar um treino, com o que foi feito nele. */
export function FinishSheet({ session, streak, onClose }: { session: Session; streak: number; onClose: () => void }) {
  const { sets, volume } = getSessionTotals(session);
  const minutes = getDurationMinutes(session);
  const exercises = countDoneExercises(session);
  return (
    <Sheet onClose={onClose} title={`Treino ${session.group} feito!`}>
      <DoneArt />
      <motion.div className="stats" initial="hidden" animate="shown" variants={{ shown: { transition: { staggerChildren: 0.08, delayChildren: 0.45 } } }}>
        <motion.p className="stat" variants={STAT}><Icon name="today" size={24} /><strong>{exercises}</strong><span>{exercises === 1 ? "exercício" : "exercícios"} em {sets} {sets === 1 ? "série" : "séries"}</span></motion.p>
        {volume > 0 && <motion.p className="stat" variants={STAT}><Icon name="weight" size={24} /><strong>{volume.toLocaleString("pt-BR")}</strong><span>kg levantados no total</span></motion.p>}
        {minutes != null && <motion.p className="stat" variants={STAT}><Icon name="timer" size={24} /><strong>{minutes}</strong><span>{minutes === 1 ? "minuto" : "minutos"} de treino</span></motion.p>}
        <motion.p className="stat stat--heat" variants={STAT}><Flame /><strong>{streak}</strong><span>{streak === 1 ? "semana seguida" : "semanas seguidas"}</span></motion.p>
      </motion.div>
      <button type="button" className="btn btn--primary btn--block btn--big" onClick={onClose}>Ver no calendário</button>
    </Sheet>
  );
}
