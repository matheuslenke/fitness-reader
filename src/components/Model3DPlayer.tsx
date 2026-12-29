import { useEffect, useRef, useState } from "react";
import { MODELS_URL } from "../lib/models3d";
import type { Model3D } from "../lib/models3d";
import { ExercisePlayer } from "../vendor/talktofit-player";
import type { Sex } from "../vendor/talktofit-player";
import { Icon, Spinner } from "./ui";

const BODY_KEY = "fitness-reader:model3d-body";

function readBody(): Sex {
  try {
    return localStorage.getItem(BODY_KEY) === "female" ? "female" : "male";
  } catch {
    return "male";
  }
}

type Model3DPlayerProps = {
  model: Model3D;
  name: string;
  /** Versão menor, para dentro do treino: a página rola com o dedo em cima dela. */
  compact?: boolean;
  /** Para o movimento enquanto outra coisa cobre o modelo. */
  paused?: boolean;
  onHide?: () => void;
};

export default function Model3DPlayer({ model, name, compact = false, paused = false, onHide }: Model3DPlayerProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const playerRef = useRef<ExercisePlayer | null>(null);
  const [body, setBody] = useState<Sex>(readBody);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const [playing, setPlaying] = useState(
    // No treino o movimento começa sozinho, então respeita quem prefere menos animação.
    () => !compact || !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [visible, setVisible] = useState(true);
  const [slow, setSlow] = useState(false);
  const [muscle, setMuscle] = useState(0);
  const [mistakeId, setMistakeId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setStatus("loading");
    setMuscle(0);
    setMistakeId(null);
    try {
      // Sem WebGL o construtor lança erro.
      playerRef.current ??= new ExercisePlayer(canvasRef.current!, {
        data: MODELS_URL,
        onMuscle: compact ? undefined : (index) => setMuscle(index),
      });
      // O player bloqueia a rolagem por toque; no treino, só o gesto horizontal gira o modelo.
      if (compact) canvasRef.current!.style.touchAction = "pan-y";
    } catch {
      setStatus("error");
      return;
    }
    playerRef.current
      .load(model.id, body, model.muscles.map(({ share }) => share))
      .then((shown) => { if (active && shown) setStatus("ready"); })
      .catch(() => { if (active) setStatus("error"); });
    return () => { active = false; };
  }, [model, body, attempt, compact]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    return () => {
      playerRef.current?.dispose();
      playerRef.current = null;
      // Um treino abre vários modelos, e o navegador limita quantos contextos WebGL ficam vivos.
      if (!canvas.isConnected) canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, []);

  // Fora da tela o modelo para, para poupar bateria.
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry!.isIntersecting));
    observer.observe(stageRef.current!);
    return () => observer.disconnect();
  }, []);

  // No treino, a roda do mouse rola a página em vez de aproximar o modelo.
  useEffect(() => {
    if (!compact) return;
    const stage = stageRef.current!;
    const keepScroll = (event: WheelEvent) => event.stopPropagation();
    stage.addEventListener("wheel", keepScroll, { capture: true, passive: true });
    return () => stage.removeEventListener("wheel", keepScroll, { capture: true });
  }, [compact]);

  // O corpo pode ter sido trocado na tela que cobria este modelo.
  useEffect(() => { if (!paused) setBody(readBody()); }, [paused]);

  const running = playing && visible && !paused;
  useEffect(() => {
    if (running) playerRef.current?.play();
    else playerRef.current?.pause();
  }, [running]);

  useEffect(() => { playerRef.current?.select(muscle); }, [muscle]);
  useEffect(() => {
    playerRef.current?.compare(model.mistakes.find(({ id }) => id === mistakeId) ?? null);
  }, [model, mistakeId]);

  const togglePlaying = () => setPlaying(!playing);
  const toggleSlow = () => {
    if (playerRef.current) playerRef.current.speed = slow ? 1 : 0.4;
    setSlow(!slow);
  };
  const changeBody = () => {
    const next = body === "male" ? "female" : "male";
    setBody(next);
    try {
      localStorage.setItem(BODY_KEY, next);
    } catch {
      // Sem armazenamento, a escolha vale só agora.
    }
  };

  const mistakes = model.mistakes.map(({ id, label }) => (
    <button key={id} type="button" className="chip chip--mistake" aria-pressed={mistakeId === id} onClick={() => setMistakeId(mistakeId === id ? null : id)}>
      {label}
    </button>
  ));

  return (
    <div className={`model3d ${compact ? "model3d--compact" : ""}`}>
      <div className="model3d__stage" ref={stageRef}>
        <canvas ref={canvasRef} role="img" aria-label={`Modelo 3D de ${name}. Arraste para girar.`} />
        {status === "loading" && <div className="model3d__status" role="status"><Spinner /><span>Carregando o modelo</span></div>}
        {status === "error" && (
          <div className="model3d__status" role="alert">
            <span>Não deu para abrir o modelo 3D.</span>
            <button type="button" className="btn btn--secondary" onClick={() => setAttempt(attempt + 1)}>Tentar de novo</button>
          </div>
        )}
        {compact && status === "ready" && (
          <div className="model3d__controls">
            <button type="button" aria-label={playing ? "Pausar o modelo" : "Continuar o modelo"} onClick={togglePlaying}><Icon name={playing ? "pause" : "play"} size={20} /></button>
            <button type="button" aria-pressed={slow} onClick={toggleSlow}>Câmera lenta</button>
          </div>
        )}
        {onHide && <button type="button" className="model3d__hide" aria-label="Esconder o modelo 3D" onClick={onHide}><Icon name="close" size={20} /></button>}
      </div>
      {model.similar && <p className="muted">Não há modelo exato deste exercício. Este é o movimento mais parecido.</p>}
      {compact ? model.mistakes.length > 0 && (
        <div className="model3d__avoid" role="group" aria-label="Erros comuns">
          <span>{mistakeId ? "Mostrando o erro. Toque de novo para ver o jeito certo." : "Evite (toque para ver o erro)"}</span>
          <div>{mistakes}</div>
        </div>
      ) : (
        <>
          <div className="btn-row">
            <button type="button" className="chip" onClick={togglePlaying}>{playing ? "Pausar" : "Continuar"}</button>
            <button type="button" className="chip" aria-pressed={slow} onClick={toggleSlow}>Câmera lenta</button>
            <button type="button" className="chip" onClick={changeBody}>{body === "male" ? "Ver corpo feminino" : "Ver corpo masculino"}</button>
          </div>
          <div className="model3d__group" role="group" aria-label="Músculos">
            <h3>Músculos</h3>
            <div className="btn-row">
              {model.muscles.map(({ label }, index) => (
                <button
                  key={label}
                  type="button"
                  className="chip"
                  aria-pressed={muscle === index + 1}
                  onClick={() => { setMistakeId(null); setMuscle(muscle === index + 1 ? 0 : index + 1); }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          {model.mistakes.length > 0 && (
            <div className="model3d__group" role="group" aria-label="Erros comuns">
              <h3>Erros comuns</h3>
              <div className="btn-row">
                {mistakes}
              </div>
              {mistakeId && <p className="muted">Mostrando o erro. Toque de novo para ver o jeito certo.</p>}
            </div>
          )}
        </>
      )}
    </div>
  );
}
