import { getEmbedUrl, isYouTubeShortUrl } from "../lib/utils";
import type { Exercise } from "../types/fitness";
import { Sheet } from "./ui";

export function VideoSheet({ exercise, onClose }: { exercise: Exercise | null; onClose: () => void }) {
  const embed = getEmbedUrl(exercise?.videoUrl, { autoplay: true });
  return (
    <Sheet open={exercise != null} onClose={onClose} title={exercise?.name ?? ""}>
      {embed ? (
        <iframe
          title={`Vídeo: ${exercise?.name ?? ""}`}
          className={`video ${isYouTubeShortUrl(exercise?.videoUrl) ? "video--vertical" : ""}`}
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
