"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import type { WorkspaceSummary } from "@/types/workspace";
import type { DashboardSource } from "@/types/dashboard";
import { syncSource } from "@/lib/sources/sync-client";

interface WorkspaceState {
  compact: boolean;
  summary: WorkspaceSummary | null;
  error: string;
  busy: string | null;
  failedSource: string | null;
  message: string;
  sync: (source: DashboardSource) => Promise<void>;
  reload: () => void;
}
const Workspace = createContext<WorkspaceState | null>(null);
export function useWorkspace() {
  const state = useContext(Workspace);
  if (!state) throw new Error("Espace indisponible");
  return state;
}
export function WorkspaceProvider({
  projectId,
  compact,
  children,
}: {
  projectId: string | null;
  compact: boolean;
  children: ReactNode;
}) {
  const [summary, setSummary] = useState<WorkspaceSummary | null>(null);
  const [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const [busy, setBusy] = useState<string | null>(null),
    [version, setVersion] = useState(0);
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const lock = useRef(false);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const router = useRouter();
  useEffect(() => {
    if (!projectId) return;
    const controller = new AbortController();
    fetch("/api/workspace?projectId=" + encodeURIComponent(projectId), {
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) throw new Error();
        const result: WorkspaceSummary = await res.json();
        setSummary(result);
        setError("");
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError("Les sources et le compteur sont indisponibles.");
      });
    return () => controller.abort();
  }, [projectId, version]);
  async function sync(source: DashboardSource) {
    if (!projectId || lock.current) return;
    lock.current = true;
    setBusy(source.id);
    setFailedSource(null);
    setMessage("Collecte des avis en cours…");
    try {
      await syncSource(projectId, source);
      setMessage("Synchronisation terminée.");
      router.refresh();
    } catch (reason) {
      setFailedSource(source.id);
      setMessage(
        reason instanceof Error
          ? reason.message
          : "Synchronisation impossible.",
      );
    } finally {
      lock.current = false;
      setBusy(null);
      reload();
    }
  }
  return (
    <Workspace.Provider
      value={{
        compact,
        summary,
        error,
        busy,
        failedSource,
        message,
        sync,
        reload,
      }}
    >
      {children}
    </Workspace.Provider>
  );
}
