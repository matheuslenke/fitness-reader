import { useState } from "react";
import type { FormEvent } from "react";
import { parseDecimal, todayStr } from "../lib/utils";
import { Sheet, Spinner } from "./ui";

export function MetricsSheet({
  initialWeight,
  onClose,
  onSave,
}: {
  initialWeight: number | null;
  onClose: () => void;
  onSave: (weight: number, bodyFat: number | null) => void;
}) {
  const [weight, setWeight] = useState(initialWeight != null ? String(initialWeight).replace(".", ",") : "");
  const [bodyFat, setBodyFat] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const parsedWeight = parseDecimal(weight);
    const parsedFat = parseDecimal(bodyFat);
    if (!parsedWeight) return setError("Digite seu peso em kg, por exemplo 78,5.");
    if (parsedFat === undefined || (parsedFat ?? 0) > 100) return setError("A gordura vai de 0 a 100%, ou deixe em branco.");
    onSave(parsedWeight, parsedFat);
  };

  return (
    <Sheet open onClose={onClose} title="Registrar peso">
      <form onSubmit={handleSubmit} className="stack">
        <div className="field-row">
          <label className="field">
            <span>Peso (kg)</span>
            <input inputMode="decimal" value={weight} onChange={(event) => setWeight(event.target.value)} />
          </label>
          <label className="field">
            <span>Gordura (%), opcional</span>
            <input inputMode="decimal" value={bodyFat} onChange={(event) => setBodyFat(event.target.value)} />
          </label>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button type="submit" className="btn btn--primary btn--block">Salvar peso</button>
      </form>
    </Sheet>
  );
}

const MAX_PHOTO_SIDE = 1280;

/** As fotos vão dentro do registro do usuário: reduzir evita regravar megabytes a cada série. */
async function shrinkPhoto(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, MAX_PHOTO_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);
    canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.8);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function PhotoSheet({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: (photo: { date: string; note: string; src: string }) => void;
}) {
  const [date, setDate] = useState(todayStr());
  const [note, setNote] = useState("");
  const [src, setSrc] = useState("");
  const [error, setError] = useState("");
  const [isReading, setIsReading] = useState(false);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setIsReading(true);
    setError("");
    try {
      setSrc(await shrinkPhoto(file));
    } catch {
      setError("Não foi possível abrir essa imagem. Tente outra em JPG ou PNG.");
    } finally {
      setIsReading(false);
    }
  };

  return (
    <Sheet open onClose={onClose} title="Nova foto">
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          if (!src) setError("Escolha uma foto.");
          else onSave({ date, note: note.trim(), src });
        }}
      >
        <label className="field">
          <span>Foto</span>
          <input type="file" accept="image/*" onChange={(event) => void handleFile(event.target.files?.[0])} />
        </label>
        {isReading && <Spinner />}
        {src && <img className="photo-preview" src={src} alt="Prévia da foto" />}
        <label className="field">
          <span>Data</span>
          <input type="date" required value={date} onChange={(event) => setDate(event.target.value)} />
        </label>
        <label className="field">
          <span>Nota, opcional</span>
          <input value={note} onChange={(event) => setNote(event.target.value)} />
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button type="submit" className="btn btn--primary btn--block" disabled={isReading}>Salvar foto</button>
      </form>
    </Sheet>
  );
}
