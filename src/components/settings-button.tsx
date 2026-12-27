import { Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { navigate, useUi } from "@/stores/ui";

export function SettingsButton() {
  const active = useUi((s) => s.view.name === "settings");
  return (
    <Button
      variant="ghost"
      size="icon-lg"
      title="Configurações"
      aria-label="Configurações"
      aria-current={active ? "page" : undefined}
      onClick={() => navigate({ name: "settings" })}
      className="rounded-full"
    >
      <Settings className={cn("size-5", active && "text-primary")} />
    </Button>
  );
}
