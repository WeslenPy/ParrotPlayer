import { cn } from "@/lib/utils";

/** Marks what is playing. */
export function Equalizer({ className }: { className?: string }) {
  return (
    <span className={cn("flex h-3.5 items-end gap-0.5 text-primary", className)} aria-hidden>
      {[0, -0.45, -0.2].map((delay) => (
        <span
          key={delay}
          className="h-full w-0.75 origin-bottom animate-[equalize_0.9s_ease-in-out_infinite] rounded-full bg-current"
          style={{ animationDelay: `${delay}s` }}
        />
      ))}
    </span>
  );
}
