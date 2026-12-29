import { useState, type FormEvent } from "react";
import type { AuthError } from "@supabase/supabase-js";
import { GearArt } from "../components/art";
import { Spinner } from "../components/ui";
import { supabase } from "../lib/supabase";

const MIN_PASSWORD_LENGTH = 8;

function describeError(error: AuthError): string {
  switch (error.code) {
    case "invalid_credentials":
      return "E-mail ou senha incorretos.";
    case "user_already_exists":
    case "email_exists":
      return "Já existe uma conta com esse e-mail. Entre com a sua senha.";
    case "weak_password":
      return `Use uma senha com pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`;
    case "email_address_invalid":
    case "validation_failed":
      return "Confira o e-mail digitado.";
    case "signup_disabled":
      return "O cadastro de contas novas está fechado.";
    case "over_request_rate_limit":
      return "Muitas tentativas seguidas. Espere alguns minutos e tente de novo.";
    default:
      return "Não foi possível continuar agora. Confira a internet e tente de novo.";
  }
}

type AuthScreenProps = {
  notice: string;
  /** Uma IA pediu acesso e a pessoa precisa entrar antes de autorizar. */
  connecting: boolean;
};

export function AuthScreen({ notice, connecting }: AuthScreenProps) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase) return;
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email")).trim();
    const password = String(form.get("password"));
    const name = String(form.get("name") ?? "").trim();
    if (isSignUp && !name) return setError("Diga como quer ser chamado.");
    setError("");
    setIsSending(true);
    // Com sucesso, o App recebe a sessão e troca de tela.
    const { error: authError } = isSignUp
      ? await supabase.auth.signUp({ email, password, options: { data: { full_name: name } } })
      : await supabase.auth.signInWithPassword({ email, password });
    setIsSending(false);
    if (authError) setError(describeError(authError));
  };

  return (
    <main className="splash">
      <GearArt />
      <h1>{isSignUp ? "Crie sua conta" : <>Seus treinos e <span className="nowrap">check-ins</span> em um só lugar</>}</h1>
      {connecting && <p className="muted">Entre na sua conta para conectar a IA.</p>}
      <form key={isSignUp ? "signup" : "signin"} className="stack login" onSubmit={(event) => void handleSubmit(event)}>
        {isSignUp && (
          <label className="field">
            <span>Nome</span>
            <input name="name" autoComplete="name" maxLength={80} required />
          </label>
        )}
        <label className="field">
          <span>E-mail</span>
          <input name="email" type="email" autoComplete="username" required />
        </label>
        <label className="field">
          <span>Senha{isSignUp && ` (mínimo de ${MIN_PASSWORD_LENGTH} caracteres)`}</span>
          <input
            name="password"
            type="password"
            autoComplete={isSignUp ? "new-password" : "current-password"}
            minLength={isSignUp ? MIN_PASSWORD_LENGTH : undefined}
            required
          />
        </label>
        {(error || notice) && <p className="form-error" role="alert">{error || notice}</p>}
        <button type="submit" className="btn btn--primary btn--big btn--block" disabled={isSending || !supabase}>
          {isSending ? <Spinner /> : isSignUp ? "Criar conta" : "Entrar"}
        </button>
      </form>
      <button
        type="button"
        className="btn btn--quiet"
        onClick={() => {
          setIsSignUp(!isSignUp);
          setError("");
        }}
      >
        {isSignUp ? "Já tenho conta" : "Criar uma conta"}
      </button>
    </main>
  );
}
