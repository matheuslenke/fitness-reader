import { Component, lazy, Suspense, useState } from "react";
import type { ReactNode } from "react";
import { findModel3D } from "../lib/models3d";
import { getEmbedUrl, isYouTubeShortUrl } from "../lib/utils";
import type { Exercise } from "../types/fitness";
import { Sheet, Spinner } from "./ui";

// O three.js só é baixado quando alguém abre um modelo.
const Model3DPlayer = lazy(() => import("./Model3DPlayer"));

/** Sem rede, o import() do player falha; isso não pode derrubar o treino aberto. */
class PlayerBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed) return <p className="muted" role="alert">Não deu para abrir o modelo 3D. Confira a conexão e recarregue o app.</p>;
    return this.props.children;
  }
}

export function hasExecution(exercise: Exercise): boolean {
  return getEmbedUrl(exercise.videoUrl) !== "" || findModel3D(exercise.name) != null;
}

export function ExecutionSheet({ exercise, onClose }: { exercise: Exercise; onClose: () => void }) {
  const model = findModel3D(exercise.name);
  const embed = getEmbedUrl(exercise.videoUrl, { autoplay: true });
  const [view, setView] = useState<"model" | "video">(model ? "model" : "video");
  return (
    <Sheet open onClose={onClose} title={exercise.name}>
      {model && embed && (
        <div className="segmented" role="group" aria-label="Como ver a execução">
          <button type="button" aria-pressed={view === "model"} onClick={() => setView("model")}>Modelo 3D</button>
          <button type="button" aria-pressed={view === "video"} onClick={() => setView("video")}>Vídeo</button>
        </div>
      )}
      {view === "model" && model ? (
        <PlayerBoundary>
          <Suspense fallback={<div className="model3d__stage"><div className="model3d__status" role="status"><Spinner /><span>Carregando o modelo</span></div></div>}>
            <Model3DPlayer model={model} name={exercise.name} />
          </Suspense>
        </PlayerBoundary>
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
