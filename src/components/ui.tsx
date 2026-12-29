import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import { motion, useDragControls } from "motion/react";

/** line é o traço; fill é a parte preenchida, mais clara, que dá corpo ao ícone. */
const ICONS = {
  today: { fill: "M5.5 6h3v12h-3zM15.5 6h3v12h-3z", line: "M8.5 12h7M7 5.5a1.5 1.5 0 0 1 1.5 1.5v10a1.5 1.5 0 0 1-3 0V7A1.5 1.5 0 0 1 7 5.5ZM17 5.5A1.5 1.5 0 0 1 18.5 7v10a1.5 1.5 0 0 1-3 0V7A1.5 1.5 0 0 1 17 5.5ZM2.5 9.5v5M21.5 9.5v5" },
  calendar: { fill: "M4 10h16v7.5a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z", line: "M7 5.5h10a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-9a3 3 0 0 1 3-3ZM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4" },
  progress: { fill: "M4 20v-4l5-5 4 3 7-8v14z", line: "M4 20h16M4 15.5l5-5 4 3 6.5-7.5M15 5.5h5v5" },
  plans: { fill: "M8 5h8v3.5H8z", line: "M8 5H7a2 2 0 0 0-2 2v11.5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-1M9.5 3.5h5A1.5 1.5 0 0 1 16 5v2a1.5 1.5 0 0 1-1.5 1.5h-5A1.5 1.5 0 0 1 8 7V5a1.5 1.5 0 0 1 1.5-1.5ZM9 12.5h6M9 16.5h3.5" },
  back: { line: "m14.5 6-6 6 6 6" },
  next: { line: "m9.5 6 6 6-6 6" },
  check: { line: "m5 12.5 4.5 4.5L19 7.5" },
  close: { line: "M6 6l12 12M18 6 6 18" },
  plus: { line: "M12 5v14M5 12h14" },
  play: { fill: "M8 5.5v13l10.5-6.5z", line: "M8 5.5v13l10.5-6.5z" },
  search: { fill: "M10.5 5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11z", line: "M10.5 4.5a6 6 0 1 0 0 12 6 6 0 0 0 0-12ZM15 15l4.5 4.5" },
  pause: { fill: "M7 5.5h3.5v13H7zM13.5 5.5H17v13h-3.5z", line: "M7 5.5h3.5v13H7zM13.5 5.5H17v13h-3.5z" },
  edit: { fill: "M5 19l.8-3.8L13 8l3 3-7.2 7.2z", line: "M5 19l.8-3.8L16 5l3 3L8.8 18.2zM13.5 7.5l3 3" },
  timer: { fill: "M12 13V6.5a7 7 0 0 1 7 6.5z", line: "M12 20.5a7.25 7.25 0 1 0 0-14.5 7.25 7.25 0 0 0 0 14.5ZM12 13.25V9.5M9.5 3h5M18.5 6.5l1 1" },
  list: { fill: "M4 5h4v4H4zM4 15h4v4H4z", line: "M4 5h4v4H4zM4 15h4v4H4zM12 7h8M12 17h8" },
  skip: { fill: "M5 6v12l9-6z", line: "M5 6v12l9-6zM18.5 6v12" },
  trash: { fill: "M6.5 8h11l-.8 12h-9.4z", line: "M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 13h9.4l.8-13M10.5 11v5M13.5 11v5" },
  spark: { fill: "M11 4l2 6 6 2-6 2-2 6-2-6-6-2 6-2z", line: "M11 4l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 3v4M17 5h4" },
  download: { fill: "M4.5 15h15v5h-15z", line: "M12 4v10M8 10.5l4 4 4-4M4.5 15v3a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-3" },
  upload: { fill: "M4.5 15h15v5h-15z", line: "M12 14.5V4.5M8 8l4-4 4 4M4.5 15v3a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-3" },
  logout: { fill: "M5 4h7v16H5z", line: "M12 4H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5M10.5 12H20M16.5 8.5 20 12l-3.5 3.5" },
  target: { fill: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z", line: "M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17ZM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z" },
  scale: { fill: "M8 8a5.5 5.5 0 0 1 8 0l-2 3h-4z", line: "M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3ZM8 8.5a5.5 5.5 0 0 1 8 0L14 11.5h-4zM12 11.5l1-3" },
  camera: { fill: "M12 9.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z", line: "M8.5 6.5 10 4.5h4l1.5 2H18a2.5 2.5 0 0 1 2.5 2.5v8a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.5 17V9A2.5 2.5 0 0 1 6 6.5ZM12 9.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z" },
  weight: { fill: "M7 10h10l2.5 10h-15z", line: "M9.8 9.5a3.2 3.2 0 1 1 4.4 0M7 9.5h10L19.5 20h-15z" },
} as const satisfies Record<string, { line: string; fill?: string }>;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  const icon: { line: string; fill?: string } = ICONS[name];
  return (
    <svg
      className={`icon icon--${name}`}
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={name === "check" ? 2.8 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {icon.fill && <path className="icon__fill" d={icon.fill} />}
      <path className="icon__line" d={icon.line} pathLength={1} />
    </svg>
  );
}

const BLOCK = {
  hidden: { opacity: 0, y: 14 },
  shown: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 320, damping: 30 } },
} as const;

/** Corpo de uma tela: os blocos entram um após o outro. */
export function Page({ children }: { children: ReactNode }) {
  return (
    <motion.main className="page" initial="hidden" animate="shown" variants={{ shown: { transition: { staggerChildren: 0.06 } } }}>
      {children}
    </motion.main>
  );
}

export function Block({ children, className, label }: { children: ReactNode; className?: string; label?: string }) {
  return <motion.section className={className} aria-label={label} variants={BLOCK}>{children}</motion.section>;
}

/** Botão redondo de "feito": o traço se desenha e um anel abre ao marcar. */
export function CheckButton({ pressed, disabled, label, onClick, round }: { pressed: boolean; disabled: boolean; label: string; onClick: () => void; round?: boolean }) {
  const [burst, setBurst] = useState(0);
  return (
    <motion.button
      type="button"
      className={`check ${round ? "check--exercise" : ""}`}
      disabled={disabled}
      aria-pressed={pressed}
      aria-label={label}
      whileTap={{ scale: 0.86 }}
      onClick={() => {
        if (!pressed) setBurst(burst + 1);
        onClick();
      }}
    >
      {burst > 0 && pressed && <span key={burst} className="check__ring" aria-hidden />}
      <svg viewBox="0 0 24 24" width={24} height={24} fill="none" stroke="currentColor" strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <motion.path d={ICONS.check.line} initial={false} animate={{ pathLength: pressed ? 1 : 0, opacity: pressed ? 1 : 0 }} transition={{ duration: 0.22 }} />
      </svg>
    </motion.button>
  );
}

type SheetProps = {
  onClose: () => void;
  title: string;
  children: ReactNode;
};

/**
 * <dialog> nativo: prende o foco e fecha no Esc. Também fecha ao arrastar o topo
 * para baixo. Quem abre precisa envolver em <AnimatePresence> para a saída animar.
 */
export function Sheet({ onClose, title, children }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const controls = useDragControls();

  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);

  return (
    <motion.dialog
      ref={ref}
      className="sheet"
      aria-label={title}
      initial={{ backgroundColor: "rgba(10, 10, 8, 0)" }}
      animate={{ backgroundColor: "rgba(10, 10, 8, 0.72)" }}
      exit={{ backgroundColor: "rgba(10, 10, 8, 0)", pointerEvents: "none" }}
      transition={{ duration: 0.2 }}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <motion.div
        className="sheet__panel"
        initial={{ y: "100%", opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: "100%", opacity: 0, transition: { duration: 0.2, ease: "easeIn" } }}
        transition={{ type: "spring", stiffness: 380, damping: 36 }}
        drag="y"
        dragListener={false}
        dragControls={controls}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 1 }}
        onDragEnd={(_event, { offset, velocity }) => {
          if (offset.y > 120 || velocity.y > 600) onClose();
        }}
      >
        <header className="sheet__header" onPointerDown={(event) => controls.start(event)}>
          <h2>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fechar">
            <Icon name="close" />
          </button>
        </header>
        <div className="sheet__body">{children}</div>
      </motion.div>
    </motion.dialog>
  );
}

/** Um halter que levanta e desce enquanto algo carrega. */
export function Spinner() {
  return (
    <svg className="spinner" viewBox="0 0 48 24" width={48} height={24} aria-hidden>
      <path d="M14 10.5h20v3H14z" opacity=".6" />
      <rect x="9" y="2" width="6" height="20" rx="2.5" /><rect x="33" y="2" width="6" height="20" rx="2.5" />
      <rect x="4" y="6" width="4" height="12" rx="2" opacity=".6" /><rect x="40" y="6" width="4" height="12" rx="2" opacity=".6" />
    </svg>
  );
}

export function PageHeader({
  title,
  eyebrow,
  onBack,
  action,
}: {
  title: string;
  eyebrow?: string;
  onBack?: () => void;
  action?: ReactNode;
}) {
  return (
    <header className="page-header">
      {onBack && (
        <button type="button" className="icon-btn" onClick={onBack} aria-label="Voltar">
          <Icon name="back" />
        </button>
      )}
      <div className="page-header__text">
        {eyebrow && <p>{eyebrow}</p>}
        <h1>{title}</h1>
      </div>
      {action}
    </header>
  );
}

export function GroupPicker({
  groups,
  value,
  onChange,
  label = "Escolher treino",
}: {
  groups: string[];
  value: string;
  onChange: (group: string) => void;
  label?: string;
}) {
  const id = useId();
  return (
    <div className="group-picker" role="group" aria-label={label}>
      {groups.map((group) => (
        <button
          key={group}
          type="button"
          aria-pressed={group === value}
          aria-label={`Treino ${group}`}
          onClick={() => onChange(group)}
        >
          {group === value && <motion.span className="group-picker__thumb" layoutId={id} transition={{ type: "spring", stiffness: 480, damping: 36 }} />}
          <span>{group}</span>
        </button>
      ))}
    </div>
  );
}
