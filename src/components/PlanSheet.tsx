import { useState } from "react";
import type { FormEvent } from "react";
import { getEmbedUrl } from "../lib/utils";
import type { PlanTemplate } from "../types/fitness";
import { GroupPicker, Sheet } from "./ui";

type PlanSheetProps = {
  template: PlanTemplate;
  onClose: () => void;
  onSave: (template: PlanTemplate) => void;
};

export function PlanSheet({ template, onClose, onSave }: PlanSheetProps) {
  const [name, setName] = useState(template.name);
  const [group, setGroup] = useState(template.groups[0]?.group ?? "");
  const [videoUrls, setVideoUrls] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      template.groups.flatMap((item) => item.exercises.map((exercise) => [exercise.id, exercise.videoUrl ?? ""])),
    ),
  );
  const [error, setError] = useState("");

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return setError("Dê um nome ao plano.");
    for (const item of template.groups) {
      for (const exercise of item.exercises) {
        const url = (videoUrls[exercise.id] ?? "").trim();
        if (url && !getEmbedUrl(url)) {
          setGroup(item.group);
          return setError(`O link de “${exercise.name}” não é do YouTube nem do Vimeo.`);
        }
      }
    }
    onSave({
      ...template,
      name: name.trim(),
      groups: template.groups.map((item) => ({
        ...item,
        exercises: item.exercises.map((exercise) => ({
          ...exercise,
          videoUrl: (videoUrls[exercise.id] ?? "").trim(),
        })),
      })),
    });
  };

  return (
    <Sheet open onClose={onClose} title="Editar plano">
      <form onSubmit={handleSubmit} className="stack">
        <label className="field">
          <span>Nome</span>
          <input value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <p className="muted">Os vídeos valem também para os ciclos que usam este plano.</p>
        <GroupPicker groups={template.groups.map((item) => item.group)} value={group} onChange={setGroup} />
        {template.groups
          .find((item) => item.group === group)
          ?.exercises.map((exercise) => (
            <label key={exercise.id} className="field">
              <span>{exercise.name}</span>
              <input
                inputMode="url"
                placeholder="Link do YouTube ou Vimeo"
                value={videoUrls[exercise.id] ?? ""}
                onChange={(event) => setVideoUrls((current) => ({ ...current, [exercise.id]: event.target.value }))}
              />
            </label>
          ))}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button type="submit" className="btn btn--primary btn--block">Salvar plano</button>
      </form>
    </Sheet>
  );
}
