import { CircleArrowUp, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { readyVersion, useUpdates } from "@/stores/updates";

/** Only exists while a new version waits to be installed. */
export function UpdateButton() {
  const version = useUpdates(readyVersion);
  const installing = useUpdates((s) => s.installing);
  if (!version) return null;
  return (
    <Button
      variant="secondary"
      disabled={installing}
      title={`Reiniciar e instalar a versão ${version}`}
      onClick={() => void useUpdates.getState().install()}
      className="rounded-full px-3"
    >
      {installing ? <LoaderCircle className="animate-spin" /> : <CircleArrowUp className="text-primary" />}
      Atualizar
    </Button>
  );
}
