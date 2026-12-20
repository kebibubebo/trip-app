import type { ComponentProps } from "react";

export function Input({ className = "", ...props }: ComponentProps<"input">) {
  return (
    <input
      data-slot="input"
      className={`min-w-0 rounded-2xl disabled:opacity-50 ${className}`}
      {...props}
    />
  );
}
