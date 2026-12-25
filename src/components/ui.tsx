import { useEffect, useRef } from "react";
import type { ReactNode } from "react";

const ICONS = {
  today: "M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11",
  calendar: "M4 6.5h16v14H4zM4 10.5h16M8 3.5v4M16 3.5v4M9 15.5l2 2 4-4",
  progress: "M4 19.5h16M5 15l4.5-5 3.5 3 6-7.5M15 5.5h4v4",
  plans: "M6 3.5h12v17H6zM9.5 8.5h5M9.5 12h5M9.5 15.5h3",
  back: "m14.5 6-6 6 6 6",
  next: "m9.5 6 6 6-6 6",
  down: "m6 9.5 6 6 6-6",
  check: "m5 12.5 4.5 4.5L19 7.5",
  close: "M6 6l12 12M18 6 6 18",
  plus: "M12 5v14M5 12h14",
  play: "M8 5.5v13l10.5-6.5z",
  edit: "M5 19l.8-3.8L16 5l3 3L8.8 18.2zM14 7l3 3",
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill={name === "play" ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={name === "check" ? 2.6 : 1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

type SheetProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
};

/** <dialog> nativo: prende o foco, fecha no Esc e devolve o foco ao fechar. */
export function Sheet({ open, onClose, title, children }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (open && !ref.current?.open) ref.current?.showModal();
  }, [open]);

  if (!open) return null;
  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="sheet__panel">
        <header className="sheet__header">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fechar">
            <Icon name="close" />
          </button>
        </header>
        <div className="sheet__body">{children}</div>
      </div>
    </dialog>
  );
}

export function Spinner() {
  return <span className="spinner" aria-hidden />;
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
          {group}
        </button>
      ))}
    </div>
  );
}
