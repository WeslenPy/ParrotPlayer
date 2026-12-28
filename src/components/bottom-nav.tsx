import { Compass, Download, HardDrive, ListMusic, RadioTower } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { View } from "@/lib/types";
import { cn } from "@/lib/utils";
import { navigate, useUi } from "@/stores/ui";

const TABS: { name: Exclude<View["name"], "playlist" | "favorites" | "settings" | "pet">; icon: LucideIcon; label: string }[] = [
  { name: "discover", icon: Compass, label: "Descobrir" },
  { name: "radio", icon: RadioTower, label: "Rádios" },
  { name: "library", icon: HardDrive, label: "Biblioteca" },
  { name: "downloads", icon: Download, label: "Downloads" },
  { name: "playlists", icon: ListMusic, label: "Playlists" },
];

/** Tabs of the compact layout: at the bottom, or a side rail in landscape. */
export function BottomNav() {
  const view = useUi((s) => s.view.name);
  const active = view === "playlist" || view === "favorites" ? "playlists" : view;
  return (
    <nav className="flex border-t bg-sidebar rail:order-first rail:row-span-2 rail:w-20 rail:flex-col rail:justify-center rail:border-t-0 rail:border-r">
      {TABS.map(({ name, icon: Icon, label }) => (
        <button
          key={name}
          type="button"
          aria-current={name === active ? "page" : undefined}
          onClick={() => navigate({ name })}
          className={cn(
            "flex h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset rail:max-h-16",
            name === active ? "font-medium text-foreground" : "text-muted-foreground",
          )}
        >
          <Icon className={cn("size-5", name === active && "text-primary")} aria-hidden />
          <span className="max-w-full truncate">{label}</span>
        </button>
      ))}
    </nav>
  );
}
