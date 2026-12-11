import { SourceInventory } from "@/components/dashboard/source-inventory";

export default function SourcesPage() {
  return (
    <main className="bg-background px-4 py-6 sm:px-8 sm:py-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-6">
        <header className="grid gap-1">
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">
            Sources
          </h1>
          <p className="text-sm text-muted-foreground">
            Connectez les plateformes d’avis de votre établissement et suivez vos collectes.
          </p>
        </header>

        <SourceInventory />
      </div>
    </main>
  );
}
