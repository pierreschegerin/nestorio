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
import type { SourceIngestionProgress } from "@/types/source-ingestion";
import { MAX_REVIEWS_PER_COLLECTION } from "@/lib/sources/review-limit";
import { syncSource } from "@/lib/sources/sync-client";

interface WorkspaceState {
  projectId: string | null;
  compact: boolean;
  summary: WorkspaceSummary | null;
  error: string;
  busy: string | null;
  failedSource: string | null;
  message: string;
  progress: SourceIngestionProgress | null;
  maxReviews: number;
  setMaxReviews: (maxReviews: number) => void;
  sync: (source: DashboardSource) => Promise<void>;
  addSource: (source: DashboardSource) => void;
  reload: () => void;
}
const Workspace = createContext<WorkspaceState | null>(null);
const workspaceLoadError = "Impossible de vérifier les connexions de ce projet.";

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
  const [progress, setProgress] = useState<SourceIngestionProgress | null>(null);
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const [maxReviews, setMaxReviews] = useState(MAX_REVIEWS_PER_COLLECTION);
  const lock = useRef(false);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  function addSource(source: DashboardSource) {
    setSummary((current) => current && {
      ...current,
      sources: [...current.sources.filter((entry) => entry.id !== source.id), source],
    });
  }
  const router = useRouter();
  useEffect(() => {
    if (!projectId) return;
    const controller = new AbortController();
    fetch("/api/workspace?projectId=" + encodeURIComponent(projectId), {
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) {
          if (controller.signal.aborted) return;
          setError(
            res.status === 401
              ? "Votre session a expiré. Reconnectez-vous pour voir les sources."
              : res.status === 404
                ? "Ce projet est introuvable ou inaccessible avec votre compte."
                : workspaceLoadError,
          );
          return;
        }
        const result: WorkspaceSummary = await res.json();
        if (controller.signal.aborted) return;
        setSummary(result);
        setError("");
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(workspaceLoadError);
      });
    return () => controller.abort();
  }, [projectId, version]);
  async function sync(source: DashboardSource) {
    if (!projectId || lock.current) return;
    lock.current = true;
    setBusy(source.id);
    setFailedSource(null);
    setProgress(null);
    setMessage("Collecte des avis en cours…");
    try {
      const result = await syncSource(projectId, source, maxReviews, setProgress);
      const collection = result.imported === 0 ? "Aucun nouvel avis." : `${result.imported} avis importés.`;
      setMessage(result.analysisPending ? `${collection} Des analyses restent en attente.` : collection);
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
      setProgress(null);
      reload();
    }
  }
  return (
    <Workspace.Provider
      value={{
        projectId,
        compact,
        summary,
        error,
        busy,
        failedSource,
        message,
        progress,
        maxReviews,
        setMaxReviews,
        sync,
        addSource,
        reload,
      }}
    >
      {children}
    </Workspace.Provider>
  );
}
