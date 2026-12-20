import type { ReactNode } from "react";

// Keep the action mounted when another traveler adds the first entry.
export function EmptyState({
  empty,
  emoji,
  message,
  children,
}: {
  empty: boolean;
  emoji: string;
  message: string;
  children: ReactNode;
}) {
  return (
    <div className={empty ? "empty-state" : undefined}>
      {empty && (
        <div className="grid justify-items-center gap-3 text-center">
          <span
            aria-hidden
            className="grid size-16 place-items-center rounded-full bg-white text-3xl"
          >
            {emoji}
          </span>
          <p className="max-w-xs text-balance font-medium">{message}</p>
        </div>
      )}
      {children}
    </div>
  );
}
