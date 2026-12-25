import { useState } from "react";
import type { FormEvent } from "react";
import { addDays } from "../lib/checkins";
import { todayStr } from "../lib/utils";
import type { PlanTemplate, Series, SeriesStatus } from "../types/fitness";
import { Sheet } from "./ui";

export type CyclePayload = {
  name: string;
  startDate: string;
  endDate: string;
  status: SeriesStatus;
  templateId?: string;
};

type CycleSheetProps = {
  series: Series | null;
  activeSeries: Series | null;
  templates: PlanTemplate[];
  defaultTemplateId?: string;
  onClose: () => void;
  onSave: (payload: CyclePayload) => void;
  onDelete: (series: Series) => void;
};

const DEFAULT_CYCLE_DAYS = 42;

export function CycleSheet({ series, activeSeries, templates, defaultTemplateId, onClose, onSave, onDelete }: CycleSheetProps) {
  const initialTemplateId = series ? (series.templateId ?? "") : (defaultTemplateId ?? templates.at(-1)?.id ?? "");
  const templateName = (id: string) => templates.find((template) => template.id === id)?.name ?? "";
  const [templateId, setTemplateId] = useState(initialTemplateId);
  const [name, setName] = useState(series?.name ?? templateName(initialTemplateId));
  const [startDate, setStartDate] = useState(series?.startDate ?? todayStr());
  const [endDate, setEndDate] = useState(series?.endDate ?? addDays(todayStr(), DEFAULT_CYCLE_DAYS));
  const [status, setStatus] = useState<SeriesStatus>(series?.status ?? "active");
  const [error, setError] = useState("");
  const replaced = status === "active" && activeSeries && activeSeries.id !== series?.id ? activeSeries : null;
  const changesPlan = series != null && templateId !== (series.templateId ?? "");

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return setError("Dê um nome ao ciclo.");
    if (!startDate || !endDate) return setError("Preencha as duas datas.");
    if (endDate < startDate) return setError("O fim precisa ser depois do início.");
    onSave({ name: name.trim(), startDate, endDate, status, templateId: templateId || undefined });
  };

  return (
    <Sheet open onClose={onClose} title={series ? "Editar ciclo" : "Novo ciclo"}>
      <form onSubmit={handleSubmit} className="stack">
        <label className="field">
          <span>Plano</span>
          <select
            value={templateId}
            onChange={(event) => {
              if (!series && name === templateName(templateId)) setName(templateName(event.target.value));
              setTemplateId(event.target.value);
            }}
          >
            {(series != null && !series.templateId) && <option value="">Sem plano vinculado</option>}
            {templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
          </select>
        </label>
        {changesPlan && <p className="note">Os exercícios deste ciclo serão trocados pelos do novo plano.</p>}
        <label className="field">
          <span>Nome</span>
          <input value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <div className="field-row">
          <label className="field">
            <span>Início</span>
            <input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
          </label>
          <label className="field">
            <span>Fim</span>
            <input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
          </label>
        </div>
        {series && (
          <label className="field">
            <span>Situação</span>
            <select value={status} onChange={(event) => setStatus(event.target.value as SeriesStatus)}>
              <option value="active">Ativo</option>
              <option value="completed">Concluído</option>
              <option value="archived">Arquivado</option>
            </select>
          </label>
        )}
        {replaced && <p className="note">“{replaced.name}” será concluído, porque só um ciclo fica ativo por vez.</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button type="submit" className="btn btn--primary btn--block">{series ? "Salvar ciclo" : "Começar ciclo"}</button>
        {series && (
          <button type="button" className="btn btn--danger btn--block" onClick={() => onDelete(series)}>Excluir ciclo</button>
        )}
      </form>
    </Sheet>
  );
}
