import { useCallback, useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import type { AppSnapshot } from "../types/fitness";
import { mergeSnapshots, sameJson } from "./merge";
import { requireSupabase } from "./supabase";
import { readSupabaseAppState, writeSupabaseAppState } from "./supabaseAppState";
import type { RemoteState } from "./supabaseAppState";

const SYNC_DELAY_MS = 500;
const RETRY_DELAY_MS = 10_000;

/** Edições ainda não enviadas e a versão do servidor em que se basearam. */
type PendingEdits = { snapshot: AppSnapshot; baseUpdatedAt: string };

export type SnapshotState =
  | { phase: "loading" }
  | { phase: "error" }
  | { phase: "conflict"; device: AppSnapshot; server: RemoteState }
  | { phase: "ready"; snapshot: AppSnapshot };

export type SyncStatus = "saved" | "saving" | "offline";

const pendingKey = (userId: string) => `fitness-reader.pending.v1.${userId}`;

function readPending(userId: string): PendingEdits | null {
  try {
    const raw = window.localStorage.getItem(pendingKey(userId));
    return raw ? (JSON.parse(raw) as PendingEdits) : null;
  } catch {
    return null;
  }
}

function storePending(userId: string, pending: PendingEdits | null): void {
  try {
    if (pending) window.localStorage.setItem(pendingKey(userId), JSON.stringify(pending));
    else window.localStorage.removeItem(pendingKey(userId));
  } catch {
    // Sem espaço ou modo privado: a edição segue em memória e no próximo envio.
  }
}

/**
 * Estado do app com gravação otimista: a edição vale na hora, fica guardada no
 * aparelho e é enviada em segundo plano, com novas tentativas se a rede cair.
 */
export function useSyncedSnapshot(user: User) {
  const userId = user.id;
  const [state, setState] = useState<SnapshotState>({ phase: "loading" });
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("saved");
  const userRef = useRef(user);
  userRef.current = user;
  const snapshotRef = useRef<AppSnapshot | null>(null);
  const baseRef = useRef("");
  /** O conteúdo da versão baseRef, para juntar com o que mudar na conta. */
  const baseSnapshotRef = useRef<AppSnapshot | null>(null);
  /** Envios sem resposta: podem ter sido gravados mesmo assim. */
  const unconfirmedRef = useRef<AppSnapshot[]>([]);
  const dirtyRef = useRef(false);
  const sendingRef = useRef(false);
  const timerRef = useRef<number>();

  const schedule = useCallback((delay: number) => {
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => void flushRef.current(), delay);
  }, []);

  const flush = async () => {
    const sent = snapshotRef.current;
    if (!dirtyRef.current || sendingRef.current || !sent) return;
    sendingRef.current = true;
    setSyncStatus((status) => (status === "offline" ? status : "saving"));
    if (!unconfirmedRef.current.includes(sent)) unconfirmedRef.current.push(sent);
    try {
      const client = requireSupabase();
      const written = await writeSupabaseAppState(client, userId, sent, baseRef.current);
      if (written) {
        baseRef.current = written.updatedAt;
        baseSnapshotRef.current = sent;
      } else {
        // A conta mudou desde a última leitura (outro aparelho, a IA ou um envio nosso sem resposta).
        const server = await readSupabaseAppState(client, userRef.current);
        const ours = unconfirmedRef.current.find((snapshot) => sameJson(snapshot, server.snapshot));
        const current = snapshotRef.current!;
        const merged = ours
          ? current
          : baseSnapshotRef.current && mergeSnapshots(baseSnapshotRef.current, current, server.snapshot);
        if (!merged) {
          setState({ phase: "conflict", device: current, server });
          return;
        }
        baseRef.current = server.updatedAt;
        baseSnapshotRef.current = ours ?? server.snapshot;
        if (merged !== current) {
          snapshotRef.current = merged;
          setState({ phase: "ready", snapshot: merged });
        }
      }
      unconfirmedRef.current = [];
      if (written && snapshotRef.current === sent) {
        dirtyRef.current = false;
        storePending(userId, null);
        setSyncStatus("saved");
      } else {
        // Falta mandar o que foi editado durante o envio ou juntado com a conta.
        storePending(userId, { snapshot: snapshotRef.current!, baseUpdatedAt: baseRef.current });
        schedule(0);
      }
    } catch {
      setSyncStatus("offline");
      schedule(RETRY_DELAY_MS);
    } finally {
      sendingRef.current = false;
    }
  };
  const flushRef = useRef(flush);
  flushRef.current = flush;

  const adopt = useCallback((snapshot: AppSnapshot, server: RemoteState) => {
    snapshotRef.current = snapshot;
    baseRef.current = server.updatedAt;
    baseSnapshotRef.current = server.snapshot;
    unconfirmedRef.current = [];
    dirtyRef.current = false;
    setState({ phase: "ready", snapshot });
  }, []);

  const adoptDeviceEdits = useCallback(
    (snapshot: AppSnapshot, server: RemoteState) => {
      adopt(snapshot, server);
      dirtyRef.current = true;
      storePending(userId, { snapshot, baseUpdatedAt: server.updatedAt });
      schedule(0);
    },
    [adopt, schedule, userId],
  );

  const load = useCallback(async () => {
    setState({ phase: "loading" });
    const pending = readPending(userId);
    try {
      const server = await readSupabaseAppState(requireSupabase(), userRef.current);
      if (!pending) adopt(server.snapshot, server);
      else if (sameJson(pending.snapshot, server.snapshot)) {
        storePending(userId, null);
        adopt(server.snapshot, server);
      } else if (pending.baseUpdatedAt === server.updatedAt) {
        adoptDeviceEdits(pending.snapshot, server);
      } else {
        setState({ phase: "conflict", device: pending.snapshot, server });
      }
    } catch {
      // Nunca cair para um estado vazio: a próxima gravação apagaria os treinos.
      setState({ phase: "error" });
    }
  }, [adopt, adoptDeviceEdits, userId]);

  const resolveConflict = useCallback(
    (choice: "device" | "server", device: AppSnapshot, server: RemoteState) => {
      if (choice === "device") adoptDeviceEdits(device, server);
      else {
        storePending(userId, null);
        adopt(server.snapshot, server);
        setSyncStatus("saved");
      }
    },
    [adopt, adoptDeviceEdits, userId],
  );

  const mutate = useCallback(
    (update: (current: AppSnapshot) => AppSnapshot) => {
      const current = snapshotRef.current;
      if (!current) return;
      const next = update(current);
      if (next === current) return;
      snapshotRef.current = next;
      dirtyRef.current = true;
      storePending(userId, { snapshot: next, baseUpdatedAt: baseRef.current });
      setState({ phase: "ready", snapshot: next });
      schedule(SYNC_DELAY_MS);
    },
    [schedule, userId],
  );

  useEffect(() => {
    void load();
    return () => window.clearTimeout(timerRef.current);
  }, [load]);

  useEffect(() => {
    const handleOnline = () => void flushRef.current();
    const handleVisibility = () => {
      if (dirtyRef.current) {
        void flushRef.current();
        return;
      }
      if (document.visibilityState !== "visible" || !snapshotRef.current) return;
      // De volta ao app: traz o que mudou em outro aparelho, se nada foi editado aqui.
      readSupabaseAppState(requireSupabase(), userRef.current)
        .then((server) => {
          if (!dirtyRef.current && server.updatedAt > baseRef.current) {
            adopt(server.snapshot, server);
          }
        })
        .catch(() => undefined);
    };
    window.addEventListener("online", handleOnline);
    document.addEventListener("visibilitychange", handleVisibility);
    // Lado a lado com a IA no computador, a janela não some: só perde o foco.
    window.addEventListener("focus", handleVisibility);
    return () => {
      window.removeEventListener("online", handleOnline);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("focus", handleVisibility);
    };
  }, [adopt]);

  return { state, syncStatus, mutate, reload: load, resolveConflict };
}
