import type { ReactNode } from "react";
import { BrandMark } from "@/components/brand";

export function WhatsAppPreviewFrame({ subtitle, children }: { subtitle: string; children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border shadow-sm">
      <div className="flex items-center gap-3 bg-ink p-3.5 text-on-ink">
        <BrandMark />
        <div className="min-w-0">
          <p className="font-semibold">Nestorio</p>
          <p className="text-xs wrap-anywhere text-on-ink-muted">{subtitle}</p>
        </div>
      </div>
      <div className="space-y-2.5 bg-muted p-3 text-foreground">
        {children}
      </div>
    </div>
  );
}
