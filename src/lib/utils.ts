type EmbedOptions = {
  autoplay?: boolean;
  background?: boolean;
};

export const MAX_REPETITION_COUNT = 999;

export function getSuggestedRepetitionCount(
  repetitions: string,
  setIndex = 0,
): number {
  const prescriptions = repetitions.split(",");
  const prescription =
    prescriptions[Math.min(setIndex, prescriptions.length - 1)] ?? repetitions;
  const suggestedCountMatch = prescription.match(/\d+/);
  if (!suggestedCountMatch) return 0;

  return Math.min(MAX_REPETITION_COUNT, Number(suggestedCountMatch[0]));
}

function withPlaybackOptions(
  embedUrl: string,
  provider: "youtube" | "vimeo",
  options: EmbedOptions,
  videoId: string,
): string {
  if (options.background) {
    const query =
      provider === "youtube"
        ? new URLSearchParams({
            autoplay: "1",
            mute: "1",
            playsinline: "1",
            controls: "0",
            loop: "1",
            playlist: videoId,
            rel: "0",
            modestbranding: "1",
            disablekb: "1",
          })
        : new URLSearchParams({
            background: "1",
            autoplay: "1",
            muted: "1",
            playsinline: "1",
            loop: "1",
            controls: "0",
            autopause: "0",
          });
    return `${embedUrl}?${query.toString()}`;
  }

  if (!options.autoplay) return embedUrl;

  const query =
    provider === "youtube"
      ? "autoplay=1&mute=1&playsinline=1&rel=0"
      : "autoplay=1&muted=1&playsinline=1";
  return `${embedUrl}?${query}`;
}

export function isYouTubeShortUrl(url: string | null | undefined): boolean {
  if (!url) return false;

  try {
    const parsedUrl = new URL(url);
    const hostname = parsedUrl.hostname.replace(/^www\./, "");
    return (
      (hostname === "youtube.com" || hostname === "m.youtube.com") &&
      parsedUrl.pathname.startsWith("/shorts/")
    );
  } catch {
    return false;
  }
}

export function getEmbedUrl(
  url: string | null | undefined,
  options: EmbedOptions = {},
): string {
  if (!url) return "";
  try {
    const parsedUrl = new URL(url);
    const hostname = parsedUrl.hostname.replace(/^www\./, "");

    if (hostname === "vimeo.com") {
      const id = parsedUrl.pathname.split("/").filter(Boolean)[0] ?? "";
      return id
        ? withPlaybackOptions(
            `https://player.vimeo.com/video/${id}`,
            "vimeo",
            options,
            id,
          )
        : "";
    }

    if (hostname === "youtu.be") {
      const id = parsedUrl.pathname.split("/").filter(Boolean)[0] ?? "";
      return id
        ? withPlaybackOptions(
            `https://www.youtube.com/embed/${id}`,
            "youtube",
            options,
            id,
          )
        : "";
    }

    if (hostname === "youtube.com" || hostname === "m.youtube.com") {
      if (
        parsedUrl.pathname.startsWith("/shorts/") ||
        parsedUrl.pathname.startsWith("/embed/")
      ) {
        const id = parsedUrl.pathname.split("/").filter(Boolean)[1] ?? "";
        return id
          ? withPlaybackOptions(
              `https://www.youtube.com/embed/${id}`,
              "youtube",
              options,
              id,
            )
          : "";
      }

      const id = parsedUrl.searchParams.get("v");
      return id
        ? withPlaybackOptions(
            `https://www.youtube.com/embed/${id}`,
            "youtube",
            options,
            id,
          )
        : "";
    }
  } catch {
    // ignore
  }
  return "";
}

export function formatDate(str: string | undefined): string {
  if (!str) return "";
  const parts = str.split("-");
  const d = parts[2];
  const m = parts[1];
  const y = parts[0];
  return `${d ?? ""}/${m ?? ""}/${y ?? ""}`;
}

export function daysBetween(start: string, end: string): number {
  if (!start || !end) return 0;
  const a = new Date(start).getTime();
  const b = new Date(end).getTime();
  return Math.max(0, Math.round((b - a) / (24 * 60 * 60 * 1000)));
}

export function generateId(): string {
  return "s-" + Date.now() + "-" + Math.random().toString(36).slice(2, 9);
}

/** Data de calendário no fuso do aparelho (toISOString usaria UTC e viraria o dia às 21h). */
export function dateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function todayStr(): string {
  return dateKey(new Date());
}

export function nowIso(): string {
  return new Date().toISOString();
}

/** "2026-11-28" → "28 nov"; inclui o ano quando não é o atual. */
export function formatShortDate(key: string): string {
  const date = new Date(`${key}T12:00:00`);
  const isCurrentYear = date.getFullYear() === new Date().getFullYear();
  return date
    .toLocaleDateString("pt-BR", {
      day: "numeric",
      month: "short",
      ...(isCurrentYear ? {} : { year: "2-digit" }),
    })
    .replace(/ de /g, " ")
    .replace(".", "");
}

/** "2026-11-28" → "sábado, 28 de novembro". */
export function formatLongDate(key: string): string {
  return new Date(`${key}T12:00:00`).toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

/** "2026-11" → "novembro de 2026". */
export function formatMonth(monthKey: string): string {
  return new Date(`${monthKey}-15T12:00:00`).toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
  });
}

export function formatKg(weight: number): string {
  return `${String(weight).replace(".", ",")} kg`;
}

/** Vazio → null; número inválido ou negativo → undefined. */
export function parseDecimal(value: string): number | null | undefined {
  const normalized = value.trim().replace(",", ".");
  if (normalized === "") return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
}

export function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}
