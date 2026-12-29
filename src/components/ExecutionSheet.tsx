import { useState } from "react";
import { findModel3D } from "../lib/models3d";
import { getEmbedUrl, isYouTubeShortUrl } from "../lib/utils";
import type { Exercise } from "../types/fitness";
import { Model3D } from "./Model3D";
import { Sheet } from "./ui";

/** Basta o nome para mostrar um exercício que não está em nenhum plano. */
export type ExecutionTarget = Pick<Exercise, "name"> & Partial<Pick<Exercise, "videoUrl">>;

export function hasExecution(exercise: Exercise): boolean {
  return getEmbedUrl(exercise.videoUrl) !== "" || findModel3D(exercise.name) != null;
}

export function ExecutionSheet({ exercise, onClose }: { exercise: ExecutionTarget; onClose: () => void }) {
  const model = findModel3D(exercise.name);
  const embed = getEmbedUrl(exercise.videoUrl, { autoplay: true });
  const [view, setView] = useState<"model" | "video">(model ? "model" : "video");
  return (
    <Sheet onClose={onClose} title={exercise.name}>
      {model && embed && (
        <div className="segmented" role="group" aria-label="Como ver a execução">
          <button type="button" aria-pressed={view === "model"} onClick={() => setView("model")}>Modelo 3D</button>
          <button type="button" aria-pressed={view === "video"} onClick={() => setView("video")}>Vídeo</button>
        </div>
      )}
      {view === "model" && model ? (
        <Model3D model={model} name={exercise.name} />
      ) : embed ? (
        <iframe
          title={`Vídeo: ${exercise.name}`}
          className={`video ${isYouTubeShortUrl(exercise.videoUrl) ? "video--vertical" : ""}`}
          src={embed}
          allowFullScreen
          allow="autoplay; encrypted-media; picture-in-picture"
        />
      ) : (
        <p className="muted">Sem vídeo. Adicione um link em Planos → editar plano.</p>
      )}
    </Sheet>
  );
}
