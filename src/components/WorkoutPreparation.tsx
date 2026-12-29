import { Icon } from "./ui";
import type { TrainingPreparation } from "../types/fitness";

export function WorkoutPreparation({ preparation }: { preparation: TrainingPreparation | undefined }) {
  if (!preparation) return null;
  return (
    <details className="disclosure">
      <summary><Icon name="list" /> Aquecimento e orientações <Icon name="next" size={18} /></summary>
      <ul>
        {preparation.movements.map((movement) => (
          <li key={movement.name}>
            <a href={movement.videoUrl} target="_blank" rel="noreferrer">{movement.name}</a>
            <span> · {movement.prescription}</span>
          </li>
        ))}
      </ul>
      {preparation.guidance?.map((guidance) => (
        <p key={guidance.title}>
          <strong>{guidance.title}:</strong> {guidance.text}
        </p>
      ))}
    </details>
  );
}
