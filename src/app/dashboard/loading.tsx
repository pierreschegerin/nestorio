import { DashboardLoading } from "@/components/dashboard/dashboard-loading";

export default function Loading() {
  return <main className="min-h-screen px-4 py-8 sm:px-8"><div className="mx-auto max-w-7xl space-y-8"><div><div className="h-8 w-44 animate-pulse rounded bg-muted" /><div className="mt-2 h-4 w-72 animate-pulse rounded bg-muted" /></div><DashboardLoading variant="home" /></div></main>;
}
