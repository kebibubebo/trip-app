import type { ComponentProps } from "react";

export function Badge({ className = "", ...props }: ComponentProps<"span">) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-border bg-accent px-2.5 py-1 text-xs font-bold text-accent-foreground ${className}`}
      {...props}
    />
  );
}
