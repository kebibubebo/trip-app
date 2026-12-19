import type { ComponentProps } from "react";

// Adapted from shadcn/ui's New York Input.
export function Input({ className = "", ...props }: ComponentProps<"input">) {
  return (
    <input
      data-slot="input"
      className={`w-full min-w-0 rounded-xl border border-[#cddbd7] bg-white p-3 shadow-xs transition-shadow focus-visible:ring-2 focus-visible:ring-teal-700 disabled:opacity-50 ${className}`}
      {...props}
    />
  );
}
