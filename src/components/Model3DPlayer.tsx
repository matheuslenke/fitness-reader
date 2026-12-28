import { useEffect, useRef, useState } from "react";
import { MODELS_URL } from "../lib/models3d";
import type { Model3D } from "../lib/models3d";
import { ExercisePlayer } from "../vendor/talktofit-player";
import type { Sex } from "../vendor/talktofit-player";
import { Spinner } from "./ui";

const BODY_KEY = "fitness-reader:model3d-body";

function readBody(): Sex {
  try {
    return localStorage.getItem(BODY_KEY) === "female" ? "female" : "male";
  } catch {
    return "male";
  }
}

export default function Model3DPlayer({ model, name }: { model: Model3D; name: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const playerRef = useRef<ExercisePlayer | null>(null);
  const [body, setBody] = useState<Sex>(readBody);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const [playing, setPlaying] = useState(true);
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
      playerRef.current ??= new ExercisePlayer(canvasRef.current!, { data: MODELS_URL, onMuscle: (index) => setMuscle(index) });
    } catch {
      setStatus("error");
      return;
    }
    playerRef.current
      .load(model.id, body, model.muscles.map(({ share }) => share))
      .then((shown) => { if (active && shown) setStatus("ready"); })
      .catch(() => { if (active) setStatus("error"); });
    return () => { active = false; };
  }, [model, body, attempt]);

  useEffect(() => () => {
    playerRef.current?.dispose();
    playerRef.current = null;
  }, []);

  useEffect(() => { playerRef.current?.select(muscle); }, [muscle]);
  useEffect(() => {
    playerRef.current?.compare(model.mistakes.find(({ id }) => id === mistakeId) ?? null);
  }, [model, mistakeId]);

  const togglePlaying = () => {
    if (playing) playerRef.current?.pause();
    else playerRef.current?.play();
    setPlaying(!playing);
  };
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

  return (
    <div className="model3d">
      <div className="model3d__stage">
        <canvas ref={canvasRef} role="img" aria-label={`Modelo 3D de ${name}. Arraste para girar.`} />
        {status === "loading" && <div className="model3d__status" role="status"><Spinner /><span>Carregando o modelo</span></div>}
        {status === "error" && (
          <div className="model3d__status" role="alert">
            <span>Não deu para abrir o modelo 3D.</span>
            <button type="button" className="btn btn--secondary" onClick={() => setAttempt(attempt + 1)}>Tentar de novo</button>
          </div>
        )}
      </div>
      {model.similar && <p className="muted">Não há modelo exato deste exercício. Este é o movimento mais parecido.</p>}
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
            {model.mistakes.map(({ id, label }) => (
              <button key={id} type="button" className="chip chip--mistake" aria-pressed={mistakeId === id} onClick={() => setMistakeId(mistakeId === id ? null : id)}>
                {label}
              </button>
            ))}
          </div>
          {mistakeId && <p className="muted">Mostrando o erro. Toque de novo para ver o jeito certo.</p>}
        </div>
      )}
    </div>
  );
}
