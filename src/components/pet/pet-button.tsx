import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useCondition } from "@/stores/pet-care";
import { usePreferences } from "@/stores/preferences";
import { navigate } from "@/stores/ui";
import { ParrotIcon } from "./parrot-icon";

/** Orange when it is hungry, red when it is sick. */
export function HungerDot() {
  const condition = useCondition();
  const shown = usePreferences((s) => s.pet);
  if (!shown || condition === "fed") return null;
  const sick = condition === "sick";
  return (
    <>
      <span
        aria-hidden
        className={cn("absolute -top-1.5 -right-2 size-2.5 rounded-full ring-2 ring-card", sick ? "bg-red-500" : "bg-orange-400")}
      />
      <span className="sr-only">{sick ? "Doente" : "Com fome"}</span>
    </>
  );
}

/** The way to the screen of the parrot on phones. */
export function PetButton() {
  return (
    <Button
      variant="ghost"
      size="icon-lg"
      title="Papagaio"
      onClick={() => navigate({ name: "pet" })}
      className="rounded-full"
    >
      <span className="relative">
        <ParrotIcon className="size-5" aria-hidden />
        <span className="sr-only">Papagaio</span>
        <HungerDot />
      </span>
    </Button>
  );
}
