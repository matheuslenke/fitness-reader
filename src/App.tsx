import { useEffect, useState, type FormEvent } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { TrainingApp } from "./TrainingApp";
import { Spinner } from "./components/ui";
import { supabase } from "./lib/supabase";

function getUserDisplayName(user: User): string {
  const { full_name: fullName, name } = user.user_metadata as Record<string, unknown>;
  for (const candidate of [fullName, name]) {
    if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
  }
  return user.email ?? "Atleta";
}

function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(supabase != null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [error, setError] = useState(
    supabase ? "" : "Faltam VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY na configuração.",
  );

  useEffect(() => {
    if (!supabase) return;
    supabase.auth
      .getSession()
      .then(({ data, error: sessionError }) => {
        if (sessionError) setError("Sua sessão expirou. Entre de novo.");
        setSession(data.session);
      })
      .finally(() => setIsLoading(false));
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setIsLoading(false);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const handleSignIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase) return;
    const form = new FormData(event.currentTarget);
    setError("");
    setIsSigningIn(true);
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: String(form.get("email")).trim(),
      password: String(form.get("password")),
    });
    setIsSigningIn(false);
    if (signInError) {
      setError(
        signInError.code === "invalid_credentials"
          ? "E-mail ou senha incorretos."
          : "Não foi possível entrar agora. Confira a internet e tente de novo.",
      );
    }
  };

  const handleLogout = async () => {
    await supabase?.auth.signOut();
    setSession(null);
  };

  if (isLoading) return <div className="splash" role="status"><Spinner /><p>Abrindo</p></div>;

  if (!session?.user) {
    return (
      <main className="splash">
        <img src="/icon.svg" alt="" width={72} height={72} />
        <h1>Seus treinos e check-ins em um só lugar</h1>
        <form className="stack login" onSubmit={(event) => void handleSignIn(event)}>
          <label className="field">
            <span>E-mail</span>
            <input name="email" type="email" autoComplete="username" required />
          </label>
          <label className="field">
            <span>Senha</span>
            <input name="password" type="password" autoComplete="current-password" required />
          </label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button type="submit" className="btn btn--primary btn--big btn--block" disabled={isSigningIn || !supabase}>
            {isSigningIn ? <Spinner /> : "Entrar"}
          </button>
        </form>
      </main>
    );
  }

  return (
    <TrainingApp key={session.user.id} user={session.user} username={getUserDisplayName(session.user)} onLogout={handleLogout} />
  );
}

export default App;
