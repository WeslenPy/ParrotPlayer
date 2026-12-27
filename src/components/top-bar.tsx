import { useEffect, useRef } from "react";
import { Search, X } from "lucide-react";
import { SettingsButton } from "@/components/settings-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { providerLabel } from "@/lib/providers";
import { cn } from "@/lib/utils";
import { useOnline } from "@/stores/online";
import { useUi } from "@/stores/ui";

/** Search from anywhere: typing opens Descobrir. */
function GlobalSearch() {
  const search = useUi((s) => s.search);
  const label = `Buscar no ${providerLabel(useUi((s) => s.provider))}`;
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!event.ctrlKey || event.code !== "KeyK") return;
      event.preventDefault();
      input.current?.select();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="relative w-full max-w-md">
      <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground" />
      <Input
        ref={input}
        value={search}
        onChange={(e) => useUi.setState({ search: e.target.value, view: { name: "discover" } })}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        placeholder={label}
        aria-label={label}
        aria-keyshortcuts="Control+K"
        spellCheck={false}
        className="h-11 rounded-full border-transparent bg-secondary px-11 text-sm transition-colors hover:bg-accent dark:bg-secondary dark:hover:bg-accent"
      />
      {search ? (
        <Button
          variant="ghost"
          size="icon"
          aria-label="Limpar busca"
          onClick={() => {
            useUi.setState({ search: "" });
            input.current?.focus();
          }}
          className="absolute inset-y-0 right-2 my-auto rounded-full"
        >
          <X />
        </Button>
      ) : (
        <kbd className="pointer-events-none absolute inset-y-0 right-4 my-auto h-fit font-sans text-xs text-muted-foreground">
          Ctrl K
        </kbd>
      )}
    </div>
  );
}

export function TopBar() {
  const online = useOnline((s) => s.online);
  return (
    <header className="grid h-16 shrink-0 grid-cols-[1fr_minmax(0,28rem)_1fr] items-center gap-4 px-5">
      <div className="flex min-w-0 items-center gap-2.5">
        <img src="/icon.svg" alt="" className="size-8" draggable={false} />
        <span className="truncate font-semibold tracking-tight">ParrotPlayer</span>
      </div>
      <GlobalSearch />
      <div className="flex items-center gap-3 justify-self-end">
        <p role="status" className="flex items-center gap-2 text-xs text-muted-foreground">
          <span
            className={cn("size-2 rounded-full", online ? "bg-emerald-400" : "bg-primary")}
            aria-hidden
          />
          {online ? "Online" : "Offline"}
        </p>
        <SettingsButton />
      </div>
    </header>
  );
}
