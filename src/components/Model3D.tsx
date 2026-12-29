import { Component, lazy, Suspense, useState } from "react";
import type { ReactNode } from "react";
import { findModel3D } from "../lib/models3d";
import type { Model3D as Model } from "../lib/models3d";
import { Icon, Spinner } from "./ui";

// O three.js só é baixado quando algum modelo aparece.
const Model3DPlayer = lazy(() => import("./Model3DPlayer"));

const HIDDEN_KEY = "fitness-reader:model3d-hidden";

function readHidden(): boolean {
  try {
    return localStorage.getItem(HIDDEN_KEY) === "1";
  } catch {
    return false;
  }
}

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

type Model3DProps = { model: Model; name: string; compact?: boolean; paused?: boolean; onHide?: () => void };

export function Model3D(props: Model3DProps) {
  return (
    <PlayerBoundary>
      <Suspense
        fallback={
          <div className={`model3d ${props.compact ? "model3d--compact" : ""}`}>
            <div className="model3d__stage"><div className="model3d__status" role="status"><Spinner /><span>Carregando o modelo</span></div></div>
          </div>
        }
      >
        <Model3DPlayer {...props} />
      </Suspense>
    </PlayerBoundary>
  );
}

/** O modelo dentro do exercício em andamento. Quem esconde não volta a baixá-lo nos próximos. */
export function InlineModel3D({ name, paused }: { name: string; paused: boolean }) {
  const [hidden, setHidden] = useState(readHidden);
  const model = findModel3D(name);
  if (!model) return null;

  const change = (next: boolean) => {
    setHidden(next);
    try {
      localStorage.setItem(HIDDEN_KEY, next ? "1" : "0");
    } catch {
      // Sem armazenamento, a escolha vale só para este exercício.
    }
  };

  if (hidden) {
    return <button type="button" className="btn btn--secondary" onClick={() => change(false)}><Icon name="play" size={18} /> Mostrar em 3D</button>;
  }
  return <Model3D model={model} name={name} compact paused={paused} onHide={() => change(true)} />;
}
