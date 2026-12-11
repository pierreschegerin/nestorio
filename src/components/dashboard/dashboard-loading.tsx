import { Skeleton } from "@/components/ui/skeleton";

export function DashboardLoading({ variant }: { variant: "home" | "reviews" | "analytics" }) {
  if (variant === "reviews") {
    return (
      <div className="space-y-4" aria-label="Chargement des avis" role="status">
        <Skeleton className="h-10 w-full max-w-md" />
        <div className="overflow-hidden rounded-xl border border-border bg-card p-4">
          {Array.from({ length: 7 }, (_, index) => <div key={index} className="space-y-3 border-b border-border py-4 last:border-0"><Skeleton className="h-4 w-2/5" /><Skeleton className="h-3 w-full" /><Skeleton className="h-3 w-1/3" /></div>)}
        </div>
      </div>
    );
  }

  if (variant === "analytics") {
    return <div className="grid gap-5 xl:grid-cols-2" aria-label="Chargement des analytics" role="status">{Array.from({ length: 2 }, (_, index) => <Skeleton key={index} className="h-[360px] rounded-2xl" />)}</div>;
  }

  return (
    <div className="space-y-8" aria-label="Chargement du dashboard" role="status">
      <div className="grid gap-4 md:grid-cols-3">{Array.from({ length: 3 }, (_, index) => <Skeleton key={index} className="h-40 rounded-xl" />)}</div>
      <div className="grid gap-5 lg:grid-cols-2">{Array.from({ length: 2 }, (_, index) => <Skeleton key={index} className="h-64 rounded-xl" />)}</div>
      <Skeleton className="h-64 rounded-xl" />
    </div>
  );
}
