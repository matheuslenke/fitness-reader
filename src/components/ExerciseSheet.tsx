import { useState } from "react";
import type { FormEvent } from "react";
import type { LoadHistory } from "../lib/checkins";
import { formatDate, formatKg, parseDecimal } from "../lib/utils";
import { LineChart } from "./LineChart";
import { Sheet } from "./ui";

type ExerciseSheetProps = {
  name: string;
  history: LoadHistory | null;
  onClose: () => void;
  /** Ausente quando o exercício não faz parte do ciclo atual. */
  onAddLoad?: (weight: number) => void;
};

export function ExerciseSheet({ name, history, onClose, onAddLoad }: ExerciseSheetProps) {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const points = history?.points ?? [];

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const weight = parseDecimal(draft);
    if (!weight) {
      setError("Digite a carga em kg, por exemplo 22,5.");
      return;
    }
    onAddLoad?.(weight);
    setDraft("");
    setError("");
  };

  return (
    <Sheet open onClose={onClose} title={name}>
      {points.length > 0 ? (
        <LineChart
          points={points.map(({ date, weight }) => ({ date, value: weight }))}
          unit="kg"
          label={`Carga em ${name}`}
        />
      ) : (
        <p className="muted">Nenhuma carga registrada ainda. Ela entra sozinha quando você preenche os kg no treino.</p>
      )}
      {onAddLoad && (
        <form onSubmit={handleSubmit} className="inline-form">
          <label className="field">
            <span>Registrar carga de hoje (kg)</span>
            <input inputMode="decimal" value={draft} onChange={(event) => setDraft(event.target.value)} aria-invalid={error !== ""} />
          </label>
          <button type="submit" className="btn btn--secondary">Salvar</button>
          {error && <p className="form-error" role="alert">{error}</p>}
        </form>
      )}
      {points.length > 0 && (
        <table className="history-table">
          <thead>
            <tr><th scope="col">Data</th><th scope="col">Carga</th></tr>
          </thead>
          <tbody>
            {[...points].reverse().map((point) => (
              <tr key={point.date}><td>{formatDate(point.date)}</td><td>{formatKg(point.weight)}</td></tr>
            ))}
          </tbody>
        </table>
      )}
    </Sheet>
  );
}
