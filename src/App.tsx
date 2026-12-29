import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { TrainingApp } from "./TrainingApp";
import { Spinner } from "./components/ui";
import { supabase } from "./lib/supabase";
import { getUserDisplayName } from "./lib/supabaseAppState";
import { AuthorizeScreen } from "./pages/AuthorizeScreen";
import { AuthScreen } from "./pages/AuthScreen";

/** O servidor de login manda para /autorizar?authorization_id=... quando uma IA pede acesso. */
const authorizationId = new URLSearchParams(window.location.search).get("authorization_id");

function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(supabase != null);
  const [notice, setNotice] = useState(
    supabase ? "" : "Faltam VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY na configuração.",
  );

  useEffect(() => {
    if (!supabase) return;
    supabase.auth
      .getSession()
      .then(({ data, error: sessionError }) => {
        if (sessionError) setNotice("Sua sessão expirou. Entre de novo.");
        setSession(data.session);
      })
      .finally(() => setIsLoading(false));
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setIsLoading(false);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const handleLogout = async () => {
    // Só este aparelho: a saída global também desconectaria as IAs.
    await supabase?.auth.signOut({ scope: "local" });
    setSession(null);
  };

  if (isLoading) return <div className="splash" role="status"><Spinner /><p>Abrindo</p></div>;

  if (!session?.user) return <AuthScreen notice={notice} connecting={authorizationId != null} />;
  if (authorizationId) return <AuthorizeScreen authorizationId={authorizationId} email={session.user.email ?? ""} />;

  return (
    <TrainingApp key={session.user.id} user={session.user} username={getUserDisplayName(session.user)} onLogout={handleLogout} />
  );
}

export default App;
