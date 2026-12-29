import { useEffect, useRef, useState } from "react";
import { Icon } from "./ui";

export type Rest = { endsAt: number; total: number };

let audio: AudioContext | null = null;

/** O navegador só libera som após um toque; chame ao concluir a série. */
export function unlockSound(): void {
  try {
    audio ??= new AudioContext();
    void audio.resume();
  } catch {
    audio = null;
  }
}

function notify(): void {
  navigator.vibrate?.([160, 90, 160]);
  if (!audio) return;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.frequency.value = 880;
  gain.gain.setValueAtTime(0.25, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.5);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start();
  oscillator.stop(audio.currentTime + 0.5);
}

export function RestBar({ rest, onChange }: { rest: Rest; onChange: (rest: Rest | null) => void }) {
  const [now, setNow] = useState(Date.now());
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const tick = () => {
      setNow(Date.now());
      if (Date.now() < rest.endsAt) return;
      window.clearInterval(interval);
      notify();
      onChangeRef.current(null);
    };
    const interval = window.setInterval(tick, 250);
    return () => window.clearInterval(interval);
  }, [rest.endsAt]);

  const remaining = Math.max(0, Math.ceil((rest.endsAt - now) / 1000));
  const adjust = (seconds: number) =>
    onChange({
      endsAt: Math.max(Date.now(), rest.endsAt + seconds * 1000),
      total: Math.max(1, rest.total + seconds),
    });

  return (
    <div className={`rest ${remaining <= 5 ? "is-ending" : ""}`} role="timer" aria-label={`Descanso: ${remaining} segundos`}>
      <span className="rest__fill" style={{ transform: `scaleX(${Math.min(1, remaining / rest.total)})` }} aria-hidden />
      <span className="rest__label"><Icon name="timer" /> Descanso</span>
      <strong>
        {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, "0")}
      </strong>
      <button type="button" onClick={() => adjust(-15)} aria-label="Menos 15 segundos">−15</button>
      <button type="button" onClick={() => adjust(15)} aria-label="Mais 15 segundos">+15</button>
      <button type="button" onClick={() => onChange(null)} aria-label="Pular descanso">
        <Icon name="close" size={18} />
      </button>
    </div>
  );
}
