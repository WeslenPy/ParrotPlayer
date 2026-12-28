import { useId, useImperativeHandle, useRef, useState } from "react";
import type { ComponentProps, KeyboardEvent } from "react";
import { History, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { suggest } from "@/lib/search-history";
import { cn } from "@/lib/utils";
import {
  clearSearches,
  forgetSearch,
  rememberSearch,
  useSearchHistory,
} from "@/stores/search-history";

type Props = Omit<ComponentProps<typeof Input>, "value" | "onChange"> & {
  value: string;
  onChange: (value: string) => void;
};

/**
 * Search field that offers the previous searches. Results are live, so a search
 * only enters the history when the field is left, not at every letter.
 * The parent must be positioned: the list opens below it.
 */
export function HistoryInput({ value, onChange, ref, ...props }: Props) {
  const history = useSearchHistory((s) => s.items);
  const [open, setOpen] = useState(false);
  // Empty until something is typed: a finished search does not filter the list.
  const [filter, setFilter] = useState("");
  const [active, setActive] = useState(-1);
  /** Whether the text was typed and is not in the history yet. */
  const pending = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => input.current!, []);
  const id = useId();

  const items = suggest(history, filter);
  const shown = open && items.length > 0;
  const highlighted = shown ? items[active] : undefined;

  function show() {
    setActive(-1);
    setOpen(true);
  }

  function pick(item: string) {
    // What was typed to find it is not a search.
    pending.current = false;
    rememberSearch(item);
    onChange(item);
    input.current?.blur();
  }

  function remove(item: string) {
    pending.current = false;
    setActive(-1);
    forgetSearch(item);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    // The input method is still composing a character.
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter") {
      if (highlighted !== undefined) pick(highlighted);
      // Dismisses the on-screen keyboard; results are already live.
      else event.currentTarget.blur();
    } else if (event.key === "Escape" && shown) {
      event.preventDefault();
      setOpen(false);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!items.length) return;
      event.preventDefault();
      const down = event.key === "ArrowDown";
      if (!shown) {
        setOpen(true);
        setActive(down ? 0 : items.length - 1);
      } else if (down) setActive(active + 1 < items.length ? active + 1 : -1);
      else setActive(active === -1 ? items.length - 1 : active - 1);
    } else if (event.key === "Delete" && event.shiftKey && highlighted !== undefined) {
      event.preventDefault();
      remove(highlighted);
    }
  }

  return (
    <>
      <Input
        {...props}
        ref={input}
        value={value}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={shown}
        aria-controls={shown ? id : undefined}
        aria-activedescendant={highlighted !== undefined ? `${id}-${active}` : undefined}
        autoComplete="off"
        spellCheck={false}
        onChange={(event) => {
          pending.current = true;
          setFilter(event.target.value);
          show();
          onChange(event.target.value);
        }}
        onFocus={show}
        onClick={() => !shown && show()}
        onBlur={(event) => {
          // Only the window lost the focus; the typing may continue.
          if (document.activeElement === event.currentTarget) return;
          if (pending.current) rememberSearch(event.currentTarget.value);
          pending.current = false;
          setFilter("");
          setOpen(false);
        }}
        onKeyDown={onKeyDown}
      />
      {shown && (
        <div
          // Keeps the focus, and with it the list, in the field.
          onMouseDown={(event) => event.preventDefault()}
          className="absolute inset-x-0 top-full z-50 mt-2 max-h-[min(26rem,50dvh)] overflow-y-auto rounded-lg bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10"
        >
          <div className="flex items-center justify-between gap-2 pl-2">
            <span className="truncate text-xs font-medium text-muted-foreground">
              Buscas recentes
            </span>
            <Button
              variant="ghost"
              size="xs"
              tabIndex={-1}
              onClick={() => {
                pending.current = false;
                clearSearches();
              }}
              className="text-muted-foreground compact:h-10"
            >
              Limpar tudo
            </Button>
          </div>
          <ul id={id} role="listbox" aria-label="Buscas recentes">
            {items.map((item, index) => (
              <li
                key={item}
                role="presentation"
                onMouseMove={() => index !== active && setActive(index)}
                className={cn("flex items-center rounded-md", index === active && "bg-accent")}
              >
                <div
                  id={`${id}-${index}`}
                  role="option"
                  aria-selected={index === active}
                  ref={(node) => {
                    if (index === active) node?.scrollIntoView({ block: "nearest" });
                  }}
                  onClick={() => pick(item)}
                  className="flex h-9 min-w-0 flex-1 cursor-default items-center gap-2.5 pl-2 text-sm compact:h-11"
                >
                  <History className="size-4 shrink-0 text-muted-foreground" />
                  <span className="truncate">{item}</span>
                </div>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  tabIndex={-1}
                  title="Tirar do histórico"
                  aria-label={`Tirar ${item} do histórico`}
                  onClick={() => remove(item)}
                  className="mx-1 text-muted-foreground compact:mx-0 compact:size-11"
                >
                  <X />
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
