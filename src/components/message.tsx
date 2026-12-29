import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

/** Fills a view that has nothing to list: empty, offline or failed. */
export function Message(props: {
  icon?: LucideIcon;
  /** Takes the place of the icon. */
  art?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 pb-16 text-center">
      {props.art}
      {props.icon && (
        <props.icon className="mb-2 size-9 text-muted-foreground" strokeWidth={1.5} aria-hidden />
      )}
      <h2 className="font-medium">{props.title}</h2>
      <p className="max-w-sm text-sm text-balance text-muted-foreground">{props.description}</p>
      {props.action && <div className="mt-3">{props.action}</div>}
    </div>
  );
}
