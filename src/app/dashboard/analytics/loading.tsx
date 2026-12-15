import { DashboardLoading } from "@/components/dashboard/dashboard-loading";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <main className="app-page">
      <Skeleton className="h-8 w-40" />
      <Skeleton className="h-28 w-full rounded-xl" />
      <DashboardLoading variant="analytics" />
    </main>
  );
}
