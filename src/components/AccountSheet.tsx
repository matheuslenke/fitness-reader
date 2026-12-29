import { MODELS_URL } from "../lib/models3d";
import { Icon, Sheet } from "./ui";

type AccountSheetProps = {
  username: string;
  weeklyGoal: number;
  onChangeGoal: (goal: number) => void;
  onConnectAI: () => void;
  onExport: () => void;
  onImport: (file: File) => void;
  onLogout: () => void;
  onClose: () => void;
};

export function AccountSheet({ username, weeklyGoal, onChangeGoal, onConnectAI, onExport, onImport, onLogout, onClose }: AccountSheetProps) {
  return (
    <Sheet onClose={onClose} title={username}>
      <div className="stack">
        <div className="setting">
          <span className="letter" aria-hidden><Icon name="target" /></span>
          <div className="setting__text">
            <strong>Meta semanal</strong>
            <p className="muted">Quantos dias você quer treinar</p>
          </div>
          <div className="stepper">
            <button type="button" aria-label="Diminuir meta" disabled={weeklyGoal <= 1} onClick={() => onChangeGoal(weeklyGoal - 1)}>−</button>
            <output aria-live="polite">{weeklyGoal}</output>
            <button type="button" aria-label="Aumentar meta" disabled={weeklyGoal >= 7} onClick={() => onChangeGoal(weeklyGoal + 1)}>
              <Icon name="plus" size={18} />
            </button>
          </div>
        </div>
        <button type="button" className="btn btn--secondary btn--block" onClick={onConnectAI}><Icon name="spark" size={20} /> Conectar uma IA</button>
        <button type="button" className="btn btn--secondary btn--block" onClick={onExport}><Icon name="download" size={20} /> Exportar meus dados</button>
        <label className="btn btn--secondary btn--block">
          <Icon name="upload" size={20} /> Importar dados ou plano
          <input
            type="file"
            accept=".json,application/json"
            className="visually-hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) onImport(file);
              event.target.value = "";
            }}
          />
        </label>
        <button type="button" className="btn btn--danger btn--block" onClick={onLogout}><Icon name="logout" size={20} /> Sair da conta</button>
        <p className="muted">
          Modelos 3D: <a className="link" href={`${MODELS_URL}/LICENSE.txt`} target="_blank" rel="noreferrer">TalktoFit 3D Exercises</a> e{" "}
          <a className="link" href={`${MODELS_URL}/equipment/gym3d-LICENSE.txt`} target="_blank" rel="noreferrer">gym3d</a>, licença MIT.
        </p>
      </div>
    </Sheet>
  );
}
