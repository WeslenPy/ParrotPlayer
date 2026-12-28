import type { ReactNode } from "react";
import { Search, X } from "lucide-react";
import { HistoryInput } from "@/components/search-history";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function ViewHeader(props: {
  title: string;
  subtitle?: string;
  /** Goes to its own row when the screen is narrow. */
  search?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="space-y-4 px-6 pt-6 pb-4 compact:space-y-3 compact:px-4 compact:pt-3 compact:pb-2 rail:space-y-2">
      <div className="flex min-h-9 flex-wrap items-center gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-semibold tracking-tight compact:text-xl">
            {props.title}
          </h1>
          {props.subtitle && (
            <p className="truncate text-sm text-muted-foreground rail:hidden">{props.subtitle}</p>
          )}
        </div>
        {props.search && (
          <div className="w-48 lg:w-64 compact:order-last compact:w-full rail:order-none rail:w-56">
            {props.search}
          </div>
        )}
        {props.actions && (
          <div className="flex shrink-0 items-center gap-2 compact:[&>button]:h-10 compact:[&>button]:min-w-10">
            {props.actions}
          </div>
        )}
      </div>
      {props.children}
    </header>
  );
}

export function SearchInput(props: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  /** Remembers the searches and offers them again. */
  history?: boolean;
}) {
  const field = {
    value: props.value,
    enterKeyHint: "search",
    placeholder: props.placeholder,
    "aria-label": props.placeholder,
    className: "rounded-full px-8 compact:h-11 compact:rounded-lg compact:pr-11 rail:h-10",
  } as const;
  return (
    <div className="relative">
      <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
      {props.history ? (
        <HistoryInput {...field} onChange={props.onChange} />
      ) : (
        <Input
          {...field}
          onChange={(e) => props.onChange(e.target.value)}
          // Dismisses the on-screen keyboard; results are already live.
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          spellCheck={false}
        />
      )}
      {props.value && (
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label="Limpar busca"
          onClick={() => props.onChange("")}
          className="absolute top-1/2 right-1 -translate-y-1/2 active:not-aria-[haspopup]:-translate-y-1/2 compact:right-0 compact:size-11 rail:size-10"
        >
          <X />
        </Button>
      )}
    </div>
  );
}

export function Chips<T extends string | null>(props: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={props.label} className="flex flex-wrap gap-1.5 compact:-mx-4 compact:flex-nowrap compact:overflow-x-auto compact:px-4 compact:[scrollbar-width:none]">
      {props.options.map((option) => {
        const active = option.value === props.value;
        return (
          <button
            key={option.label}
            type="button"
            aria-pressed={active}
            onClick={() => props.onChange(option.value)}
            className={cn(
              "shrink-0 rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors compact:h-9 compact:px-4 compact:text-sm rail:h-8 outline-none focus-visible:ring-2 focus-visible:ring-ring",
              active
                ? "bg-foreground text-background"
                : "bg-secondary text-muted-foreground hover:text-foreground",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
