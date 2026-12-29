import { Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { navigate, useUi } from "@/stores/ui";
import { readyVersion, useUpdates } from "@/stores/updates";

export function SettingsButton() {
  const active = useUi((s) => s.view.name === "settings");
  const update = useUpdates(readyVersion);
  const label = update ? `Configurações, versão ${update} pronta para instalar` : "Configurações";
  return (
    <Button
      variant="ghost"
      size="icon-lg"
      title={label}
      aria-label={label}
      aria-current={active ? "page" : undefined}
      onClick={() => navigate({ name: "settings" })}
      className="relative rounded-full"
    >
      <Settings className={cn("size-5", active && "text-primary")} />
      {update && <span aria-hidden className="absolute top-1 right-1 size-2 rounded-full bg-primary" />}
    </Button>
  );
}
