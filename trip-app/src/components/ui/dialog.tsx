import type { ComponentProps } from "react";

// Use the native showModal() / close() methods for focus management and Escape.
export function Dialog({ className = "", ...props }: ComponentProps<"dialog">) {
  return <dialog className={`dialog ${className}`} {...props} />;
}
