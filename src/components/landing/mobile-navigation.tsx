"use client";
import { useState } from "react";
import Link from "next/link";
import { Menu } from "lucide-react";
import { Popover } from "@base-ui/react/popover";

export function MobileNavigation({ links }: { links: string[][] }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        aria-label="Ouvrir la navigation"
        className="mobile-menu rounded-md p-1"
      >
        <Menu size={19} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner className="z-40" sideOffset={10} align="end">
          <Popover.Popup className="rounded-lg border bg-popover p-2 shadow-lg">
            <nav aria-label="Navigation mobile" className="grid min-w-44 gap-1">
              {links.map(([label, href]) => (
                <Link
                  key={href}
                  href={href}
                  className="rounded p-2 text-sm hover:bg-muted"
                  onClick={() => setOpen(false)}
                >
                  {label}
                </Link>
              ))}
              <Link href="/login" className="border-t p-2 text-sm" onClick={() => setOpen(false)}>
                Connexion
              </Link>
            </nav>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
