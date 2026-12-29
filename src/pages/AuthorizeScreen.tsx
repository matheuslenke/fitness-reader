import { useEffect, useRef, useState } from "react";
import type { OAuthAuthorizationDetails } from "@supabase/supabase-js";
import { Spinner } from "../components/ui";
import { requireSupabase } from "../lib/supabase";

/** Para onde o acesso vai: o nome do app é escolhido por ele mesmo, o endereço não. */
function describeDestination(redirectUri: string): string {
  const url = new URL(redirectUri);
  if (["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) return "um programa neste computador";
  return url.protocol === "https:" ? url.host : `${url.protocol}//${url.host}`;
}

/** Tela de consentimento do OAuth: a pessoa decide se a IA pode usar a conta. */
export function AuthorizeScreen({ authorizationId, email }: { authorizationId: string; email: string }) {
  const [details, setDetails] = useState<OAuthAuthorizationDetails | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState("");
  const requested = useRef(false);

  useEffect(() => {
    // Uma vez só: quem já autorizou recebe um código de uso único.
    if (requested.current) return;
    requested.current = true;
    void requireSupabase()
      .auth.oauth.getAuthorizationDetails(authorizationId)
      .then(({ data, error: detailsError }) => {
        if (detailsError || !data) setError("Este pedido de acesso expirou ou já foi usado. Conecte de novo pela sua IA.");
        else if ("redirect_url" in data) window.location.replace(data.redirect_url);
        else setDetails(data);
      });
  }, [authorizationId]);

  const decide = async (approve: boolean) => {
    setIsSending(true);
    setError("");
    const { oauth } = requireSupabase().auth;
    const options = { skipBrowserRedirect: true };
    const { data, error: decisionError } = approve
      ? await oauth.approveAuthorization(authorizationId, options)
      : await oauth.denyAuthorization(authorizationId, options);
    if (decisionError || !data) {
      setIsSending(false);
      setError("Não foi possível responder ao pedido. Conecte de novo pela sua IA.");
      return;
    }
    window.location.replace(data.redirect_url);
  };

  if (!details) {
    return (
      <main className="splash">
        {error ? (
          <>
            <h1>Não deu para conectar</h1>
            <p className="muted">{error}</p>
            <a className="btn btn--secondary" href="/">Ir para o app</a>
          </>
        ) : (
          <div role="status"><Spinner /></div>
        )}
      </main>
    );
  }

  return (
    <main className="splash">
      <img src="/icon.svg" alt="" width={72} height={72} />
      <h1 className="break">Conectar {details.client.name || "este app"}?</h1>
      <p>
        Ele poderá ver e alterar seus planos, ciclos, treinos, cargas, peso e meta. Não verá sua senha.
      </p>
      <p className="muted break">
        Conta: {email}. O acesso vai para <strong>{describeDestination(details.redirect_uri)}</strong>. Só continue se foi você que pediu.
      </p>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button type="button" className="btn btn--primary btn--big" disabled={isSending} onClick={() => void decide(true)}>
        {isSending ? <Spinner /> : "Permitir"}
      </button>
      <button type="button" className="btn btn--quiet" disabled={isSending} onClick={() => void decide(false)}>Cancelar</button>
    </main>
  );
}
