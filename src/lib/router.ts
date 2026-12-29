import { useEffect, useState } from "react";

export type Route =
  | { page: "today" }
  | { page: "calendar"; day?: string }
  | { page: "progress" }
  | { page: "plans" }
  | { page: "exercises" }
  | { page: "workout"; seriesId: string; group: string }
  | { page: "session"; sessionId: string };

export function toHash(route: Route): string {
  switch (route.page) {
    case "today":
      return "#/hoje";
    case "calendar":
      return route.day ? `#/calendario/${route.day}` : "#/calendario";
    case "progress":
      return "#/evolucao";
    case "plans":
      return "#/planos";
    case "exercises":
      return "#/exercicios";
    case "workout":
      return `#/treino/${encodeURIComponent(route.seriesId)}/${encodeURIComponent(route.group)}`;
    case "session":
      return `#/sessao/${encodeURIComponent(route.sessionId)}`;
  }
}

/** Hash desconhecido (ex.: retorno do login) cai em Hoje, sem reescrever a URL. */
export function parseHash(hash: string): Route {
  let parts: string[];
  try {
    parts = hash.replace(/^#\/?/, "").split("/").map(decodeURIComponent);
  } catch {
    return { page: "today" };
  }
  const [page, first, second] = parts;
  if (page === "calendario") {
    return /^\d{4}-\d{2}-\d{2}$/.test(first ?? "")
      ? { page: "calendar", day: first }
      : { page: "calendar" };
  }
  if (page === "evolucao") return { page: "progress" };
  if (page === "planos") return { page: "plans" };
  if (page === "exercicios") return { page: "exercises" };
  if (page === "treino" && first && second) {
    return { page: "workout", seriesId: first, group: second };
  }
  if (page === "sessao" && first) return { page: "session", sessionId: first };
  return { page: "today" };
}

export function navigate(route: Route, options: { replace?: boolean } = {}): void {
  const hash = toHash(route);
  if (options.replace) window.location.replace(hash);
  else window.location.hash = hash;
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(window.location.hash));
  useEffect(() => {
    const handleChange = () => {
      setRoute(parseHash(window.location.hash));
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", handleChange);
    return () => window.removeEventListener("hashchange", handleChange);
  }, []);
  return route;
}
