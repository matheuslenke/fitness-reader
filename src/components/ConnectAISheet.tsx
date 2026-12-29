import { useCallback, useEffect, useState } from "react";
import type { OAuthGrant } from "@supabase/supabase-js";
import { requireSupabase } from "../lib/supabase";
import { dateKey, formatShortDate } from "../lib/utils";
import { Sheet } from "./ui";

/** Endereço do servidor MCP para colar na IA e a lista das que têm acesso. */
export function ConnectAISheet({ onClose }: { onClose: () => void }) {
  const url = `${window.location.origin}/mcp`;
  const [isCopied, setIsCopied] = useState(false);
  const [grants, setGrants] = useState<OAuthGrant[]>([]);
  const [error, setError] = useState("");

  const loadGrants = useCallback(async () => {
    const { data, error: grantsError } = await requireSupabase().auth.oauth.listGrants();
    if (grantsError) setError("Não foi possível buscar as IAs conectadas.");
    else setGrants(data ?? []);
  }, []);
  useEffect(() => void loadGrants(), [loadGrants]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setIsCopied(true);
    } catch {
      setError("Não foi possível copiar. Selecione o endereço e copie.");
    }
  };

  const disconnect = async (clientId: string) => {
    setError("");
    const { error: revokeError } = await requireSupabase().auth.oauth.revokeGrant({ clientId });
    if (revokeError) return setError("Não foi possível desconectar agora. Tente de novo.");
    await loadGrants();
  };

  return (
    <Sheet open onClose={onClose} title="Conectar uma IA">
      <p className="muted">A IA monta sua série, ajusta exercícios e registra treinos direto na sua conta.</p>
      <div className="copy-field">
        <code>{url}</code>
        <button type="button" className="btn btn--primary" onClick={() => void copy()}>{isCopied ? "Copiado" : "Copiar"}</button>
      </div>
      <ol className="steps">
        <li>No Claude, abra <a className="link" href="https://claude.ai/customize/connectors" target="_blank" rel="noreferrer">Personalizar, Conectores</a> e adicione um conector personalizado com esse endereço. Outras IAs que aceitam MCP remoto também funcionam.</li>
        <li>Entre com sua conta deste app e toque em Permitir.</li>
        <li>Peça em uma conversa: “Monte uma série ABCD de hipertrofia para mim, 4 dias por semana, e comece o ciclo hoje”.</li>
      </ol>
      {error && <p className="form-error" role="alert">{error}</p>}
      {grants.length > 0 && (
        <div className="stack">
          <h3>Com acesso à sua conta</h3>
          {grants.map((grant) => (
            <div key={grant.client.id} className="setting">
              <div className="break">
                <strong>{grant.client.name || "App sem nome"}</strong>
                <p className="muted">Desde {formatShortDate(dateKey(new Date(grant.granted_at)))}</p>
              </div>
              <button type="button" className="btn btn--quiet" onClick={() => void disconnect(grant.client.id)}>Desconectar</button>
            </div>
          ))}
        </div>
      )}
    </Sheet>
  );
}
