import { motion } from "motion/react";
import { Icon } from "./ui";
import type { IconName } from "./ui";

const pop = (delay: number) => ({
  initial: { opacity: 0, y: -26 },
  animate: { opacity: 1, y: 0 },
  transition: { type: "spring", stiffness: 260, damping: 17, delay } as const,
});

/** Anilha, kettlebell e halter: abertura e telas ainda vazias. */
export function GearArt() {
  return (
    <svg className="art" viewBox="0 0 320 190" aria-hidden>
      <ellipse cx="160" cy="176" rx="140" ry="8" fill="var(--shade)" />
      <motion.g {...pop(0)}>
        <circle cx="168" cy="96" r="80" fill="#c9481f" />
        <path d="M168 16a80 80 0 0 1 0 160 92 92 0 0 0 0-160Z" fill="#96310f" />
        <circle cx="168" cy="96" r="66" fill="none" stroke="var(--heat)" strokeWidth="5" />
        <circle cx="168" cy="96" r="36" fill="#96310f" />
        <circle cx="168" cy="96" r="23" fill="#d9d5c7" />
        <circle cx="168" cy="96" r="12" fill="var(--bg)" />
        <path d="M112 70a62 62 0 0 1 30-30" fill="none" stroke="#ffc3a6" strokeWidth="6" strokeLinecap="round" />
      </motion.g>
      <motion.g {...pop(0.12)}>
        <path d="M66 106c-13-26-9-44 18-44s31 18 18 44" fill="none" stroke="#93b832" strokeWidth="13" strokeLinecap="round" />
        <path d="M84 92c27 0 43 18 43 42 0 18-8 32-18 42H59c-10-10-18-24-18-42 0-24 16-42 43-42Z" fill="var(--accent)" />
        <path d="M104 97c15 6 23 20 23 37 0 18-8 32-18 42H93c14-18 24-48 11-79Z" fill="#93b832" />
        <path d="M54 128c2-10 8-17 17-20" fill="none" stroke="#efffc0" strokeWidth="6" strokeLinecap="round" />
        <text x="83" y="153" textAnchor="middle" fill="var(--on-accent)" fontSize="28" fontWeight="700" fontFamily="Barlow Condensed, sans-serif">16</text>
      </motion.g>
      <motion.g {...pop(0.24)}>
        <path d="M212 142h56v11h-56z" fill="#a9a595" />
        <path d="M212 142h56v4h-56z" fill="#f4f2ea" />
        <rect x="190" y="120" width="13" height="56" rx="5" fill="#8b8879" />
        <rect x="201" y="112" width="17" height="64" rx="6" fill="#f4f2ea" />
        <path d="M211 112h1a6 6 0 0 1 6 6v52a6 6 0 0 1-6 6h-1Z" fill="#a9a595" />
        <rect x="262" y="112" width="17" height="64" rx="6" fill="#f4f2ea" />
        <path d="M272 112h1a6 6 0 0 1 6 6v52a6 6 0 0 1-6 6h-1Z" fill="#a9a595" />
        <rect x="277" y="120" width="13" height="56" rx="5" fill="#8b8879" />
      </motion.g>
    </svg>
  );
}

/** Robô treinador: aparece onde a IA monta o plano. */
export function CoachArt() {
  return (
    <svg className="art" viewBox="0 0 320 190" aria-hidden>
      <ellipse cx="160" cy="180" rx="104" ry="7" fill="var(--shade)" />
      <g className="art__bob">
        <path d="M160 34V18" stroke="#a9a595" strokeWidth="5" strokeLinecap="round" />
        <circle className="art__blink" cx="160" cy="14" r="8" fill="var(--heat)" />
        <rect x="112" y="32" width="96" height="70" rx="26" fill="#f4f2ea" />
        <path d="M182 32a26 26 0 0 1 26 26v18a26 26 0 0 1-26 26h-10c18-12 24-44 10-70Z" fill="#c9c5b5" />
        <rect x="124" y="45" width="72" height="44" rx="18" fill="#161613" />
        <g className="art__eyes" fill="var(--accent)"><circle cx="146" cy="64" r="6.5" /><circle cx="174" cy="64" r="6.5" /></g>
        <path d="M151 77q9 6 18 0" fill="none" stroke="var(--accent)" strokeWidth="4" strokeLinecap="round" />
        <path d="M126 32c8-9 60-9 68 0l3 9h-74Z" fill="var(--heat)" />
        <path d="M150 102h20v10h-20z" fill="#8b8879" />
        <path d="M120 128c0-12 8-18 20-18h40c12 0 20 6 20 18l-6 38c-1 8-7 12-15 12h-38c-8 0-14-4-15-12Z" fill="#f4f2ea" />
        <path d="M180 110c12 0 20 6 20 18l-6 38c-1 8-7 12-15 12h-12c12-18 18-44 13-68Z" fill="#c9c5b5" />
        <path d="M147 146h26M147 138v16M173 138v16M142 142v8M178 142v8" stroke="#161613" strokeWidth="4.5" strokeLinecap="round" />
        <path d="M124 126c-18 4-28 14-32 30" fill="none" stroke="#a9a595" strokeWidth="13" strokeLinecap="round" />
        <g transform="rotate(-8 82 146)">
          <rect x="56" y="118" width="48" height="60" rx="7" fill="#8a4226" />
          <rect x="62" y="126" width="36" height="46" rx="3" fill="#f4f2ea" />
          <rect x="70" y="113" width="20" height="10" rx="4" fill="#d9d5c7" />
          <path d="m67 137 3 3 5-6M67 150l3 3 5-6" fill="none" stroke="#5f7d17" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M80 138h13M80 151h13M68 163h25" stroke="#a9a595" strokeWidth="3.5" strokeLinecap="round" />
        </g>
        <path d="M197 126c12 2 20 8 24 18" fill="none" stroke="#a9a595" strokeWidth="13" strokeLinecap="round" />
        <g className="art__curl">
          <path d="M221 144l18-34" stroke="#c9c5b5" strokeWidth="12" strokeLinecap="round" />
          <path d="M218 100h44" stroke="#a9a595" strokeWidth="7" strokeLinecap="round" />
          <rect x="210" y="82" width="13" height="36" rx="5" fill="var(--accent)" /><rect x="257" y="82" width="13" height="36" rx="5" fill="var(--accent)" />
          <rect x="203" y="89" width="8" height="22" rx="3.5" fill="#93b832" /><rect x="269" y="89" width="8" height="22" rx="3.5" fill="#93b832" />
        </g>
      </g>
    </svg>
  );
}

/** Prancheta de treino: há planos, falta escolher um. */
export function ClipboardArt() {
  return (
    <svg className="art" viewBox="0 0 320 190" aria-hidden>
      <ellipse cx="160" cy="180" rx="96" ry="7" fill="var(--shade)" />
      <motion.g {...pop(0)}>
        <rect x="104" y="22" width="112" height="154" rx="14" fill="#c9481f" />
        <path d="M200 22h2a14 14 0 0 1 14 14v126a14 14 0 0 1-14 14h-2Z" fill="#96310f" />
        <rect x="116" y="38" width="86" height="126" rx="6" fill="#f4f2ea" />
        <rect x="136" y="12" width="46" height="22" rx="8" fill="#a9a595" />
        {[62, 92, 122].map((y, index) => (
          <g key={y}>
            <rect x="126" y={y - 9} width="18" height="18" rx="5" fill={index < 2 ? "#93b832" : "#d9d5c7"} />
            {index < 2 && <path d={`m130.5 ${y} 3.5 3.5 6-7`} fill="none" stroke="#f4f2ea" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}
            <path d={`M152 ${y - 3}h40M152 ${y + 5}h24`} stroke="#a9a595" strokeWidth="4" strokeLinecap="round" />
          </g>
        ))}
        <path d="M128 148h62" stroke="#d9d5c7" strokeWidth="4" strokeLinecap="round" />
      </motion.g>
      <motion.g {...pop(0.15)}>
        <path d="M232 92h26v14c10 5 14 12 14 22v40a8 8 0 0 1-8 8h-38a8 8 0 0 1-8-8v-40c0-10 4-17 14-22Z" fill="var(--accent)" />
        <path d="M258 106c10 5 14 12 14 22v40a8 8 0 0 1-8 8h-12c8-20 12-46 6-70Z" fill="#93b832" />
        <rect x="228" y="78" width="34" height="18" rx="5" fill="#f4f2ea" />
        <path d="M218 132h54v18h-54z" fill="#1a1f08" />
      </motion.g>
    </svg>
  );
}

/** Uma barra por semana: cada dia treinado põe uma anilha de cada lado. */
export function WeekBarbell({ count, goal }: { count: number; goal: number }) {
  const total = Math.max(count, goal);
  const step = 16;
  return (
    <svg className="week-bar" viewBox="0 0 340 92" aria-hidden>
      <rect x="6" y="42" width="328" height="8" rx="4" fill="#8b8879" />
      <rect x="6" y="42" width="328" height="3" rx="1.5" fill="#d9d5c7" />
      <path d="M138 42h18v8h-18zM184 42h18v8h-18z" fill="#5d5a4e" />
      <rect x="121" y="33" width="8" height="26" rx="3" fill="#d9d5c7" />
      <rect x="211" y="33" width="8" height="26" rx="3" fill="#d9d5c7" />
      {Array.from({ length: total }, (_, index) => {
        const height = 84 - index * 7;
        const plate = (x: number, from: number) =>
          index < count ? (
            <motion.g key={x} initial={{ x: from, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 240, damping: 20, delay: 0.25 + index * 0.1 }}>
              <rect x={x} y={46 - height / 2} width="13" height={height} rx="4.5" fill="var(--accent)" />
              <rect x={x + 8.5} y={46 - height / 2} width="4.5" height={height} rx="2.2" fill="#93b832" />
            </motion.g>
          ) : (
            <rect key={x} x={x + 1} y={47 - height / 2} width="11" height={height - 2} rx="4" fill="var(--bg)" stroke="var(--line-strong)" strokeWidth="1.5" strokeDasharray="4 4" />
          );
        return <g key={index}>{plate(107 - index * step, -60)}{plate(220 + index * step, 60)}</g>;
      })}
    </svg>
  );
}

export function Flame({ size = 24, lit = true }: { size?: number; lit?: boolean }) {
  return (
    <svg className={`flame ${lit ? "is-lit" : ""}`} viewBox="0 0 24 28" width={size} height={size * 1.166} aria-hidden>
      <path className="flame__outer" d="M12.5 1c1 5 7.5 8.5 7.5 16a8 8 0 0 1-16 0c0-4 2-6 3.2-8.5C8.5 10 9 11 9.5 12.5 12 10 13 5.5 12.5 1Z" />
      <path className="flame__inner" d="M12.3 13c.7 3 3.7 4.3 3.7 7.5a4 4 0 0 1-8 0c0-2 1-3 1.7-4.2.6.7.9 1.2 1.2 2 1-1.5 1.5-3 1.4-5.3Z" />
    </svg>
  );
}

const CONFETTI = Array.from({ length: 26 }, (_, index) => {
  const angle = (index / 26) * Math.PI * 2;
  const reach = 92 + ((index * 37) % 54);
  return { x: Math.cos(angle) * reach * 1.25, y: Math.sin(angle) * reach * 0.7, rotate: (index * 83) % 360, color: ["var(--accent)", "var(--heat)", "#f4f2ea", "var(--warn)"][index % 4]! };
});

/** Fim do treino: a anilha gira até travar no "feito". */
export function DoneArt() {
  return (
    <div className="done-art" aria-hidden>
      {CONFETTI.map((piece, index) => (
        <motion.i
          key={index}
          style={{ background: piece.color }}
          initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
          animate={{ x: piece.x, y: [0, piece.y, piece.y + 26], rotate: piece.rotate, scale: 1, opacity: [1, 1, 0.75] }}
          transition={{ duration: 1.1, delay: 0.28, ease: "easeOut" }}
        />
      ))}
      <motion.svg viewBox="0 0 160 160" initial={{ scale: 0.2, rotate: -200 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 150, damping: 15 }}>
        <circle cx="80" cy="80" r="76" fill="var(--accent)" />
        <path d="M80 4a76 76 0 0 1 0 152 90 90 0 0 0 0-152Z" fill="#93b832" />
        <circle cx="80" cy="80" r="62" fill="none" stroke="#efffc0" strokeWidth="4" />
        <circle cx="80" cy="80" r="44" fill="var(--on-accent)" />
        <motion.path d="m60 82 14 14 27-30" fill="none" stroke="var(--accent)" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.45, duration: 0.35 }} />
      </motion.svg>
    </div>
  );
}

/** Lista vazia: um desenho pequeno e uma frase. */
export function EmptyNote({ icon, children }: { icon: IconName; children: string }) {
  return <div className="empty-note"><span><Icon name={icon} size={26} /></span><p className="muted">{children}</p></div>;
}
