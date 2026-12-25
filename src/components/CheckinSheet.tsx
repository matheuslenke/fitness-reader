import { useState } from "react";
import { getSeriesGroups } from "../lib/checkins";
import { formatLongDate } from "../lib/utils";
import type { Series } from "../types/fitness";
import { GroupPicker, Sheet } from "./ui";

type CheckinSheetProps = {
  day: string;
  series: Series[];
  suggestedGroup: string | null;
  onClose: () => void;
  onSave: (payload: { date: string; seriesId: string; group: string }) => void;
};

/** Marca um dia como treinado sem precisar acompanhar os exercícios. */
export function CheckinSheet({ day, series, suggestedGroup, onClose, onSave }: CheckinSheetProps) {
  // O ciclo que cobria o dia escolhido; na falta dele, o ativo.
  const initial =
    series.find((item) => item.status === "active" && item.startDate <= day) ??
    series.find((item) => item.startDate <= day && item.endDate >= day) ??
    series.find((item) => item.status === "active") ??
    null;
  const [seriesId, setSeriesId] = useState(initial?.id ?? "");
  const groups = getSeriesGroups(series.find((item) => item.id === seriesId) ?? null);
  const [group, setGroup] = useState(suggestedGroup ?? "");
  const selectedGroup = groups.includes(group) ? group : (groups[0] ?? "");

  return (
    <Sheet open onClose={onClose} title="Marcar check-in">
      <p className="muted">{formatLongDate(day)}</p>
      {series.length > 0 && (
        <label className="field">
          <span>Ciclo</span>
          <select value={seriesId} onChange={(event) => setSeriesId(event.target.value)}>
            <option value="">Treino avulso</option>
            {series.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
      )}
      {groups.length > 0 && (
        <div className="field">
          <span>Qual treino você fez?</span>
          <GroupPicker groups={groups} value={selectedGroup} onChange={setGroup} />
        </div>
      )}
      <button
        type="button"
        className="btn btn--primary btn--block"
        onClick={() => onSave({ date: day, seriesId, group: selectedGroup })}
      >
        Marcar como treinado
      </button>
    </Sheet>
  );
}
