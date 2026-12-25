import { useEffect, useState } from "react";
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

  const handleSignIn = async () => {
    if (!supabase) return;
    setError("");
    setIsSigningIn(true);
    const { error: signInError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin },
    });
    if (signInError) {
      setError("Não foi possível abrir o login do Google. Tente de novo.");
      setIsSigningIn(false);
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
        {error && <p className="form-error" role="alert">{error}</p>}
        <button type="button" className="btn btn--primary btn--big" onClick={() => void handleSignIn()} disabled={isSigningIn || !supabase}>
          {isSigningIn ? <Spinner /> : "Entrar com Google"}
        </button>
      </main>
    );
  }

  return (
    <TrainingApp key={session.user.id} user={session.user} username={getUserDisplayName(session.user)} onLogout={handleLogout} />
  );
}

export default App;
